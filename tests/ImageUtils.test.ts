import { ImageUtils } from '../src/utils/ImageUtils';
import { FingerprintImage } from '../src/types';

describe('ImageUtils', () => {
  describe('validateFingerprintImage', () => {
    it('should validate correct fingerprint image', () => {
      const validImage: FingerprintImage = {
        data: Buffer.from([1, 2, 3, 4]),
        width: 100,
        height: 100,
        format: 'png',
        quality: 0.8
      };

      expect(ImageUtils.validateFingerprintImage(validImage)).toBe(true);
    });

    it('should reject image with invalid data', () => {
      const invalidImage: FingerprintImage = {
        data: Buffer.from([]),
        width: 100,
        height: 100,
        format: 'png',
        quality: 0.8
      };

      expect(ImageUtils.validateFingerprintImage(invalidImage)).toBe(false);
    });

    it('should reject image with invalid dimensions', () => {
      const invalidImage: FingerprintImage = {
        data: Buffer.from([1, 2, 3, 4]),
        width: 0,
        height: 100,
        format: 'png',
        quality: 0.8
      };

      expect(ImageUtils.validateFingerprintImage(invalidImage)).toBe(false);
    });

    it('should reject image with invalid format', () => {
      const invalidImage = {
        data: Buffer.from([1, 2, 3, 4]),
        width: 100,
        height: 100,
        format: 'gif' as any,
        quality: 0.8
      };

      expect(ImageUtils.validateFingerprintImage(invalidImage)).toBe(false);
    });

    it('should reject image with invalid quality', () => {
      const invalidImage: FingerprintImage = {
        data: Buffer.from([1, 2, 3, 4]),
        width: 100,
        height: 100,
        format: 'png',
        quality: 1.5
      };

      expect(ImageUtils.validateFingerprintImage(invalidImage)).toBe(false);
    });
  });

  describe('createTestFingerprintImage', () => {
    it('should create test fingerprint with default dimensions', () => {
      const image = ImageUtils.createTestFingerprintImage();
      
      expect(image.width).toBe(300);
      expect(image.height).toBe(300);
      expect(image.format).toBe('png');
      expect(image.quality).toBe(0.8);
      expect(image.data.length).toBeGreaterThan(0);
    });

    it('should create test fingerprint with custom dimensions', () => {
      const image = ImageUtils.createTestFingerprintImage(200, 150);
      
      expect(image.width).toBe(200);
      expect(image.height).toBe(150);
      expect(image.data.length).toBe(200 * 150 * 4); // RGBA
    });
  });

  describe('calculateImageQuality', () => {
    it('should calculate quality metrics for test image', async () => {
      const image = ImageUtils.createTestFingerprintImage(100, 100);
      const quality = await ImageUtils.calculateImageQuality(image);
      
      expect(quality.contrast).toBeGreaterThanOrEqual(0);
      expect(quality.contrast).toBeLessThanOrEqual(1);
      expect(quality.brightness).toBeGreaterThanOrEqual(0);
      expect(quality.brightness).toBeLessThanOrEqual(1);
      expect(quality.sharpness).toBeGreaterThanOrEqual(0);
      expect(quality.sharpness).toBeLessThanOrEqual(1);
      expect(quality.overall).toBeGreaterThanOrEqual(0);
      expect(quality.overall).toBeLessThanOrEqual(1);
    });
  });

  describe('loadImageFromBuffer', () => {
    it('should load image from valid buffer', async () => {
      const testImage = ImageUtils.createTestFingerprintImage(50, 50);
      const loadedImage = await ImageUtils.loadImageFromBuffer(testImage.data, 'png');
      
      expect(loadedImage.width).toBe(50);
      expect(loadedImage.height).toBe(50);
      expect(loadedImage.format).toBe('png');
    });

    it('should throw error for invalid buffer', async () => {
      const invalidBuffer = Buffer.from([1, 2, 3]);
      
      await expect(ImageUtils.loadImageFromBuffer(invalidBuffer))
        .rejects.toThrow();
    });
  });

  describe('resizeImage', () => {
    it('should resize image to new dimensions', async () => {
      const originalImage = ImageUtils.createTestFingerprintImage(100, 100);
      const resizedImage = await ImageUtils.resizeImage(originalImage, 200, 150);
      
      expect(resizedImage.width).toBe(200);
      expect(resizedImage.height).toBe(150);
      expect(resizedImage.format).toBe('png');
    });
  });

  describe('toGrayscale', () => {
    it('should convert image to grayscale', async () => {
      const originalImage = ImageUtils.createTestFingerprintImage(50, 50);
      const grayscaleImage = await ImageUtils.toGrayscale(originalImage);
      
      expect(grayscaleImage.width).toBe(50);
      expect(grayscaleImage.height).toBe(50);
      expect(grayscaleImage.format).toBe('png');
    });
  });
});
