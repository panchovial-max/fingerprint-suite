import { FingerprintAuth } from '../src/core/FingerprintAuth';
import { MemoryDatabase } from '../src/utils/MemoryDatabase';
import { ImageUtils } from '../src/utils/ImageUtils';
import { FingerprintError } from '../src/types';

describe('FingerprintAuth', () => {
  let auth: FingerprintAuth;
  let database: MemoryDatabase;
  let testFingerprint: any;

  beforeEach(() => {
    database = new MemoryDatabase();
    auth = new FingerprintAuth(database);
    testFingerprint = ImageUtils.createTestFingerprintImage(300, 300);
  });

  afterEach(() => {
    database.clear();
  });

  describe('enrollFingerprint', () => {
    it('should successfully enroll a valid fingerprint', async () => {
      const result = await auth.enrollFingerprint('user123', testFingerprint);
      
      expect(result.success).toBe(true);
      expect(result.templateId).toBeDefined();
      expect(result.quality).toBeGreaterThan(0);
      expect(result.message).toContain('successfully');
    });

    it('should fail enrollment with invalid image', async () => {
      const invalidImage = {
        data: Buffer.from([]),
        width: 0,
        height: 0,
        format: 'png' as const,
        quality: 0
      };

      const result = await auth.enrollFingerprint('user123', invalidImage);
      
      expect(result.success).toBe(false);
      expect(result.templateId).toBeNull();
      expect(result.message).toContain('quality');
    });

    it('should fail enrollment with missing userId', async () => {
      await expect(auth.enrollFingerprint('', testFingerprint))
        .rejects.toThrow(FingerprintError);
    });

    it('should allow multiple enrollments for same user', async () => {
      const result1 = await auth.enrollFingerprint('user123', testFingerprint);
      const result2 = await auth.enrollFingerprint('user123', testFingerprint);
      
      expect(result1.success).toBe(true);
      expect(result2.success).toBe(true);
      expect(result1.templateId).not.toBe(result2.templateId);
    });
  });

  describe('authenticateFingerprint', () => {
    beforeEach(async () => {
      await auth.enrollFingerprint('user123', testFingerprint);
    });

    it('should successfully authenticate enrolled user', async () => {
      const result = await auth.authenticateFingerprint(testFingerprint, 'user123');
      
      expect(result.success).toBe(true);
      expect(result.userId).toBe('user123');
      expect(result.confidence).toBeGreaterThan(0);
    });

    it('should fail authentication for non-enrolled user', async () => {
      const result = await auth.authenticateFingerprint(testFingerprint, 'nonexistent');
      
      expect(result.success).toBe(false);
      expect(result.userId).toBeNull();
    });

    it('should perform 1:N matching when no userId provided', async () => {
      const result = await auth.authenticateFingerprint(testFingerprint);
      
      expect(result.success).toBe(true);
      expect(result.userId).toBe('user123');
    });

    it('should fail authentication with invalid image', async () => {
      const invalidImage = {
        data: Buffer.from([]),
        width: 0,
        height: 0,
        format: 'png' as const,
        quality: 0
      };

      const result = await auth.authenticateFingerprint(invalidImage, 'user123');
      
      expect(result.success).toBe(false);
      expect(result.message).toContain('quality');
    });
  });

  describe('updateFingerprint', () => {
    let templateId: string;

    beforeEach(async () => {
      const result = await auth.enrollFingerprint('user123', testFingerprint);
      templateId = result.templateId!;
    });

    it('should successfully update existing template', async () => {
      const newFingerprint = ImageUtils.createTestFingerprintImage(300, 300);
      const result = await auth.updateFingerprint(templateId, newFingerprint);
      
      expect(result.success).toBe(true);
      expect(result.templateId).toBe(templateId);
    });

    it('should fail update for non-existent template', async () => {
      const result = await auth.updateFingerprint('nonexistent', testFingerprint);
      
      expect(result.success).toBe(false);
      expect(result.message).toContain('not found');
    });
  });

  describe('deleteFingerprint', () => {
    let templateId: string;

    beforeEach(async () => {
      const result = await auth.enrollFingerprint('user123', testFingerprint);
      templateId = result.templateId!;
    });

    it('should successfully delete existing template', async () => {
      const result = await auth.deleteFingerprint(templateId);
      
      expect(result).toBe(true);
    });

    it('should return false for non-existent template', async () => {
      const result = await auth.deleteFingerprint('nonexistent');
      
      expect(result).toBe(false);
    });
  });

  describe('getUserTemplates', () => {
    beforeEach(async () => {
      await auth.enrollFingerprint('user123', testFingerprint);
      await auth.enrollFingerprint('user123', testFingerprint);
    });

    it('should return all templates for user', async () => {
      const templates = await auth.getUserTemplates('user123');
      
      expect(templates).toHaveLength(2);
      expect(templates.every(t => t.userId === 'user123')).toBe(true);
    });

    it('should return empty array for user with no templates', async () => {
      const templates = await auth.getUserTemplates('nonexistent');
      
      expect(templates).toHaveLength(0);
    });
  });

  describe('configuration', () => {
    it('should update processor configuration', () => {
      auth.updateProcessorConfig({ minQuality: 0.8 });
      
      const config = auth.getConfigurations();
      expect(config.processor.minQuality).toBe(0.8);
    });

    it('should update matcher configuration', () => {
      auth.updateMatcherConfig({ matchThreshold: 0.9 });
      
      const config = auth.getConfigurations();
      expect(config.matcher.matchThreshold).toBe(0.9);
    });
  });
});
