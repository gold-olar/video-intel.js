/**
 * Lazy loader for the face-api.js dependency
 *
 * face-api.js (and the TensorFlow.js runtime it bundles) is large, so it is
 * resolved at runtime rather than imported into the VideoIntel.js entry point.
 * Consumers who never call face detection never load it.
 *
 * Bundlers see the `import('face-api.js')` call and split it into its own
 * chunk; consumers install it with the package (it is a regular dependency).
 *
 * @module models/faceApi
 */

import { VideoIntelError, ErrorCode } from '../types';

export type FaceApiModule = typeof import('face-api.js');

let faceApiPromise: Promise<FaceApiModule> | null = null;

/**
 * Load face-api.js, reusing the module instance across calls
 *
 * @returns Promise resolving to the face-api.js module
 * @throws {VideoIntelError} If face-api.js cannot be resolved at runtime
 */
export function loadFaceApi(): Promise<FaceApiModule> {
  if (!faceApiPromise) {
    faceApiPromise = import('face-api.js').catch((error: unknown) => {
      // Allow a later call to retry a failed load
      faceApiPromise = null;

      throw new VideoIntelError(
        'Face detection requires the face-api.js package, which could not be loaded. ' +
          'Install it with `npm install face-api.js` and make sure your bundler can resolve it.',
        ErrorCode.MODEL_LOAD_ERROR,
        { originalError: error }
      );
    });
  }

  return faceApiPromise;
}
