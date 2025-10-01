import { FingerprintTemplate, FingerprintFeatures, MatchResult, MinutiaePoint } from '../types';

/**
 * Fingerprint matching algorithm implementation
 * Uses minutiae-based matching with geometric constraints
 */
export class FingerprintMatcher {
  private matchThreshold: number;
  private rotationTolerance: number;
  private translationTolerance: number;

  constructor(
    matchThreshold: number = 0.7,
    rotationTolerance: number = Math.PI / 6, // 30 degrees
    translationTolerance: number = 20 // pixels
  ) {
    this.matchThreshold = matchThreshold;
    this.rotationTolerance = rotationTolerance;
    this.translationTolerance = translationTolerance;
  }

  /**
   * Match a fingerprint template against stored templates
   */
  async matchTemplate(
    queryFeatures: FingerprintFeatures,
    storedTemplate: FingerprintTemplate
  ): Promise<MatchResult> {
    try {
      // Convert stored template back to features
      const storedFeatures = this.templateToFeatures(storedTemplate);
      
      // Perform minutiae matching
      const minutiaeScore = this.matchMinutiae(queryFeatures.minutiae, storedFeatures.minutiae);
      
      // Perform ridge pattern matching
      const ridgeScore = this.matchRidges(queryFeatures.ridges, storedFeatures.ridges);
      
      // Perform core/delta matching
      const coreDeltaScore = this.matchCoreDelta(
        queryFeatures.core,
        queryFeatures.delta,
        storedFeatures.core,
        storedFeatures.delta
      );
      
      // Calculate overall match score
      const overallScore = (minutiaeScore * 0.6) + (ridgeScore * 0.3) + (coreDeltaScore * 0.1);
      
      const isMatch = overallScore >= this.matchThreshold;
      
      return {
        isMatch,
        confidence: overallScore,
        score: overallScore,
        templateId: storedTemplate.id,
        userId: storedTemplate.userId
      };
    } catch (error) {
      throw new Error(`Template matching failed: ${error}`);
    }
  }

  /**
   * Convert template back to features (simplified)
   */
  private templateToFeatures(template: FingerprintTemplate): FingerprintFeatures {
    // This is a simplified conversion - in practice, you'd store
    // the features in a more structured format
    const minutiae: MinutiaePoint[] = [];
    const templateData = template.template;
    
    // Reconstruct minutiae from template data
    for (let i = 0; i < templateData.length; i += 5) {
      if (i + 4 < templateData.length) {
        minutiae.push({
          x: templateData[i],
          y: templateData[i + 1],
          angle: templateData[i + 2],
          type: templateData[i + 3] === 1 ? 'ridge_ending' : 'bifurcation',
          quality: templateData[i + 4]
        });
      }
    }
    
    return {
      minutiae,
      ridges: [], // Would need to store ridge data separately
      core: null, // Would need to store core/delta separately
      delta: null,
      quality: template.quality
    };
  }

  /**
   * Match minutiae points between two fingerprints
   */
  private matchMinutiae(
    queryMinutiae: MinutiaePoint[],
    storedMinutiae: MinutiaePoint[]
  ): number {
    if (queryMinutiae.length === 0 || storedMinutiae.length === 0) {
      return 0;
    }

    // Find best alignment using RANSAC-like approach
    let bestScore = 0;
    const maxIterations = 100;
    
    for (let iter = 0; iter < maxIterations; iter++) {
      // Randomly select a pair of minutiae for alignment
      const queryIdx = Math.floor(Math.random() * queryMinutiae.length);
      const storedIdx = Math.floor(Math.random() * storedMinutiae.length);
      
      const queryPoint = queryMinutiae[queryIdx];
      const storedPoint = storedMinutiae[storedIdx];
      
      // Calculate transformation parameters
      const dx = storedPoint.x - queryPoint.x;
      const dy = storedPoint.y - queryPoint.y;
      const dAngle = this.normalizeAngle(storedPoint.angle - queryPoint.angle);
      
      // Count matching minutiae under this transformation
      let matches = 0;
      for (const qMin of queryMinutiae) {
        const transformedX = qMin.x + dx;
        const transformedY = qMin.y + dy;
        const transformedAngle = this.normalizeAngle(qMin.angle + dAngle);
        
        // Find closest stored minutiae
        const closest = this.findClosestMinutiae(
          transformedX,
          transformedY,
          transformedAngle,
          storedMinutiae
        );
        
        if (closest && this.isMinutiaeMatch(qMin, closest, dx, dy, dAngle)) {
          matches++;
        }
      }
      
      const score = matches / Math.max(queryMinutiae.length, storedMinutiae.length);
      bestScore = Math.max(bestScore, score);
    }
    
    return bestScore;
  }

  /**
   * Find closest minutiae point
   */
  private findClosestMinutiae(
    x: number,
    y: number,
    angle: number,
    minutiae: MinutiaePoint[]
  ): MinutiaePoint | null {
    let closest: MinutiaePoint | null = null;
    let minDistance = Infinity;
    
    for (const min of minutiae) {
      const distance = Math.sqrt((x - min.x) ** 2 + (y - min.y) ** 2);
      if (distance < minDistance && distance <= this.translationTolerance) {
        minDistance = distance;
        closest = min;
      }
    }
    
    return closest;
  }

  /**
   * Check if two minutiae points match under transformation
   */
  private isMinutiaeMatch(
    query: MinutiaePoint,
    stored: MinutiaePoint,
    dx: number,
    dy: number,
    dAngle: number
  ): boolean {
    const transformedX = query.x + dx;
    const transformedY = query.y + dy;
    const transformedAngle = this.normalizeAngle(query.angle + dAngle);
    
    const positionError = Math.sqrt(
      (transformedX - stored.x) ** 2 + (transformedY - stored.y) ** 2
    );
    
    const angleError = Math.abs(this.normalizeAngle(transformedAngle - stored.angle));
    
    return (
      positionError <= this.translationTolerance &&
      angleError <= this.rotationTolerance &&
      query.type === stored.type
    );
  }

  /**
   * Match ridge patterns
   */
  private matchRidges(queryRidges: number[][], storedRidges: number[][]): number {
    if (queryRidges.length === 0 || storedRidges.length === 0) {
      return 0;
    }
    
    // Simplified ridge matching using correlation
    let totalCorrelation = 0;
    let comparisons = 0;
    
    const minLength = Math.min(queryRidges.length, storedRidges.length);
    
    for (let i = 0; i < minLength; i++) {
      const queryRidge = queryRidges[i];
      const storedRidge = storedRidges[i];
      
      if (queryRidge.length > 0 && storedRidge.length > 0) {
        const correlation = this.calculateCorrelation(queryRidge, storedRidge);
        totalCorrelation += correlation;
        comparisons++;
      }
    }
    
    return comparisons > 0 ? totalCorrelation / comparisons : 0;
  }

  /**
   * Calculate correlation between two ridge patterns
   */
  private calculateCorrelation(ridge1: number[], ridge2: number[]): number {
    const minLength = Math.min(ridge1.length, ridge2.length);
    if (minLength === 0) return 0;
    
    let sum1 = 0, sum2 = 0, sum1Sq = 0, sum2Sq = 0, pSum = 0;
    
    for (let i = 0; i < minLength; i++) {
      const val1 = ridge1[i];
      const val2 = ridge2[i];
      
      sum1 += val1;
      sum2 += val2;
      sum1Sq += val1 * val1;
      sum2Sq += val2 * val2;
      pSum += val1 * val2;
    }
    
    const num = pSum - (sum1 * sum2 / minLength);
    const den = Math.sqrt((sum1Sq - sum1 * sum1 / minLength) * (sum2Sq - sum2 * sum2 / minLength));
    
    return den === 0 ? 0 : num / den;
  }

  /**
   * Match core and delta points
   */
  private matchCoreDelta(
    queryCore: { x: number; y: number } | null,
    queryDelta: { x: number; y: number } | null,
    storedCore: { x: number; y: number } | null,
    storedDelta: { x: number; y: number } | null
  ): number {
    let score = 0;
    let comparisons = 0;
    
    // Match core points
    if (queryCore && storedCore) {
      const coreDistance = Math.sqrt(
        (queryCore.x - storedCore.x) ** 2 + (queryCore.y - storedCore.y) ** 2
      );
      score += coreDistance <= this.translationTolerance ? 1 : 0;
      comparisons++;
    }
    
    // Match delta points
    if (queryDelta && storedDelta) {
      const deltaDistance = Math.sqrt(
        (queryDelta.x - storedDelta.x) ** 2 + (queryDelta.y - storedDelta.y) ** 2
      );
      score += deltaDistance <= this.translationTolerance ? 1 : 0;
      comparisons++;
    }
    
    return comparisons > 0 ? score / comparisons : 0.5; // Neutral score if no points to compare
  }

  /**
   * Normalize angle to [-π, π] range
   */
  private normalizeAngle(angle: number): number {
    while (angle > Math.PI) angle -= 2 * Math.PI;
    while (angle < -Math.PI) angle += 2 * Math.PI;
    return angle;
  }

  /**
   * Update matching parameters
   */
  updateParameters(
    matchThreshold?: number,
    rotationTolerance?: number,
    translationTolerance?: number
  ): void {
    if (matchThreshold !== undefined) this.matchThreshold = matchThreshold;
    if (rotationTolerance !== undefined) this.rotationTolerance = rotationTolerance;
    if (translationTolerance !== undefined) this.translationTolerance = translationTolerance;
  }

  /**
   * Get current matching parameters
   */
  getParameters(): {
    matchThreshold: number;
    rotationTolerance: number;
    translationTolerance: number;
  } {
    return {
      matchThreshold: this.matchThreshold,
      rotationTolerance: this.rotationTolerance,
      translationTolerance: this.translationTolerance
    };
  }
}
