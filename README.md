# VideoIntel.js

> **Smart video analysis in 3 lines of code.** Extract thumbnails, detect scenes, analyze colors, and more — all in the browser, with zero server costs.

[![NPM Version](https://img.shields.io/npm/v/videointel)](https://www.npmjs.com/package/videointel)
[![NPM Downloads](https://img.shields.io/npm/dm/videointel)](https://www.npmjs.com/package/videointel)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/npm/l/videointel)](https://github.com/gold-olar/video-intel.js/blob/main/LICENSE)
[![Bundle Size](https://img.shields.io/bundlephobia/minzip/videointel)](https://bundlephobia.com/package/videointel)

---

## 🎯 What is VideoIntel.js?

**VideoIntel.js** is a TypeScript-first video intelligence library that runs entirely in the browser. It provides powerful video analysis capabilities without sending data to any server — perfect for privacy-focused applications, cost-effective solutions, and offline-first experiences.

### Why VideoIntel.js?

- **🔒 Privacy-First**: All processing happens client-side. Your users' videos never leave their device.
- **💰 Zero Server Costs**: No API keys, no usage limits, no monthly bills.
- **⚡ Lightning Fast**: Optimized algorithms with intelligent frame sampling.
- **🎨 Feature-Rich**: Thumbnails, scene detection, color extraction, and metadata analysis.
- **💪 Type-Safe**: Built with TypeScript for excellent developer experience.
- **🌐 Universal**: Works in any modern browser — Chrome, Firefox, Safari, Edge.

---

## 📦 Installation

```bash
npm install videointel
```

```bash
yarn add videointel
```

```bash
pnpm add videointel
```
## 🚀 Quick Start

### Basic Usage

```typescript
import VideoIntel from 'videointel';

// From a file input
const file = document.querySelector('input[type="file"]').files[0];
const analysis = await VideoIntel.analyze(file, {
  thumbnails: { count: 5 },
  scenes: true,
  colors: true,
  metadata: true
});

console.log(analysis);
// {
//   thumbnails: [...],  // 5 smart thumbnails
//   scenes: [...],      // Detected scene changes
//   colors: [...],      // Dominant color palette
//   metadata: {...}     // Video duration, dimensions, etc.
// }
```

### Individual Features

```typescript
// Generate smart thumbnails
const thumbnails = await VideoIntel.getThumbnails(videoFile, {
  count: 5,
  quality: 0.9,
  format: 'jpeg'
});

// Detect scene changes
const scenes = await VideoIntel.detectScenes(videoFile, {
  minSceneLength: 3,
  threshold: 0.3
});

// Extract dominant colors
const colors = await VideoIntel.extractColors(videoFile, {
  count: 5
});

// Detect faces in video
const faces = await VideoIntel.detectFaces(videoFile, {
  confidence: 0.7,
  returnCoordinates: true
});

// Get video metadata
const metadata = await VideoIntel.getMetadata(videoFile);
console.log(`${metadata.width}x${metadata.height}, ${metadata.duration}s`);
```

### With Progress Tracking

```typescript
const analysis = await VideoIntel.analyze(videoFile, {
  thumbnails: { count: 5 },
  scenes: true,
  colors: true,
  onProgress: (progress) => {
    console.log(`Analysis: ${progress}% complete`);
    updateProgressBar(progress);
  }
});
```

### React Example

```tsx
import { useState } from 'react';
import VideoIntel from 'videointel';

function VideoUploader() {
  const [thumbnails, setThumbnails] = useState([]);
  const [progress, setProgress] = useState(0);

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    
    const result = await VideoIntel.analyze(file, {
      thumbnails: { count: 6 },
      colors: true,
      onProgress: setProgress
    });
    
    setThumbnails(result.thumbnails);
  };

  return (
    <div>
      <input type="file" accept="video/*" onChange={handleFileUpload} />
      <progress value={progress} max="100" />
      <div className="thumbnails">
        {thumbnails.map(thumb => (
          <img key={thumb.timestamp} src={thumb.dataUrl} alt="Thumbnail" />
        ))}
      </div>
    </div>
  );
}
```

---

## ✨ Features

### Currently Available

- ✅ **Smart Thumbnail Generation** - Automatically select the best frames using quality scoring
- ✅ **Scene Detection** - Identify scene changes and transitions with configurable sensitivity
- ✅ **Color Extraction** - Extract dominant colors using K-means clustering
- ✅ **Face Detection** - Detect faces in videos with optional bounding boxes and face thumbnails
- ✅ **Metadata Extraction** - Duration, dimensions, aspect ratio, FPS, audio/video tracks
- ✅ **Progress Tracking** - Real-time progress callbacks for long operations
- ✅ **Memory Management** - Intelligent cleanup to prevent memory leaks
- ✅ **TypeScript Support** - Full type definitions for excellent DX
- ✅ **Multiple Formats** - Support for File, Blob, and URL inputs

---

## 📊 Performance Benchmarks

Real-world performance on a modern laptop (tested on M1 MacBook):

| Operation | 10s Video | 30s Video |
|-----------|-----------|-----------|
| **Metadata Extraction** | <100ms | <150ms |
| **Thumbnail Generation (5)** | <3s | <8s |
| **Scene Detection** | <3s | <8s |
| **Color Extraction (5)** | <3s | <8s |
| **Full Analysis** | <10s | <25s |

**Memory Usage**: <100MB for typical videos

**Key Performance Features**:
- Intelligent frame sampling (doesn't process every frame)
- Sub-linear scaling (10 thumbnails ≠ 10× time)
- Memory-efficient processing with automatic cleanup
- No memory leaks over extended usage

> 💡 **Tip**: Use the `analyze()` method to extract multiple features at once for better performance.

---

## 👤 Face Detection

Detect faces in videos with configurable confidence thresholds, optional bounding box coordinates, and face thumbnails.

```typescript
// Basic face detection (count only)
const faces = await VideoIntel.detectFaces(videoFile);
console.log(`Faces detected: ${faces.detected}`);
console.log(`Average faces per frame: ${faces.averageCount}`);

// With bounding boxes
const facesWithBoxes = await VideoIntel.detectFaces(videoFile, {
  confidence: 0.8,           // Higher confidence threshold
  returnCoordinates: true,   // Get bounding boxes
  samplingRate: 1            // Check every 1 second
});

// Draw bounding boxes
facesWithBoxes.frames.forEach(frame => {
  frame.faces.forEach(face => {
    console.log(`Face at (${face.x}, ${face.y}), size: ${face.width}x${face.height}`);
  });
});

// With face thumbnails
const facesWithThumbnails = await VideoIntel.detectFaces(videoFile, {
  confidence: 0.7,
  returnCoordinates: true,
  returnThumbnails: true,     // Extract cropped face images
  thumbnailFormat: 'jpeg',    // 'jpeg' or 'png'
  thumbnailQuality: 0.9,      // JPEG quality (0-1)
  onProgress: (progress) => console.log(`${progress}%`)  // 0-100 per sampled frame
});

// Display detected faces
facesWithThumbnails.frames.forEach(frame => {
  console.log(`At ${frame.timestamp}s: ${frame.faces.length} faces`);
  
  frame.faces.forEach((face, i) => {
    if (face.thumbnail) {
      const url = URL.createObjectURL(face.thumbnail);
      displayFaceImage(url, `Face ${i + 1}`, face.confidence);
    }
  });
});

// In analyze() method
const analysis = await VideoIntel.analyze(videoFile, {
  faces: {
    confidence: 0.7,
    returnCoordinates: true,
    returnThumbnails: true
  },
  thumbnails: { count: 5 }
});
```

### Model weights and bundle size

Face detection is built on [face-api.js](https://github.com/justadudewhohacks/face-api.js). It is
loaded on demand, so the core library stays small: importing VideoIntel.js does not pull in
TensorFlow.js, and only a call to `detectFaces()` (or `analyze({ faces: true })`) loads it.

The TinyFaceDetector weights (~190KB) are fetched on first use from a **pinned commit** of the
face-api.js repository:

```
https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@a86f011/weights
```

- Your video never leaves the browser — only the model weights are downloaded.
- To keep model traffic on your own origin, host the `weights` folder yourself and pass a URL:
  `detectFaces(file, { modelUrl: '/models/face-api' })` (see `ModelLoader.loadFaceDetectionModel`).
- The `<script>` (UMD) build bundles face-api.js and has no separate chunk to fetch, so it is
  larger — prefer the npm/ESM build if bundle size matters.

---

## 📖 API Reference

### `VideoIntel.analyze(video, options)`

Perform comprehensive video analysis with multiple features in a single call.

**Parameters**:
- `video`: `File | Blob | string` - Video to analyze
- `options`: `AnalysisOptions` - Configuration object

**Returns**: `Promise<AnalysisResult>`

**Example**:
```typescript
const result = await VideoIntel.analyze(file, {
  metadata: true,
  thumbnails: { count: 5, quality: 0.9 },
  scenes: { minSceneLength: 3 },
  colors: { count: 5 },
  onProgress: (progress) => console.log(`${progress}%`)
});
```

### `VideoIntel.getThumbnails(video, options?)`

Generate smart thumbnails from a video.

**Options**:
- `count`: Number of thumbnails (default: 5)
- `quality`: JPEG quality 0-1 (default: 0.85)
- `format`: `'jpeg' | 'png' | 'webp'` (default: 'jpeg')
- `size`: `{ width?: number, height?: number }`

### `VideoIntel.detectScenes(video, options?)`

Detect scene changes in a video.

**Options**:
- `minSceneLength`: Minimum scene duration in seconds (default: 2)
- `threshold`: Sensitivity 0-1 (default: 0.3)
- `includeThumbnails`: Generate thumbnails for each scene (default: false)

### `VideoIntel.extractColors(video, options?)`

Extract dominant colors from a video.

**Options**:
- `count`: Number of colors to extract (default: 5)
- `sampleFrames`: Number of frames to sample (default: 10)
- `quality`: `'fast' | 'balanced' | 'accurate'` (default: 'balanced')

### `VideoIntel.detectFaces(video, options?)`

Detect faces in videos with optional coordinates and thumbnails.

**Options**:
- `confidence`: Detection confidence threshold 0-1 (default: 0.7)
- `returnCoordinates`: Return bounding box coordinates (default: false)
- `returnThumbnails`: Extract cropped face images (default: false)
- `thumbnailFormat`: `'jpeg' | 'png'` (default: 'jpeg')
- `thumbnailQuality`: JPEG quality 0-1 (default: 0.8)
- `samplingRate`: Sampling interval in seconds, must be > 0 (default: 2)
- `onProgress`: `(progress: number) => void` called with 0-100

Invalid values (`confidence` or `thumbnailQuality` outside 0-1, a `samplingRate` of 0 or less,
`returnThumbnails` without `returnCoordinates`) throw a `VideoIntelError` before any frame is
processed.

**Returns**: `Promise<FaceDetection>`

```typescript
interface FaceDetection {
  detected: boolean;          // Whether any face was found in the video
  averageCount: number;       // Average faces per sampled frame
  frames: FaceFrame[];        // Empty unless returnCoordinates was true
}

interface FaceFrame {
  timestamp: number;          // Seconds into the video
  faces: Face[];
}

interface Face {
  x: number; y: number;       // Bounding box, top-left, in video pixels
  width: number; height: number;
  confidence: number;         // 0-1
  thumbnail?: Blob;           // Only when returnThumbnails was true
}
```

### `VideoIntel.getMetadata(video)`

Extract video metadata (duration, dimensions, format, etc.).

**Returns**: `Promise<VideoMetadata>`

---

## 📚 Documentation

For comprehensive guides, API reference, and interactive examples:

**[📖 Full Documentation](https://gold-olar.github.io/video_intel_js/)** *(Coming Soon)*

### Running Docs Locally

```bash

cd docs-site
npm install
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000)

---

## 🌐 Browser Support

VideoIntel.js works in all modern browsers that support:
- Canvas API
- Video element
- Promises/async-await
- ES6+

| Browser | Minimum Version |
|---------|-----------------|
| **Chrome** | 90+ |
| **Edge** | 90+ |
| **Firefox** | 88+ |
| **Safari** | 14+ |
| **Opera** | 76+ |

**Progressive Enhancement**: The library gracefully handles unsupported features.

---

## 🛠️ Use Cases

### Video Platforms & CDNs
- Generate thumbnails on upload without server processing
- Create video previews and chapter markers
- Extract colors for UI theming
- Detect faces for content moderation

### Content Management Systems
- Automatic video metadata extraction
- Smart thumbnail selection for listings
- Scene-based navigation
- Face detection for searchable content

### Video Editors & Tools
- Timeline preview generation
- Scene detection for automatic splitting
- Color grading analysis
- Face detection for automatic tracking

### E-learning Platforms
- Chapter detection for course videos
- Thumbnail generation for video libraries
- Metadata extraction for search/filtering
- Face detection for speaker identification

### Social Media & Marketing
- Automatic thumbnail selection for posts
- Color palette extraction for branding
- Video quality assessment
- Face detection for content analysis

---

## 🔧 Advanced Configuration

### Custom Worker Pool

```typescript
await VideoIntel.init({
  workers: 4,  // Number of worker threads
  models: ['thumbnail', 'scene']  // Preload specific models
});
```

### Memory Management

```typescript
import { MemoryManager } from 'videointel';

const memoryManager = MemoryManager.getInstance();
memoryManager.setMaxMemoryUsage(512 * 1024 * 1024); // 512MB
```

### Direct Module Access

```typescript
import { 
  ThumbnailGenerator, 
  SceneDetector,
  ColorExtractor 
} from 'videointel';

// Use individual modules for fine-grained control
const generator = new ThumbnailGenerator(frameExtractor, frameScorer);
const thumbnails = await generator.generate(video, options);
```

---

## 🧪 Development

```bash
# Install dependencies
npm install

# Run tests
npm test

# Run tests in watch mode
npm run test:watch

# Run integration tests
npm run test:integration

# Run browser tests with Playwright
npm run test:browser

# Build the library
npm run build

# Type checking
npm run type-check

# Linting
npm run lint

# Format code
npm run format
```

---

## 🤝 Contributing

Contributions are welcome! This project is in active development.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

Please ensure:
- ✅ All tests pass (`npm test`)
- ✅ Code is formatted (`npm run format`)
- ✅ No linting errors (`npm run lint`)
- ✅ TypeScript types are correct (`npm run type-check`)

---

## 🗺️ Roadmap

### Phase 1: Core Features ✅ (Current)
- [x] Thumbnail generation
- [x] Scene detection
- [x] Color extraction
- [x] Metadata extraction
- [x] TypeScript support
- [x] Browser compatibility

### Phase 2: Advanced AI Features (In Progress)
- [x] 👤 **Face Detection** - Detect faces with bounding boxes and face thumbnails ✅
  - [x] TinyFaceDetector model, lazy-loaded (core bundle stays ~100KB)
  - [x] Sampling rate, confidence threshold, thumbnail extraction, progress callback
  - [x] Works standalone and via `analyze({ faces: true })`
  - [ ] SSD MobileNet detector for small/angled faces
  - [ ] Face tracking (same face across frames)
  - [ ] Face recognition, landmarks, and quality scoring
- [ ] 🔍 **Object Detection** - Recognize 80+ common objects (COCO dataset)
- [ ] 📊 **Quality Assessment** - Automatic video quality scoring
- [ ] 🎬 **Action Recognition** - Detect activities and movements
- [ ] 🔒 **Content Safety** - NSFW and inappropriate content detection
- [ ] 📝 **Text Detection** - OCR for text in video frames
- [ ] 🎭 **Emotion Detection** - Facial expression analysis

### Phase 3: Performance & Optimization
- [ ] WebAssembly acceleration
- [ ] GPU processing with WebGL
- [ ] Worker pool optimization
- [ ] Streaming video support
- [ ] Real-time processing

### Phase 4: Extended Features
- [ ] Audio analysis (volume, silence detection)
- [ ] Shot classification
- [ ] Automatic highlight detection
- [ ] Video comparison/similarity
- [ ] Custom ML model support

---

## 🎓 Examples

Check out the [examples](./examples) directory for more use cases:
- Video upload with preview
- Batch thumbnail generation
- Scene-based video player
- Color palette generator
- Video metadata dashboard

---

## 📄 License

MIT © 2025 Samuel Olamide

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

---

## 🔗 Links

- **NPM Package**: https://www.npmjs.com/package/videointel
- **GitHub Repository**: https://github.com/gold-olar/video-intel.js
- **Documentation**: https://gold-olar.github.io/video-intel.js/ 
- **Issue Tracker**: https://github.com/gold-olar/video-intel.js/issues

---

## ⭐ Show Your Support

If VideoIntel.js helps you build something awesome, give it a ⭐ on GitHub!

Want to support the development? Buy me a coffee! ☕

[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20A%20Coffee-Support-yellow?style=for-the-badge&logo=buy-me-a-coffee)](https://buymeacoffee.com/gold_olar)

---

<div align="center">

**Built with ❤️ using TypeScript**

[Report Bug](https://github.com/gold-olar/video-intel.js/issues) · [Request Feature](https://github.com/gold-olar/video-intel.js/issues) · [Documentation](https://gold-olar.github.io/video_intel_js/)

</div>
