/**
 * Fingerprint Suite - A comprehensive fingerprint recognition and authentication system
 * 
 * This library provides:
 * - Fingerprint image processing and enhancement
 * - Minutiae extraction and matching
 * - User enrollment and authentication
 * - Template management and storage
 * - Configurable matching algorithms
 */

// Core classes
export { FingerprintAuth } from './core/FingerprintAuth';
export { FingerprintProcessor } from './core/FingerprintProcessor';
export { FingerprintMatcher } from './core/FingerprintMatcher';

// Database adapters
export { MemoryDatabase } from './utils/MemoryDatabase';

// Utilities
export { ImageUtils } from './utils/ImageUtils';

// Types and interfaces
export * from './types';

// Default configurations
export const DEFAULT_PROCESSOR_CONFIG = {
  minQuality: 0.6,
  maxMinutiae: 100,
  minMinutiae: 10,
  matchThreshold: 0.7,
  imageEnhancement: true,
  noiseReduction: true
};

export const DEFAULT_MATCHER_CONFIG = {
  matchThreshold: 0.7,
  rotationTolerance: Math.PI / 6, // 30 degrees
  translationTolerance: 20 // pixels
};

/**
 * Create a new fingerprint authentication system with default configuration
 */
export function createFingerprintAuth(database?: any) {
  const { MemoryDatabase } = require('./utils/MemoryDatabase');
  const { FingerprintAuth } = require('./core/FingerprintAuth');
  const db = database || new MemoryDatabase();
  return new FingerprintAuth(db, DEFAULT_PROCESSOR_CONFIG, DEFAULT_MATCHER_CONFIG);
}

/**
 * Create a test fingerprint image for development and testing
 */
export function createTestFingerprint(width: number = 300, height: number = 300) {
  const { ImageUtils } = require('./utils/ImageUtils');
  return ImageUtils.createTestFingerprintImage(width, height);
}
