/**
 * Face Detection Model Configuration
 *
 * Centralized configuration for the face detection model: where the weights
 * are fetched from and which browser APIs the detector needs.
 *
 * @module models/faceModelConfig
 */

/**
 * Model types supported by VideoIntel.js face detection
 *
 * Only the TinyFaceDetector is wired up today; it is ~190KB and runs at
 * roughly 50-100ms per frame, which suits sampling a video every second or two.
 */
export type FaceModelType = 'tiny';

/**
 * Model configuration interface
 */
export interface FaceModelConfig {
  /** Base URL for model weights (CDN or local) */
  baseUrl: string;
  /** Approximate model size in bytes */
  sizeBytes: number;
  /** Model description */
  description: string;
}

/**
 * Weights location for face-api.js models
 *
 * The npm packages on jsDelivr/unpkg do NOT ship the weights directory, so the
 * weights are served from the GitHub repository at a pinned commit. Pinning
 * matters: the upstream project is unmaintained, and an unpinned `@master`
 * reference would let the model change (or disappear) under users' feet.
 *
 * The URL must NOT end with a trailing slash; face-api.js appends the weight
 * filenames itself.
 */
const FACE_API_WEIGHTS_COMMIT = 'a86f011d72124e5fb93e59d5c4ab98f699dd5c9c';

export const CDN_URLS = {
  /** Primary: jsDelivr serving the pinned GitHub commit */
  primary: `https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@${FACE_API_WEIGHTS_COMMIT}/weights`,
  /** Fallback: raw.githubusercontent.com for the same pinned commit */
  fallback: `https://raw.githubusercontent.com/justadudewhohacks/face-api.js/${FACE_API_WEIGHTS_COMMIT}/weights`,
  /** Local hosting (when weights are served from your own origin) */
  local: '/models/face-api',
} as const;

/**
 * TinyFaceDetector model configuration
 */
export const TINY_FACE_DETECTOR_CONFIG: FaceModelConfig = {
  baseUrl: CDN_URLS.primary,
  sizeBytes: 190 * 1024, // ~190KB
  description: 'Lightweight face detector with good accuracy. Best for real-time applications.',
};

/**
 * Get model configuration by type
 */
export function getModelConfig(modelType: FaceModelType): FaceModelConfig {
  switch (modelType) {
    case 'tiny':
    default:
      return TINY_FACE_DETECTOR_CONFIG;
  }
}

/**
 * Default model type to use
 */
export const DEFAULT_MODEL_TYPE: FaceModelType = 'tiny';

/**
 * Model loading retry configuration
 */
export const RETRY_CONFIG = {
  /** Maximum number of retry attempts */
  maxRetries: 3,
  /** Initial delay before first retry (milliseconds) */
  initialDelayMs: 1000,
  /** Multiplier for exponential backoff */
  backoffMultiplier: 2,
} as const;

/**
 * Browser compatibility check
 *
 * Checks for the APIs face detection needs before attempting a model download.
 * face-api.js does its own validation on top of this.
 */
export function checkBrowserCompatibility(): {
  supported: boolean;
  reason?: string;
} {
  if (typeof HTMLCanvasElement === 'undefined') {
    return {
      supported: false,
      reason: 'HTMLCanvasElement not available',
    };
  }

  if (typeof HTMLVideoElement === 'undefined') {
    return {
      supported: false,
      reason: 'HTMLVideoElement not available',
    };
  }

  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {
        supported: false,
        reason: 'Canvas 2D context not available',
      };
    }
  } catch {
    return {
      supported: false,
      reason: 'Canvas API error',
    };
  }

  return { supported: true };
}
