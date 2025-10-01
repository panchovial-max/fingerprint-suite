import { FingerprintImage, FingerprintFeatures, MinutiaePoint, FingerprintProcessorConfig } from '../types';
import Jimp from 'jimp';

/**
 * Core fingerprint processing class that handles image enhancement,
 * feature extraction, and minutiae detection
 */
export class FingerprintProcessor {
  private config: FingerprintProcessorConfig;

  constructor(config: Partial<FingerprintProcessorConfig> = {}) {
    this.config = {
      minQuality: 0.6,
      maxMinutiae: 100,
      minMinutiae: 10,
      matchThreshold: 0.7,
      imageEnhancement: true,
      noiseReduction: true,
      ...config
    };
  }

  /**
   * Process a fingerprint image and extract features
   */
  async processFingerprint(image: FingerprintImage): Promise<FingerprintFeatures> {
    try {
      // Load and enhance the image
      const enhancedImage = await this.enhanceImage(image);
      
      // Extract minutiae points
      const minutiae = await this.extractMinutiae(enhancedImage);
      
      // Extract ridge patterns
      const ridges = await this.extractRidges(enhancedImage);
      
      // Find core and delta points
      const core = await this.findCore(enhancedImage);
      const delta = await this.findDelta(enhancedImage);
      
      // Calculate overall quality
      const quality = this.calculateQuality(minutiae, enhancedImage);

      return {
        minutiae,
        ridges,
        core,
        delta,
        quality
      };
    } catch (error) {
      throw new Error(`Fingerprint processing failed: ${error}`);
    }
  }

  /**
   * Enhance fingerprint image quality
   */
  private async enhanceImage(image: FingerprintImage): Promise<Jimp> {
    const jimpImage = await Jimp.read(image.data);
    
    if (this.config.imageEnhancement) {
      // Convert to grayscale
      jimpImage.grayscale();
      
      // Apply histogram equalization
      this.applyHistogramEqualization(jimpImage);
      
      // Apply gaussian blur for noise reduction
      if (this.config.noiseReduction) {
        jimpImage.blur(1);
      }
      
      // Apply sharpening
      jimpImage.convolute([
        [0, -1, 0],
        [-1, 5, -1],
        [0, -1, 0]
      ]);
    }

    return jimpImage;
  }

  /**
   * Apply histogram equalization to improve contrast
   */
  private applyHistogramEqualization(image: Jimp): void {
    const histogram = new Array(256).fill(0);
    const pixels = image.bitmap.data;
    
    // Calculate histogram
    for (let i = 0; i < pixels.length; i += 4) {
      histogram[pixels[i]]++;
    }
    
    // Calculate cumulative distribution
    const cdf = new Array(256);
    cdf[0] = histogram[0];
    for (let i = 1; i < 256; i++) {
      cdf[i] = cdf[i - 1] + histogram[i];
    }
    
    // Normalize
    const totalPixels = pixels.length / 4;
    for (let i = 0; i < 256; i++) {
      cdf[i] = Math.round((cdf[i] / totalPixels) * 255);
    }
    
    // Apply transformation
    for (let i = 0; i < pixels.length; i += 4) {
      pixels[i] = cdf[pixels[i]];
      pixels[i + 1] = cdf[pixels[i + 1]];
      pixels[i + 2] = cdf[pixels[i + 2]];
    }
  }

  /**
   * Extract minutiae points from the enhanced image
   */
  private async extractMinutiae(image: Jimp): Promise<MinutiaePoint[]> {
    const minutiae: MinutiaePoint[] = [];
    const width = image.getWidth();
    const height = image.getHeight();
    const pixels = image.bitmap.data;
    
    // Convert to binary image
    const binaryImage = this.binarizeImage(pixels, width, height);
    
    // Apply thinning algorithm (Zhang-Suen)
    const thinnedImage = this.thinImage(binaryImage, width, height);
    
    // Find minutiae points
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const index = y * width + x;
        
        if (thinnedImage[index] === 1) {
          const neighbors = this.getNeighbors(thinnedImage, x, y, width, height);
          const crossings = this.countCrossings(neighbors);
          
          if (crossings === 1) {
            // Ridge ending
            minutiae.push({
              x,
              y,
              angle: this.calculateAngle(thinnedImage, x, y, width, height),
              type: 'ridge_ending',
              quality: this.calculateMinutiaeQuality(thinnedImage, x, y, width, height)
            });
          } else if (crossings === 3) {
            // Bifurcation
            minutiae.push({
              x,
              y,
              angle: this.calculateAngle(thinnedImage, x, y, width, height),
              type: 'bifurcation',
              quality: this.calculateMinutiaeQuality(thinnedImage, x, y, width, height)
            });
          }
        }
      }
    }
    
    // Filter minutiae by quality and limit count
    return minutiae
      .filter(m => m.quality >= this.config.minQuality)
      .sort((a, b) => b.quality - a.quality)
      .slice(0, this.config.maxMinutiae);
  }

  /**
   * Convert grayscale image to binary
   */
  private binarizeImage(pixels: Buffer, width: number, height: number): number[] {
    const binary = new Array(width * height);
    const threshold = this.calculateThreshold(pixels);
    
    for (let i = 0; i < pixels.length; i += 4) {
      const gray = pixels[i];
      const index = Math.floor(i / 4);
      binary[index] = gray < threshold ? 1 : 0;
    }
    
    return binary;
  }

  /**
   * Calculate optimal threshold for binarization
   */
  private calculateThreshold(pixels: Buffer): number {
    const histogram = new Array(256).fill(0);
    
    for (let i = 0; i < pixels.length; i += 4) {
      histogram[pixels[i]]++;
    }
    
    // Use Otsu's method for threshold calculation
    let total = pixels.length / 4;
    let sum = 0;
    for (let i = 0; i < 256; i++) {
      sum += i * histogram[i];
    }
    
    let sumB = 0;
    let wB = 0;
    let wF = 0;
    let varMax = 0;
    let threshold = 0;
    
    for (let t = 0; t < 256; t++) {
      wB += histogram[t];
      if (wB === 0) continue;
      
      wF = total - wB;
      if (wF === 0) break;
      
      sumB += t * histogram[t];
      
      let mB = sumB / wB;
      let mF = (sum - sumB) / wF;
      
      let varBetween = wB * wF * (mB - mF) * (mB - mF);
      
      if (varBetween > varMax) {
        varMax = varBetween;
        threshold = t;
      }
    }
    
    return threshold;
  }

  /**
   * Apply Zhang-Suen thinning algorithm
   */
  private thinImage(binary: number[], width: number, height: number): number[] {
    let thinned = [...binary];
    let changed = true;
    
    while (changed) {
      changed = false;
      
      // First pass
      const toRemove1: number[] = [];
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const index = y * width + x;
          if (thinned[index] === 1 && this.shouldRemove1(thinned, x, y, width, height)) {
            toRemove1.push(index);
          }
        }
      }
      
      toRemove1.forEach(index => {
        thinned[index] = 0;
        changed = true;
      });
      
      // Second pass
      const toRemove2: number[] = [];
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const index = y * width + x;
          if (thinned[index] === 1 && this.shouldRemove2(thinned, x, y, width, height)) {
            toRemove2.push(index);
          }
        }
      }
      
      toRemove2.forEach(index => {
        thinned[index] = 0;
        changed = true;
      });
    }
    
    return thinned;
  }

  /**
   * Check if pixel should be removed in first pass of thinning
   */
  private shouldRemove1(image: number[], x: number, y: number, width: number, height: number): boolean {
    const neighbors = this.getNeighbors(image, x, y, width, height);
    const crossings = this.countCrossings(neighbors);
    
    if (crossings !== 1) return false;
    
    const p2 = neighbors[1], p3 = neighbors[2], p4 = neighbors[3];
    const p5 = neighbors[4], p6 = neighbors[5], p7 = neighbors[6];
    const p8 = neighbors[7], p9 = neighbors[0];
    
    return (p2 * p4 * p6 === 0) && (p4 * p6 * p8 === 0);
  }

  /**
   * Check if pixel should be removed in second pass of thinning
   */
  private shouldRemove2(image: number[], x: number, y: number, width: number, height: number): boolean {
    const neighbors = this.getNeighbors(image, x, y, width, height);
    const crossings = this.countCrossings(neighbors);
    
    if (crossings !== 1) return false;
    
    const p2 = neighbors[1], p3 = neighbors[2], p4 = neighbors[3];
    const p5 = neighbors[4], p6 = neighbors[5], p7 = neighbors[6];
    const p8 = neighbors[7], p9 = neighbors[0];
    
    return (p2 * p4 * p8 === 0) && (p2 * p6 * p8 === 0);
  }

  /**
   * Get 8-connected neighbors of a pixel
   */
  private getNeighbors(image: number[], x: number, y: number, width: number, height: number): number[] {
    const neighbors: number[] = [];
    const offsets = [
      [-1, -1], [-1, 0], [-1, 1],
      [0, -1],           [0, 1],
      [1, -1],  [1, 0],  [1, 1]
    ];
    
    for (const [dx, dy] of offsets) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
        neighbors.push(image[ny * width + nx]);
      } else {
        neighbors.push(0);
      }
    }
    
    return neighbors;
  }

  /**
   * Count crossings in 8-connected neighborhood
   */
  private countCrossings(neighbors: number[]): number {
    let crossings = 0;
    for (let i = 0; i < neighbors.length; i++) {
      const next = (i + 1) % neighbors.length;
      if (neighbors[i] === 0 && neighbors[next] === 1) {
        crossings++;
      }
    }
    return crossings;
  }

  /**
   * Calculate minutiae angle
   */
  private calculateAngle(image: number[], x: number, y: number, width: number, height: number): number {
    // Simplified angle calculation based on local ridge direction
    const neighbors = this.getNeighbors(image, x, y, width, height);
    let sumX = 0, sumY = 0;
    
    for (let i = 0; i < neighbors.length; i++) {
      if (neighbors[i] === 1) {
        const angle = (i * Math.PI * 2) / 8;
        sumX += Math.cos(angle);
        sumY += Math.sin(angle);
      }
    }
    
    return Math.atan2(sumY, sumX);
  }

  /**
   * Calculate minutiae quality based on local contrast
   */
  private calculateMinutiaeQuality(image: number[], x: number, y: number, width: number, height: number): number {
    // Simplified quality calculation
    const neighbors = this.getNeighbors(image, x, y, width, height);
    const ridgeCount = neighbors.filter(n => n === 1).length;
    return Math.min(ridgeCount / 8, 1.0);
  }

  /**
   * Extract ridge patterns
   */
  private async extractRidges(image: Jimp): Promise<number[][]> {
    // Simplified ridge extraction
    const width = image.getWidth();
    const height = image.getHeight();
    const ridges: number[][] = [];
    
    // This is a placeholder - in a real implementation, you would use
    // more sophisticated ridge following algorithms
    for (let y = 0; y < height; y += 10) {
      const ridge: number[] = [];
      for (let x = 0; x < width; x += 10) {
        const pixel = image.getPixelColor(x, y);
        const gray = (pixel >> 24) & 0xFF;
        ridge.push(gray);
      }
      ridges.push(ridge);
    }
    
    return ridges;
  }

  /**
   * Find core point (simplified)
   */
  private async findCore(image: Jimp): Promise<{ x: number; y: number } | null> {
    // Simplified core detection - in practice, this would use
    // more sophisticated algorithms like Poincaré index
    const width = image.getWidth();
    const height = image.getHeight();
    
    // Look for areas with high curvature
    for (let y = height / 4; y < (3 * height) / 4; y += 5) {
      for (let x = width / 4; x < (3 * width) / 4; x += 5) {
        // Placeholder logic - would need actual curvature calculation
        if (Math.random() > 0.95) {
          return { x, y };
        }
      }
    }
    
    return null;
  }

  /**
   * Find delta point (simplified)
   */
  private async findDelta(image: Jimp): Promise<{ x: number; y: number } | null> {
    // Simplified delta detection
    const width = image.getWidth();
    const height = image.getHeight();
    
    // Look in lower portion of image
    for (let y = height / 2; y < height; y += 5) {
      for (let x = 0; x < width; x += 5) {
        // Placeholder logic - would need actual delta detection
        if (Math.random() > 0.98) {
          return { x, y };
        }
      }
    }
    
    return null;
  }

  /**
   * Calculate overall fingerprint quality
   */
  private calculateQuality(minutiae: MinutiaePoint[], image: Jimp): number {
    if (minutiae.length < this.config.minMinutiae) {
      return 0;
    }
    
    const avgMinutiaeQuality = minutiae.reduce((sum, m) => sum + m.quality, 0) / minutiae.length;
    const minutiaeScore = Math.min(minutiae.length / this.config.maxMinutiae, 1.0);
    
    return (avgMinutiaeQuality + minutiaeScore) / 2;
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<FingerprintProcessorConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current configuration
   */
  getConfig(): FingerprintProcessorConfig {
    return { ...this.config };
  }
}
