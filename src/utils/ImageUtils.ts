import { FingerprintImage } from '../types';
import Jimp from 'jimp';

/**
 * Utility functions for image processing and validation
 */
export class ImageUtils {
  /**
   * Validate fingerprint image
   */
  static validateFingerprintImage(image: FingerprintImage): boolean {
    if (!image || !image.data || image.data.length === 0) {
      return false;
    }
    
    if (image.width <= 0 || image.height <= 0) {
      return false;
    }
    
    if (!['png', 'jpg', 'bmp'].includes(image.format)) {
      return false;
    }
    
    if (image.quality < 0 || image.quality > 1) {
      return false;
    }
    
    return true;
  }

  /**
   * Load image from file path
   */
  static async loadImageFromPath(filePath: string): Promise<FingerprintImage> {
    try {
      const jimpImage = await Jimp.read(filePath);
      const buffer = await jimpImage.getBufferAsync(Jimp.MIME_PNG);
      
      return {
        data: buffer,
        width: jimpImage.getWidth(),
        height: jimpImage.getHeight(),
        format: 'png',
        quality: 1.0
      };
    } catch (error) {
      throw new Error(`Failed to load image from ${filePath}: ${error}`);
    }
  }

  /**
   * Load image from buffer
   */
  static async loadImageFromBuffer(buffer: Buffer, format: 'png' | 'jpg' | 'bmp' = 'png'): Promise<FingerprintImage> {
    try {
      const jimpImage = await Jimp.read(buffer);
      
      return {
        data: buffer,
        width: jimpImage.getWidth(),
        height: jimpImage.getHeight(),
        format,
        quality: 1.0
      };
    } catch (error) {
      throw new Error(`Failed to load image from buffer: ${error}`);
    }
  }

  /**
   * Resize image to standard dimensions
   */
  static async resizeImage(
    image: FingerprintImage, 
    width: number, 
    height: number
  ): Promise<FingerprintImage> {
    try {
      const jimpImage = await Jimp.read(image.data);
      const resized = jimpImage.resize(width, height);
      const buffer = await resized.getBufferAsync(Jimp.MIME_PNG);
      
      return {
        data: buffer,
        width: resized.getWidth(),
        height: resized.getHeight(),
        format: 'png',
        quality: image.quality
      };
    } catch (error) {
      throw new Error(`Failed to resize image: ${error}`);
    }
  }

  /**
   * Convert image to grayscale
   */
  static async toGrayscale(image: FingerprintImage): Promise<FingerprintImage> {
    try {
      const jimpImage = await Jimp.read(image.data);
      jimpImage.grayscale();
      const buffer = await jimpImage.getBufferAsync(Jimp.MIME_PNG);
      
      return {
        data: buffer,
        width: jimpImage.getWidth(),
        height: jimpImage.getHeight(),
        format: 'png',
        quality: image.quality
      };
    } catch (error) {
      throw new Error(`Failed to convert image to grayscale: ${error}`);
    }
  }

  /**
   * Calculate image quality metrics
   */
  static async calculateImageQuality(image: FingerprintImage): Promise<{
    contrast: number;
    brightness: number;
    sharpness: number;
    overall: number;
  }> {
    try {
      const jimpImage = await Jimp.read(image.data);
      const pixels = jimpImage.bitmap.data;
      
      // Calculate brightness
      let brightness = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        const gray = (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;
        brightness += gray;
      }
      brightness /= (pixels.length / 4);
      brightness /= 255; // Normalize to 0-1
      
      // Calculate contrast (standard deviation)
      let variance = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        const gray = (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;
        variance += Math.pow(gray - brightness * 255, 2);
      }
      variance /= (pixels.length / 4);
      const contrast = Math.sqrt(variance) / 255; // Normalize to 0-1
      
      // Calculate sharpness (simplified Laplacian)
      let sharpness = 0;
      const width = jimpImage.getWidth();
      const height = jimpImage.getHeight();
      
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const center = (pixels[(y * width + x) * 4] + 
                         pixels[(y * width + x) * 4 + 1] + 
                         pixels[(y * width + x) * 4 + 2]) / 3;
          
          const neighbors = [
            (pixels[((y - 1) * width + x) * 4] + 
             pixels[((y - 1) * width + x) * 4 + 1] + 
             pixels[((y - 1) * width + x) * 4 + 2]) / 3,
            (pixels[(y * width + (x - 1)) * 4] + 
             pixels[(y * width + (x - 1)) * 4 + 1] + 
             pixels[(y * width + (x - 1)) * 4 + 2]) / 3,
            (pixels[(y * width + (x + 1)) * 4] + 
             pixels[(y * width + (x + 1)) * 4 + 1] + 
             pixels[(y * width + (x + 1)) * 4 + 2]) / 3,
            (pixels[((y + 1) * width + x) * 4] + 
             pixels[((y + 1) * width + x) * 4 + 1] + 
             pixels[((y + 1) * width + x) * 4 + 2]) / 3
          ];
          
          const laplacian = Math.abs(4 * center - neighbors.reduce((sum, n) => sum + n, 0));
          sharpness += laplacian;
        }
      }
      sharpness /= ((width - 2) * (height - 2) * 255); // Normalize
      
      // Calculate overall quality (weighted average)
      const overall = (contrast * 0.4) + (sharpness * 0.4) + (Math.abs(brightness - 0.5) * 0.2);
      
      return {
        contrast,
        brightness,
        sharpness,
        overall: Math.min(overall, 1.0)
      };
    } catch (error) {
      throw new Error(`Failed to calculate image quality: ${error}`);
    }
  }

  /**
   * Save image to file
   */
  static async saveImageToFile(image: FingerprintImage, filePath: string): Promise<void> {
    try {
      const jimpImage = await Jimp.read(image.data);
      await jimpImage.writeAsync(filePath);
    } catch (error) {
      throw new Error(`Failed to save image to ${filePath}: ${error}`);
    }
  }

  /**
   * Create a test fingerprint image (for testing purposes)
   */
  static createTestFingerprintImage(
    width: number = 300,
    height: number = 300
  ): FingerprintImage {
    // Create a simple test pattern using Jimp
    const jimpImage = new Jimp(width, height, 0xFFFFFFFF); // White background
    
    // Add some ridge patterns
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        // Create wavy ridge patterns
        const ridgePattern = Math.sin(x * 0.02) * Math.cos(y * 0.02);
        const noise = (Math.random() - 0.5) * 0.1;
        const intensity = Math.abs(ridgePattern + noise);
        
        // Convert to grayscale color (RGBA format)
        const gray = Math.max(0, Math.min(255, Math.floor(intensity * 255)));
        const color = Jimp.rgbaToInt(gray, gray, gray, 255);
        
        jimpImage.setPixelColor(color, x, y);
      }
    }
    
    // Get the buffer - use a synchronous approach
    const buffer = Buffer.from(jimpImage.bitmap.data);
    
    return {
      data: buffer,
      width,
      height,
      format: 'png',
      quality: 0.8
    };
  }
}
