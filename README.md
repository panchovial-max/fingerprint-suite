# Fingerprint Suite

A comprehensive fingerprint recognition and authentication system built with TypeScript. This library provides robust fingerprint processing, minutiae extraction, template matching, and user authentication capabilities.

## Features

- 🔍 **Advanced Fingerprint Processing**: Image enhancement, noise reduction, and quality assessment
- 🎯 **Minutiae Extraction**: Automatic detection of ridge endings and bifurcations
- 🔐 **Authentication System**: User enrollment, verification, and 1:N matching
- 📊 **Quality Metrics**: Comprehensive image quality analysis
- ⚙️ **Configurable**: Customizable processing and matching parameters
- 🗄️ **Database Agnostic**: Pluggable database adapters
- 📱 **Cross-Platform**: Works on Node.js environments
- 🧪 **Well Tested**: Comprehensive test suite included

## Installation

```bash
npm install fingerprint-suite
```

## Quick Start

```typescript
import { createFingerprintAuth, createTestFingerprint } from 'fingerprint-suite';

// Create authentication system
const auth = createFingerprintAuth();

// Create a test fingerprint (in real usage, load from file/camera)
const fingerprint = createTestFingerprint();

// Enroll a user
const enrollment = await auth.enrollFingerprint('user123', fingerprint);
console.log('Enrollment:', enrollment.success);

// Authenticate user
const authResult = await auth.authenticateFingerprint(fingerprint, 'user123');
console.log('Authentication:', authResult.success);
```

## Core Components

### FingerprintAuth

The main authentication system that handles user enrollment and verification.

```typescript
import { FingerprintAuth, MemoryDatabase } from 'fingerprint-suite';

const database = new MemoryDatabase();
const auth = new FingerprintAuth(database);

// Enroll user
const result = await auth.enrollFingerprint('user123', fingerprintImage);

// Authenticate user
const authResult = await auth.authenticateFingerprint(fingerprintImage, 'user123');

// 1:N matching (search all users)
const searchResult = await auth.authenticateFingerprint(fingerprintImage);
```

### FingerprintProcessor

Handles image processing and feature extraction.

```typescript
import { FingerprintProcessor } from 'fingerprint-suite';

const processor = new FingerprintProcessor({
  minQuality: 0.7,
  maxMinutiae: 100,
  minMinutiae: 10,
  imageEnhancement: true,
  noiseReduction: true
});

const features = await processor.processFingerprint(fingerprintImage);
console.log('Minutiae count:', features.minutiae.length);
console.log('Quality:', features.quality);
```

### FingerprintMatcher

Performs template matching and comparison.

```typescript
import { FingerprintMatcher } from 'fingerprint-suite';

const matcher = new FingerprintMatcher(
  0.8,        // match threshold
  Math.PI/6,  // rotation tolerance
  20          // translation tolerance
);

const matchResult = await matcher.matchTemplate(queryFeatures, storedTemplate);
console.log('Match:', matchResult.isMatch);
console.log('Confidence:', matchResult.confidence);
```

## Configuration

### Processor Configuration

```typescript
const processorConfig = {
  minQuality: 0.6,        // Minimum quality threshold
  maxMinutiae: 100,       // Maximum minutiae points
  minMinutiae: 10,        // Minimum minutiae points
  matchThreshold: 0.7,    // Matching threshold
  imageEnhancement: true, // Enable image enhancement
  noiseReduction: true    // Enable noise reduction
};
```

### Matcher Configuration

```typescript
const matcherConfig = {
  matchThreshold: 0.7,           // Minimum match score
  rotationTolerance: Math.PI/6,  // Rotation tolerance (30°)
  translationTolerance: 20       // Translation tolerance (pixels)
};
```

## Database Adapters

The library supports pluggable database adapters. A memory-based adapter is included for testing:

```typescript
import { MemoryDatabase } from 'fingerprint-suite';

const database = new MemoryDatabase();
const auth = new FingerprintAuth(database);
```

For production use, implement the `DatabaseAdapter` interface:

```typescript
import { DatabaseAdapter, FingerprintTemplate } from 'fingerprint-suite';

class MyDatabaseAdapter implements DatabaseAdapter {
  async saveTemplate(template: FingerprintTemplate): Promise<boolean> {
    // Your database implementation
  }
  
  async getTemplate(templateId: string): Promise<FingerprintTemplate | null> {
    // Your database implementation
  }
  
  // ... implement other methods
}
```

## Image Processing

### Loading Images

```typescript
import { ImageUtils } from 'fingerprint-suite';

// Load from file
const image = await ImageUtils.loadImageFromPath('./fingerprint.png');

// Load from buffer
const image = await ImageUtils.loadImageFromBuffer(buffer, 'png');

// Create test image
const testImage = ImageUtils.createTestFingerprintImage(300, 300);
```

### Image Quality Analysis

```typescript
const quality = await ImageUtils.calculateImageQuality(image);
console.log('Contrast:', quality.contrast);
console.log('Brightness:', quality.brightness);
console.log('Sharpness:', quality.sharpness);
console.log('Overall:', quality.overall);
```

### Image Enhancement

```typescript
// Resize image
const resized = await ImageUtils.resizeImage(image, 300, 300);

// Convert to grayscale
const grayscale = await ImageUtils.toGrayscale(image);

// Save image
await ImageUtils.saveImageToFile(image, './output.png');
```

## Error Handling

The library provides comprehensive error handling:

```typescript
import { FingerprintError } from 'fingerprint-suite';

try {
  const result = await auth.enrollFingerprint('user123', fingerprint);
} catch (error) {
  if (error instanceof FingerprintError) {
    console.log('Error code:', error.code);
    console.log('Error message:', error.message);
  }
}
```

## Examples

See the `examples/` directory for comprehensive usage examples:

- `basic-usage.ts` - Basic enrollment and authentication
- `advanced-usage.ts` - Custom configuration and multiple fingerprints
- `error-handling.ts` - Error handling patterns

Run examples:

```bash
npm run example:basic
npm run example:advanced
```

## API Reference

### Types

```typescript
interface FingerprintTemplate {
  id: string;
  userId: string;
  template: number[];
  quality: number;
  createdAt: Date;
  updatedAt: Date;
}

interface FingerprintImage {
  data: Buffer;
  width: number;
  height: number;
  format: 'png' | 'jpg' | 'bmp';
  quality: number;
}

interface AuthenticationResult {
  success: boolean;
  userId: string | null;
  confidence: number;
  message: string;
  timestamp: Date;
}

interface EnrollmentResult {
  success: boolean;
  templateId: string | null;
  quality: number;
  message: string;
  timestamp: Date;
}
```

## Development

### Setup

```bash
git clone https://github.com/panchovial-max/fingerprint-suite.git
cd fingerprint-suite
npm install
```

### Build

```bash
npm run build
```

### Test

```bash
npm test
```

### Lint

```bash
npm run lint
npm run lint:fix
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## License

MIT License - see [LICENSE](LICENSE) file for details.

## Support

- 📧 Email: support@fingerprint-suite.com
- 🐛 Issues: [GitHub Issues](https://github.com/panchovial-max/fingerprint-suite/issues)
- 📖 Documentation: [Wiki](https://github.com/panchovial-max/fingerprint-suite/wiki)

## Changelog

### v1.0.0
- Initial release
- Core fingerprint processing
- Authentication system
- Memory database adapter
- Comprehensive examples
