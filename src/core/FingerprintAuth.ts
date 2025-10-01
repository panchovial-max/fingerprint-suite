import { 
  FingerprintTemplate, 
  FingerprintImage, 
  AuthenticationResult, 
  EnrollmentResult,
  DatabaseAdapter,
  FingerprintError,
  FingerprintErrorCode
} from '../types';
import { FingerprintProcessor } from './FingerprintProcessor';
import { FingerprintMatcher } from './FingerprintMatcher';
import { v4 as uuidv4 } from 'uuid';

/**
 * Main fingerprint authentication system
 * Handles enrollment, authentication, and template management
 */
export class FingerprintAuth {
  private processor: FingerprintProcessor;
  private matcher: FingerprintMatcher;
  private database: DatabaseAdapter;

  constructor(
    database: DatabaseAdapter,
    processorConfig?: any,
    matcherConfig?: any
  ) {
    this.database = database;
    this.processor = new FingerprintProcessor(processorConfig);
    this.matcher = new FingerprintMatcher(
      matcherConfig?.matchThreshold,
      matcherConfig?.rotationTolerance,
      matcherConfig?.translationTolerance
    );
  }

  /**
   * Enroll a new fingerprint for a user
   */
  async enrollFingerprint(
    userId: string,
    fingerprintImage: FingerprintImage,
    templateId?: string
  ): Promise<EnrollmentResult> {
    try {
      // Validate input
      if (!userId || !fingerprintImage) {
        throw new FingerprintError(
          FingerprintErrorCode.INVALID_IMAGE,
          'User ID and fingerprint image are required'
        );
      }

      // Process the fingerprint image
      const features = await this.processor.processFingerprint(fingerprintImage);
      
      // Check if quality is sufficient
      if (features.quality < this.processor.getConfig().minQuality) {
        return {
          success: false,
          templateId: null,
          quality: features.quality,
          message: 'Fingerprint quality is too low for enrollment',
          timestamp: new Date()
        };
      }

      // Check if we have enough minutiae
      if (features.minutiae.length < this.processor.getConfig().minMinutiae) {
        return {
          success: false,
          templateId: null,
          quality: features.quality,
          message: 'Insufficient minutiae points detected',
          timestamp: new Date()
        };
      }

      // Convert features to template
      const template = this.featuresToTemplate(features, userId, templateId);
      
      // Save template to database
      const saved = await this.database.saveTemplate(template);
      
      if (!saved) {
        throw new FingerprintError(
          FingerprintErrorCode.DATABASE_ERROR,
          'Failed to save fingerprint template'
        );
      }

      return {
        success: true,
        templateId: template.id,
        quality: features.quality,
        message: 'Fingerprint enrolled successfully',
        timestamp: new Date()
      };

    } catch (error) {
      if (error instanceof FingerprintError) {
        throw error;
      }
      
      return {
        success: false,
        templateId: null,
        quality: 0,
        message: `Enrollment failed: ${error}`,
        timestamp: new Date()
      };
    }
  }

  /**
   * Authenticate a user using their fingerprint
   */
  async authenticateFingerprint(
    fingerprintImage: FingerprintImage,
    userId?: string
  ): Promise<AuthenticationResult> {
    try {
      // Validate input
      if (!fingerprintImage) {
        throw new FingerprintError(
          FingerprintErrorCode.INVALID_IMAGE,
          'Fingerprint image is required'
        );
      }

      // Process the fingerprint image
      const features = await this.processor.processFingerprint(fingerprintImage);
      
      // Check if quality is sufficient
      if (features.quality < this.processor.getConfig().minQuality) {
        return {
          success: false,
          userId: null,
          confidence: 0,
          message: 'Fingerprint quality is too low for authentication',
          timestamp: new Date()
        };
      }

      // Get templates to match against
      let templates: FingerprintTemplate[];
      
      if (userId) {
        // Match against specific user's templates
        templates = await this.database.getTemplatesByUser(userId);
      } else {
        // Search all templates (1:N matching)
        const searchTemplate = this.featuresToTemplate(features, 'search', 'search');
        templates = await this.database.searchTemplates(searchTemplate);
      }

      if (templates.length === 0) {
        return {
          success: false,
          userId: null,
          confidence: 0,
          message: 'No templates found for matching',
          timestamp: new Date()
        };
      }

      // Match against all templates
      let bestMatch = null;
      let bestScore = 0;

      for (const template of templates) {
        const matchResult = await this.matcher.matchTemplate(features, template);
        
        if (matchResult.isMatch && matchResult.confidence > bestScore) {
          bestMatch = matchResult;
          bestScore = matchResult.confidence;
        }
      }

      if (bestMatch && bestScore >= this.matcher.getParameters().matchThreshold) {
        return {
          success: true,
          userId: bestMatch.userId,
          confidence: bestScore,
          message: 'Authentication successful',
          timestamp: new Date()
        };
      } else {
        return {
          success: false,
          userId: null,
          confidence: bestScore,
          message: 'Authentication failed - no matching fingerprint found',
          timestamp: new Date()
        };
      }

    } catch (error) {
      if (error instanceof FingerprintError) {
        throw error;
      }
      
      return {
        success: false,
        userId: null,
        confidence: 0,
        message: `Authentication failed: ${error}`,
        timestamp: new Date()
      };
    }
  }

  /**
   * Update an existing fingerprint template
   */
  async updateFingerprint(
    templateId: string,
    fingerprintImage: FingerprintImage
  ): Promise<EnrollmentResult> {
    try {
      // Get existing template
      const existingTemplate = await this.database.getTemplate(templateId);
      
      if (!existingTemplate) {
        throw new FingerprintError(
          FingerprintErrorCode.TEMPLATE_NOT_FOUND,
          'Template not found'
        );
      }

      // Process new fingerprint
      const features = await this.processor.processFingerprint(fingerprintImage);
      
      // Check quality
      if (features.quality < this.processor.getConfig().minQuality) {
        return {
          success: false,
          templateId: null,
          quality: features.quality,
          message: 'Fingerprint quality is too low for update',
          timestamp: new Date()
        };
      }

      // Create updated template
      const updatedTemplate = this.featuresToTemplate(
        features, 
        existingTemplate.userId, 
        templateId
      );
      updatedTemplate.createdAt = existingTemplate.createdAt;
      updatedTemplate.updatedAt = new Date();

      // Save updated template
      const saved = await this.database.saveTemplate(updatedTemplate);
      
      if (!saved) {
        throw new FingerprintError(
          FingerprintErrorCode.DATABASE_ERROR,
          'Failed to update fingerprint template'
        );
      }

      return {
        success: true,
        templateId: updatedTemplate.id,
        quality: features.quality,
        message: 'Fingerprint updated successfully',
        timestamp: new Date()
      };

    } catch (error) {
      if (error instanceof FingerprintError) {
        throw error;
      }
      
      return {
        success: false,
        templateId: null,
        quality: 0,
        message: `Update failed: ${error}`,
        timestamp: new Date()
      };
    }
  }

  /**
   * Delete a fingerprint template
   */
  async deleteFingerprint(templateId: string): Promise<boolean> {
    try {
      return await this.database.deleteTemplate(templateId);
    } catch (error) {
      throw new FingerprintError(
        FingerprintErrorCode.DATABASE_ERROR,
        `Failed to delete template: ${error}`
      );
    }
  }

  /**
   * Get all templates for a user
   */
  async getUserTemplates(userId: string): Promise<FingerprintTemplate[]> {
    try {
      return await this.database.getTemplatesByUser(userId);
    } catch (error) {
      throw new FingerprintError(
        FingerprintErrorCode.DATABASE_ERROR,
        `Failed to get user templates: ${error}`
      );
    }
  }

  /**
   * Convert features to template format
   */
  private featuresToTemplate(
    features: any,
    userId: string,
    templateId?: string
  ): FingerprintTemplate {
    const template: number[] = [];
    
    // Serialize minutiae points
    for (const minutia of features.minutiae) {
      template.push(
        minutia.x,
        minutia.y,
        minutia.angle,
        minutia.type === 'ridge_ending' ? 1 : 0,
        minutia.quality
      );
    }
    
    // Add ridge data (simplified)
    for (const ridge of features.ridges) {
      template.push(...ridge);
    }
    
    // Add core and delta points
    if (features.core) {
      template.push(features.core.x, features.core.y);
    } else {
      template.push(-1, -1);
    }
    
    if (features.delta) {
      template.push(features.delta.x, features.delta.y);
    } else {
      template.push(-1, -1);
    }

    return {
      id: templateId || uuidv4(),
      userId,
      template,
      quality: features.quality,
      createdAt: new Date(),
      updatedAt: new Date()
    };
  }

  /**
   * Get system statistics
   */
  async getSystemStats(): Promise<{
    totalTemplates: number;
    totalUsers: number;
    averageQuality: number;
  }> {
    // This would need to be implemented based on your database adapter
    // For now, return placeholder data
    return {
      totalTemplates: 0,
      totalUsers: 0,
      averageQuality: 0
    };
  }

  /**
   * Update processor configuration
   */
  updateProcessorConfig(config: any): void {
    this.processor.updateConfig(config);
  }

  /**
   * Update matcher configuration
   */
  updateMatcherConfig(config: any): void {
    this.matcher.updateParameters(
      config.matchThreshold,
      config.rotationTolerance,
      config.translationTolerance
    );
  }

  /**
   * Get current configurations
   */
  getConfigurations(): {
    processor: any;
    matcher: any;
  } {
    return {
      processor: this.processor.getConfig(),
      matcher: this.matcher.getParameters()
    };
  }
}
