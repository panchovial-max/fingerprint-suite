/**
 * Core types and interfaces for the fingerprint authentication system
 */

export interface FingerprintTemplate {
  id: string;
  userId: string;
  template: number[];
  quality: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface FingerprintImage {
  data: Buffer;
  width: number;
  height: number;
  format: 'png' | 'jpg' | 'bmp';
  quality: number;
}

export interface MinutiaePoint {
  x: number;
  y: number;
  angle: number;
  type: 'ridge_ending' | 'bifurcation';
  quality: number;
}

export interface FingerprintFeatures {
  minutiae: MinutiaePoint[];
  ridges: number[][];
  core: { x: number; y: number } | null;
  delta: { x: number; y: number } | null;
  quality: number;
}

export interface MatchResult {
  isMatch: boolean;
  confidence: number;
  score: number;
  templateId: string;
  userId: string;
}

export interface AuthenticationResult {
  success: boolean;
  userId: string | null;
  confidence: number;
  message: string;
  timestamp: Date;
}

export interface EnrollmentResult {
  success: boolean;
  templateId: string | null;
  quality: number;
  message: string;
  timestamp: Date;
}

export interface FingerprintProcessorConfig {
  minQuality: number;
  maxMinutiae: number;
  minMinutiae: number;
  matchThreshold: number;
  imageEnhancement: boolean;
  noiseReduction: boolean;
}

export interface DatabaseAdapter {
  saveTemplate(template: FingerprintTemplate): Promise<boolean>;
  getTemplate(templateId: string): Promise<FingerprintTemplate | null>;
  getTemplatesByUser(userId: string): Promise<FingerprintTemplate[]>;
  deleteTemplate(templateId: string): Promise<boolean>;
  searchTemplates(query: FingerprintTemplate): Promise<FingerprintTemplate[]>;
}

export enum FingerprintErrorCode {
  INVALID_IMAGE = 'INVALID_IMAGE',
  LOW_QUALITY = 'LOW_QUALITY',
  NO_MINUTIAE = 'NO_MINUTIAE',
  TEMPLATE_NOT_FOUND = 'TEMPLATE_NOT_FOUND',
  AUTHENTICATION_FAILED = 'AUTHENTICATION_FAILED',
  ENROLLMENT_FAILED = 'ENROLLMENT_FAILED',
  DATABASE_ERROR = 'DATABASE_ERROR'
}

export class FingerprintError extends Error {
  constructor(
    public code: FingerprintErrorCode,
    message: string,
    public details?: any
  ) {
    super(message);
    this.name = 'FingerprintError';
  }
}
