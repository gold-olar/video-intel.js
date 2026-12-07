/**
 * FaceDetector - Detect faces in video frames
 *
 * This module handles face detection in videos using face-api.js.
 * It can detect faces, return bounding box coordinates, and extract
 * face thumbnails (cropped face images with padding).
 *
 * Key Features:
 * - Face detection with configurable confidence threshold
 * - Optional bounding box coordinates for detected faces
 * - Optional face thumbnail extraction (cropped face images)
 * - Configurable sampling rate (how often to check for faces)
 * - Progress tracking for long videos
 * - One frame in memory at a time, however long the video
 *
 * Process Flow:
 * 1. Validate options (ensure thumbnail requirements are met)
 * 2. Load face detection model (if not already loaded)
 * 3. For each timestamp: extract the frame, detect faces, release the frame
 * 4. Optionally extract face thumbnails (progress: 0-100%)
 * 5. Aggregate results and return
 *
 * Usage Example:
 * ```typescript
 * const detector = new FaceDetector(frameExtractor, modelLoader);
 * const video = await videoLoader.load(videoFile);
 *
 * const result = await detector.detect(video, {
 *   confidence: 0.7,
 *   returnCoordinates: true,
 *   returnThumbnails: true,
 *   onProgress: (progress) => console.log(`${progress}%`)
 * });
 * ```
 *
 * Performance Characteristics:
 * - Model loading: ~1.5-2s (first time, then cached)
 * - Face detection: ~50-100ms per frame (depends on resolution and model)
 * - Thumbnail extraction: ~10ms per face
 * - Memory: one full-resolution frame at a time, plus model weights (~20MB)
 *
 * Future Improvements:
 * - TODO: Add face tracking across frames (identify same face over time)
 * - TODO: Add face recognition (identify specific people)
 * - TODO: Add emotion detection
 * - TODO: Add age/gender estimation
 * - TODO: Add face landmarks detection (eyes, nose, mouth positions)
 * - TODO: Support adaptive sampling based on face presence (sample more when faces detected)
 * - TODO: Add face quality scoring (blur, lighting, angle)
 *
 * @module modules/faces/FaceDetector
 */

import { FrameExtractor } from '../../core/FrameExtractor';
import { ModelLoader } from '../../models/ModelLoader';
import { loadFaceApi } from '../../models/faceApi';
import { VideoIntelError, ErrorCode } from '../../types';
import type { FaceOptions, FaceDetection, FaceFrame, Face } from '../../types';

// ============================================================================
// CONFIGURATION CONSTANTS
// ============================================================================

/**
 * Default confidence threshold for face detection (0-1).
 *
 * 0.7 provides a good balance between precision and recall: lower values detect
 * more faces but include false positives, higher values miss more faces.
 */
const DEFAULT_CONFIDENCE = 0.7;

/**
 * Default sampling rate in seconds.
 *
 * 2.0 seconds means one frame is checked for faces every two seconds.
 * Lower values are more thorough but slower.
 */
const DEFAULT_SAMPLING_RATE = 2.0;

/**
 * Default thumbnail format for face crops.
 *
 * JPEG is ~50% the size of PNG and plenty for faces.
 */
const DEFAULT_THUMBNAIL_FORMAT: 'jpeg' | 'png' = 'jpeg';

/**
 * Default JPEG quality for face thumbnails (0-1).
 */
const DEFAULT_THUMBNAIL_QUALITY = 0.8;

/**
 * Padding percentage around face crops (0.1 = 10% on all sides).
 *
 * Provides context (hair, shoulders, background) without cutting off the face.
 */
const FACE_CROP_PADDING = 0.1;

/**
 * Input size for the face detection model.
 *
 * 224 is the fast option (~75ms per frame); 416 and 512 are more accurate and
 * considerably slower.
 */
const FACE_DETECTION_INPUT_SIZE = 224;

// ============================================================================
// FaceDetector Class
// ============================================================================

/**
 * FaceDetector class
 *
 * Main class for detecting faces in video frames. Coordinates frame extraction,
 * face detection, and thumbnail generation.
 *
 * Dependencies:
 * - FrameExtractor: For extracting frames from video
 * - ModelLoader: For loading face detection models
 *
 * @example
 * ```typescript
 * const extractor = new FrameExtractor();
 * const modelLoader = new ModelLoader();
 * const detector = new FaceDetector(extractor, modelLoader);
 *
 * const video = await videoLoader.load(videoFile);
 * const result = await detector.detect(video, {
 *   confidence: 0.7,
 *   returnCoordinates: true,
 *   returnThumbnails: true
 * });
 * ```
 */
export class FaceDetector {
  /**
   * @param frameExtractor - FrameExtractor instance for extracting frames
   * @param modelLoader - ModelLoader instance for loading face detection models
   */
  constructor(
    private frameExtractor: FrameExtractor,
    private modelLoader: ModelLoader
  ) {}

  /**
   * Detect faces in video
   *
   * @param video - The loaded HTMLVideoElement to analyze
   * @param options - Configuration options for face detection
   * @returns Promise resolving to FaceDetection result
   * @throws VideoIntelError if options are invalid or detection fails
   *
   * @example
   * ```typescript
   * const result = await detector.detect(video, {
   *   confidence: 0.7,
   *   returnCoordinates: true,
   *   returnThumbnails: true,
   *   thumbnailFormat: 'jpeg',
   *   thumbnailQuality: 0.9
   * });
   * ```
   */
  async detect(
    video: HTMLVideoElement,
    options: FaceOptions = {}
  ): Promise<FaceDetection> {
    this.validateOptions(options);

    const confidence = options.confidence ?? DEFAULT_CONFIDENCE;
    const samplingRate = options.samplingRate ?? DEFAULT_SAMPLING_RATE;
    const returnCoordinates = options.returnCoordinates ?? false;
    const returnThumbnails = options.returnThumbnails ?? false;
    const thumbnailFormat = options.thumbnailFormat ?? DEFAULT_THUMBNAIL_FORMAT;
    const thumbnailQuality = options.thumbnailQuality ?? DEFAULT_THUMBNAIL_QUALITY;

    if (!this.modelLoader.isFaceModelLoaded()) {
      await this.modelLoader.loadFaceDetectionModel();
    }

    const faceapi = this.modelLoader.getFaceApi() ?? (await loadFaceApi());

    // Sample timestamps across the video. samplingRate is validated positive.
    const timestamps: number[] = [];
    for (let time = 0; time < video.duration; time += samplingRate) {
      timestamps.push(time);
    }

    // A video shorter than the sampling rate still gets its first frame checked
    if (timestamps.length === 0) {
      timestamps.push(0);
    }

    const faceFrames: FaceFrame[] = [];
    let totalFaceCount = 0;

    // Extract, detect, and release one frame at a time so memory stays flat
    // regardless of video length.
    for (let i = 0; i < timestamps.length; i++) {
      const timestamp = timestamps[i];
      const frames = await this.frameExtractor.extractFrames(video, [timestamp]);
      const canvas = frames[0];

      if (!canvas) {
        throw new VideoIntelError(
          `Frame extraction returned no frame at ${timestamp}s`,
          ErrorCode.PROCESSING_ERROR,
          { timestamp }
        );
      }

      const faces = await this.detectFacesInFrame(faceapi, canvas, confidence, {
        returnThumbnails,
        thumbnailFormat,
        thumbnailQuality,
      });

      totalFaceCount += faces.length;

      if (returnCoordinates) {
        faceFrames.push({ timestamp, faces });
      }

      // Releasing the backing store keeps only one frame's pixels alive
      canvas.width = 0;
      canvas.height = 0;

      this.reportProgress(options, Math.round(((i + 1) / timestamps.length) * 100));
    }

    const averageCount = timestamps.length > 0 ? totalFaceCount / timestamps.length : 0;

    return {
      detected: totalFaceCount > 0,
      averageCount: Math.round(averageCount * 100) / 100,
      frames: returnCoordinates ? faceFrames : [],
    };
  }

  // ============================================================================
  // Private Helper Methods
  // ============================================================================

  /**
   * Detect faces in a single frame
   *
   * @param faceapi - Resolved face-api.js module
   * @param canvas - Canvas containing the frame to analyze
   * @param confidence - Minimum confidence threshold (0-1)
   * @param options - Options for thumbnail extraction
   * @returns Promise resolving to array of detected faces
   * @throws VideoIntelError if detection fails
   *
   * @private
   */
  private async detectFacesInFrame(
    faceapi: Awaited<ReturnType<typeof loadFaceApi>>,
    canvas: HTMLCanvasElement,
    confidence: number,
    options: {
      returnThumbnails: boolean;
      thumbnailFormat: 'jpeg' | 'png';
      thumbnailQuality: number;
    }
  ): Promise<Face[]> {
    try {
      const detections = await faceapi.detectAllFaces(
        canvas,
        new faceapi.TinyFaceDetectorOptions({
          inputSize: FACE_DETECTION_INPUT_SIZE,
          scoreThreshold: confidence,
        })
      );

      const faces: Face[] = [];

      for (const detection of detections) {
        const box = detection.box;

        const face: Face = {
          x: Math.round(box.x),
          y: Math.round(box.y),
          width: Math.round(box.width),
          height: Math.round(box.height),
          confidence: Math.round(detection.score * 100) / 100,
        };

        if (options.returnThumbnails) {
          try {
            face.thumbnail = await this.extractFaceThumbnail(
              canvas,
              face,
              options.thumbnailFormat,
              options.thumbnailQuality
            );
          } catch (error) {
            // One failed crop should not lose the whole detection
            if (typeof console !== 'undefined' && typeof console.warn === 'function') {
              console.warn(
                `VideoIntel: failed to extract thumbnail for face at (${face.x}, ${face.y})`,
                error
              );
            }
          }
        }

        faces.push(face);
      }

      return faces;
    } catch (error) {
      throw new VideoIntelError(
        `Face detection failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        ErrorCode.PROCESSING_ERROR,
        {
          canvasWidth: canvas.width,
          canvasHeight: canvas.height,
          originalError: error,
        }
      );
    }
  }

  /**
   * Extract a face thumbnail (cropped face image with padding)
   *
   * @param sourceCanvas - Original canvas containing the full frame
   * @param face - Face object with bounding box coordinates
   * @param format - Image format ('jpeg' or 'png')
   * @param quality - JPEG quality (0-1, only applies to jpeg)
   * @returns Promise resolving to Blob containing face image
   * @throws VideoIntelError if thumbnail extraction fails
   *
   * @private
   */
  private async extractFaceThumbnail(
    sourceCanvas: HTMLCanvasElement,
    face: { x: number; y: number; width: number; height: number },
    format: 'jpeg' | 'png',
    quality: number
  ): Promise<Blob> {
    const paddedWidth = Math.round(face.width * (1 + 2 * FACE_CROP_PADDING));
    const paddedHeight = Math.round(face.height * (1 + 2 * FACE_CROP_PADDING));

    // Clamp the crop to the frame so faces at the edge still produce an image
    const sourceX = Math.max(0, Math.round(face.x - face.width * FACE_CROP_PADDING));
    const sourceY = Math.max(0, Math.round(face.y - face.height * FACE_CROP_PADDING));
    const sourceWidth = Math.min(paddedWidth, sourceCanvas.width - sourceX);
    const sourceHeight = Math.min(paddedHeight, sourceCanvas.height - sourceY);

    if (sourceWidth <= 0 || sourceHeight <= 0) {
      throw new VideoIntelError(
        'Face crop is outside the frame',
        ErrorCode.PROCESSING_ERROR,
        { face, canvasWidth: sourceCanvas.width, canvasHeight: sourceCanvas.height }
      );
    }

    const cropCanvas = document.createElement('canvas');
    cropCanvas.width = sourceWidth;
    cropCanvas.height = sourceHeight;

    const ctx = cropCanvas.getContext('2d');
    if (!ctx) {
      throw new VideoIntelError(
        'Failed to get 2D context for face crop canvas',
        ErrorCode.CANVAS_CONTEXT_ERROR,
        { width: sourceWidth, height: sourceHeight }
      );
    }

    try {
      ctx.drawImage(
        sourceCanvas,
        sourceX,
        sourceY,
        sourceWidth,
        sourceHeight,
        0,
        0,
        sourceWidth,
        sourceHeight
      );
    } catch (error) {
      throw new VideoIntelError(
        'Failed to draw face crop to canvas',
        ErrorCode.PROCESSING_ERROR,
        { face, sourceX, sourceY, sourceWidth, sourceHeight, error }
      );
    }

    const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    return this.frameExtractor.canvasToBlob(cropCanvas, mimeType, quality);
  }

  /**
   * Report progress, ignoring errors thrown by the callback
   *
   * @private
   */
  private reportProgress(options: FaceOptions, progress: number): void {
    if (!options.onProgress) {
      return;
    }

    try {
      options.onProgress(progress);
    } catch {
      // A throwing progress callback must not break detection
    }
  }

  /**
   * Validate face detection options
   *
   * Rejects option combinations and values that would silently produce wrong
   * results or hang the page.
   *
   * @param options - Options to validate
   * @throws VideoIntelError if options are invalid
   *
   * @private
   */
  private validateOptions(options: FaceOptions): void {
    if (options.returnThumbnails && !options.returnCoordinates) {
      throw new VideoIntelError(
        'returnThumbnails requires returnCoordinates to be true. ' +
          'Face thumbnails cannot be extracted without bounding box coordinates.',
        ErrorCode.INVALID_INPUT,
        {
          returnThumbnails: options.returnThumbnails,
          returnCoordinates: options.returnCoordinates,
        }
      );
    }

    if (options.confidence !== undefined) {
      this.assertUnitInterval('confidence', options.confidence);
    }

    if (options.thumbnailQuality !== undefined) {
      this.assertUnitInterval('thumbnailQuality', options.thumbnailQuality);
    }

    if (
      options.samplingRate !== undefined &&
      (!Number.isFinite(options.samplingRate) || options.samplingRate <= 0)
    ) {
      throw new VideoIntelError(
        `samplingRate must be a positive number of seconds, received ${options.samplingRate}.`,
        ErrorCode.INVALID_INPUT,
        { samplingRate: options.samplingRate }
      );
    }

    if (
      options.thumbnailFormat !== undefined &&
      options.thumbnailFormat !== 'jpeg' &&
      options.thumbnailFormat !== 'png'
    ) {
      throw new VideoIntelError(
        `thumbnailFormat must be 'jpeg' or 'png', received ${options.thumbnailFormat}.`,
        ErrorCode.INVALID_INPUT,
        { thumbnailFormat: options.thumbnailFormat }
      );
    }
  }

  /**
   * Assert that a numeric option is a number between 0 and 1
   *
   * @private
   */
  private assertUnitInterval(name: string, value: number): void {
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      throw new VideoIntelError(
        `${name} must be a number between 0 and 1, received ${value}.`,
        ErrorCode.INVALID_INPUT,
        { option: name, value }
      );
    }
  }
}
