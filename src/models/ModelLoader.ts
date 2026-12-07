/**
 * ModelLoader - Lazy load ML models for video analysis
 *
 * This module handles loading and caching of machine learning models used
 * for face detection and other ML-powered features. It provides:
 * - Lazy loading (load on first use)
 * - Model caching to avoid redundant downloads
 * - Retry logic with exponential backoff for network failures
 * - Support for CDN and custom model URLs
 * - Browser compatibility checks
 *
 * face-api.js itself is resolved lazily (see ./faceApi) so importing
 * VideoIntel.js does not pull in TensorFlow.js.
 *
 * @module models/ModelLoader
 */

import { VideoIntelError, ErrorCode } from '../types';
import { loadFaceApi, type FaceApiModule } from './faceApi';
import {
  getModelConfig,
  checkBrowserCompatibility,
  RETRY_CONFIG,
  DEFAULT_MODEL_TYPE,
  CDN_URLS,
  type FaceModelType,
} from './faceModelConfig';

/**
 * Options for loading face detection models
 */
export interface FaceModelOptions {
  /** URL to load models from (defaults to the pinned CDN) */
  modelUrl?: string;
  /** Type of model to load */
  modelType?: FaceModelType;
  /** Force reload even if already cached */
  forceReload?: boolean;
}

/**
 * Internal state for face detection models
 */
interface FaceModelState {
  /** Whether the model is loaded */
  loaded: boolean;
  /** Type of loaded model */
  modelType?: FaceModelType;
  /** URL models were loaded from */
  loadedFrom?: string;
  /** Timestamp when model was loaded */
  loadedAt?: number;
}

/**
 * ModelLoader class
 *
 * Manages loading and caching of ML models for video analysis features.
 * Implements retry logic and error handling for robust model loading.
 *
 * @example
 * ```typescript
 * const loader = new ModelLoader();
 *
 * // Load face detection model
 * await loader.loadFaceDetectionModel();
 *
 * // Preload multiple models
 * await loader.preload(['faces']);
 * ```
 */
export class ModelLoader {
  /** Face detection model state */
  private faceModelState: FaceModelState = {
    loaded: false,
  };

  /** Cached face-api.js module once resolved */
  private faceApi: FaceApiModule | null = null;

  /**
   * Load face detection model with retry logic
   *
   * This method:
   * 1. Checks browser compatibility
   * 2. Checks if model is already loaded (uses cache)
   * 3. Resolves face-api.js and loads the weights
   * 4. Retries up to 3 times with exponential backoff, trying the fallback
   *    CDN on the final attempt
   *
   * @param options - Configuration for model loading
   * @throws {VideoIntelError} If model loading fails after all retries
   *
   * @example
   * ```typescript
   * // Load default model (TinyFaceDetector from the pinned CDN)
   * await loader.loadFaceDetectionModel();
   *
   * // Load from your own origin
   * await loader.loadFaceDetectionModel({ modelUrl: '/models/face-api' });
   *
   * // Force reload even if cached
   * await loader.loadFaceDetectionModel({ forceReload: true });
   * ```
   */
  async loadFaceDetectionModel(options: FaceModelOptions = {}): Promise<void> {
    const modelType = options.modelType || DEFAULT_MODEL_TYPE;
    const modelUrl = options.modelUrl || getModelConfig(modelType).baseUrl;

    if (
      this.faceModelState.loaded &&
      !options.forceReload &&
      this.faceModelState.modelType === modelType &&
      this.faceModelState.loadedFrom === modelUrl
    ) {
      return;
    }

    const compatibility = checkBrowserCompatibility();
    if (!compatibility.supported) {
      throw new VideoIntelError(
        `Browser not compatible with face detection: ${compatibility.reason}`,
        ErrorCode.MODEL_LOAD_ERROR,
        { reason: compatibility.reason }
      );
    }

    const faceapi = await loadFaceApi();
    this.faceApi = faceapi;

    await this.loadWithRetry(
      async (urlToUse: string) => {
        try {
          await faceapi.nets.tinyFaceDetector.loadFromUri(urlToUse);

          if (!faceapi.nets.tinyFaceDetector.isLoaded) {
            throw new VideoIntelError(
              'Model loaded but verification failed',
              ErrorCode.MODEL_LOAD_ERROR,
              { modelType, modelUrl: urlToUse }
            );
          }

          this.faceModelState = {
            loaded: true,
            modelType,
            loadedFrom: urlToUse,
            loadedAt: Date.now(),
          };
        } catch (error) {
          if (error instanceof VideoIntelError) {
            throw error;
          }

          throw new VideoIntelError(
            `Failed to load face detection model: ${
              error instanceof Error ? error.message : 'Unknown error'
            }`,
            ErrorCode.MODEL_LOAD_ERROR,
            {
              modelType,
              modelUrl,
              originalError: error,
            }
          );
        }
      },
      modelUrl
    );
  }

  /**
   * Check if face detection model is loaded
   *
   * @returns true if model is loaded and ready to use
   */
  isFaceModelLoaded(): boolean {
    return this.faceModelState.loaded;
  }

  /**
   * Get the resolved face-api.js module
   *
   * @returns The face-api.js module, or null if the model was never loaded
   */
  getFaceApi(): FaceApiModule | null {
    return this.faceApi;
  }

  /**
   * Preload specified models
   *
   * Loads models before they are needed to avoid a delay on first use.
   *
   * @param models - Array of model identifiers to preload
   * @throws {VideoIntelError} If any model fails to load
   *
   * @example
   * ```typescript
   * const loader = new ModelLoader();
   * await loader.preload(['faces']);
   * ```
   */
  async preload(models: string[]): Promise<void> {
    const loadPromises: Promise<void>[] = [];

    for (const model of models) {
      if (model === 'faces' || model === 'face' || model === 'face-detection') {
        loadPromises.push(this.loadFaceDetectionModel());
      }
    }

    await Promise.all(loadPromises);
  }

  /**
   * Dispose the loaded model and reset the loader
   *
   * Face-api.js keeps model weights in a module-level singleton, so this
   * releases them for garbage collection.
   *
   * @example
   * ```typescript
   * await loader.clearCache();
   * ```
   */
  async clearCache(): Promise<void> {
    if (!this.faceModelState.loaded) {
      return;
    }

    try {
      const faceapi = this.faceApi ?? (await loadFaceApi());
      faceapi.nets.tinyFaceDetector.dispose();
    } catch {
      // Disposing is best-effort; state is reset either way
    }

    this.faceModelState = {
      loaded: false,
    };
  }

  /**
   * Load with retry logic and exponential backoff
   *
   * Attempts to load a model up to 3 times with exponential backoff. When the
   * URL is the default CDN, the final attempt uses the raw GitHub mirror of the
   * same pinned commit.
   *
   * @param loadFn - Async function that performs the actual loading
   * @param modelUrl - URL being loaded from
   * @throws {VideoIntelError} If all retry attempts fail
   *
   * @private
   */
  private async loadWithRetry(
    loadFn: (url: string) => Promise<void>,
    modelUrl: string
  ): Promise<void> {
    const { maxRetries, initialDelayMs, backoffMultiplier } = RETRY_CONFIG;
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      let urlToTry = modelUrl;
      if (attempt === maxRetries && modelUrl === CDN_URLS.primary) {
        urlToTry = CDN_URLS.fallback;
      }

      try {
        await loadFn(urlToTry);
        return;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        if (attempt === maxRetries) {
          break;
        }

        await this.sleep(initialDelayMs * Math.pow(backoffMultiplier, attempt));
      }
    }

    throw new VideoIntelError(
      `Failed to load model after ${maxRetries + 1} attempts: ${
        lastError?.message || 'Unknown error'
      }. Model CDNs may be unreachable.`,
      ErrorCode.MODEL_LOAD_ERROR,
      {
        attempts: maxRetries + 1,
        modelUrl,
        fallbackUrl: modelUrl === CDN_URLS.primary ? CDN_URLS.fallback : undefined,
        lastError: lastError?.message,
      }
    );
  }

  /**
   * Sleep utility for retry delays
   *
   * @param ms - Milliseconds to sleep
   *
   * @private
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
