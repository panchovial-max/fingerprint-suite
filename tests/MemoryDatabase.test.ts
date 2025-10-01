import { MemoryDatabase } from '../src/utils/MemoryDatabase';
import { FingerprintTemplate } from '../src/types';

describe('MemoryDatabase', () => {
  let database: MemoryDatabase;
  let testTemplate: FingerprintTemplate;

  beforeEach(() => {
    database = new MemoryDatabase();
    testTemplate = {
      id: 'template1',
      userId: 'user123',
      template: [1, 2, 3, 4, 5],
      quality: 0.8,
      createdAt: new Date(),
      updatedAt: new Date()
    };
  });

  afterEach(() => {
    database.clear();
  });

  describe('saveTemplate', () => {
    it('should save template successfully', async () => {
      const result = await database.saveTemplate(testTemplate);
      
      expect(result).toBe(true);
    });

    it('should handle multiple templates for same user', async () => {
      const template2 = { ...testTemplate, id: 'template2' };
      
      const result1 = await database.saveTemplate(testTemplate);
      const result2 = await database.saveTemplate(template2);
      
      expect(result1).toBe(true);
      expect(result2).toBe(true);
    });
  });

  describe('getTemplate', () => {
    beforeEach(async () => {
      await database.saveTemplate(testTemplate);
    });

    it('should retrieve existing template', async () => {
      const retrieved = await database.getTemplate('template1');
      
      expect(retrieved).toBeDefined();
      expect(retrieved!.id).toBe('template1');
      expect(retrieved!.userId).toBe('user123');
    });

    it('should return null for non-existent template', async () => {
      const retrieved = await database.getTemplate('nonexistent');
      
      expect(retrieved).toBeNull();
    });
  });

  describe('getTemplatesByUser', () => {
    beforeEach(async () => {
      await database.saveTemplate(testTemplate);
      await database.saveTemplate({ ...testTemplate, id: 'template2' });
      await database.saveTemplate({ ...testTemplate, id: 'template3', userId: 'user456' });
    });

    it('should return all templates for user', async () => {
      const templates = await database.getTemplatesByUser('user123');
      
      expect(templates).toHaveLength(2);
      expect(templates.every(t => t.userId === 'user123')).toBe(true);
    });

    it('should return empty array for user with no templates', async () => {
      const templates = await database.getTemplatesByUser('nonexistent');
      
      expect(templates).toHaveLength(0);
    });
  });

  describe('deleteTemplate', () => {
    beforeEach(async () => {
      await database.saveTemplate(testTemplate);
    });

    it('should delete existing template', async () => {
      const result = await database.deleteTemplate('template1');
      
      expect(result).toBe(true);
      
      const retrieved = await database.getTemplate('template1');
      expect(retrieved).toBeNull();
    });

    it('should return false for non-existent template', async () => {
      const result = await database.deleteTemplate('nonexistent');
      
      expect(result).toBe(false);
    });

    it('should remove template from user index when deleted', async () => {
      await database.deleteTemplate('template1');
      
      const templates = await database.getTemplatesByUser('user123');
      expect(templates).toHaveLength(0);
    });
  });

  describe('searchTemplates', () => {
    beforeEach(async () => {
      await database.saveTemplate(testTemplate);
      await database.saveTemplate({ 
        ...testTemplate, 
        id: 'template2', 
        template: [6, 7, 8, 9, 10],
        quality: 0.9 
      });
    });

    it('should find similar templates', async () => {
      const searchTemplate = { 
        ...testTemplate, 
        id: 'search',
        template: [1, 2, 3, 4, 5] // Same as template1
      };
      
      const results = await database.searchTemplates(searchTemplate);
      
      expect(results.length).toBeGreaterThan(0);
    });

    it('should return empty array for very different template', async () => {
      const searchTemplate = { 
        ...testTemplate, 
        id: 'search',
        template: [100, 200, 300, 400, 500], // Very different
        quality: 0.1
      };
      
      const results = await database.searchTemplates(searchTemplate);
      
      expect(results).toHaveLength(0);
    });
  });

  describe('getAllTemplates', () => {
    it('should return all templates', async () => {
      await database.saveTemplate(testTemplate);
      await database.saveTemplate({ ...testTemplate, id: 'template2' });
      
      const allTemplates = database.getAllTemplates();
      
      expect(allTemplates).toHaveLength(2);
    });
  });

  describe('getAllUserIds', () => {
    it('should return all user IDs', async () => {
      await database.saveTemplate(testTemplate);
      await database.saveTemplate({ ...testTemplate, id: 'template2', userId: 'user456' });
      
      const userIds = database.getAllUserIds();
      
      expect(userIds).toHaveLength(2);
      expect(userIds).toContain('user123');
      expect(userIds).toContain('user456');
    });
  });

  describe('clear', () => {
    it('should clear all data', async () => {
      await database.saveTemplate(testTemplate);
      
      database.clear();
      
      const allTemplates = database.getAllTemplates();
      const userIds = database.getAllUserIds();
      
      expect(allTemplates).toHaveLength(0);
      expect(userIds).toHaveLength(0);
    });
  });

  describe('getStats', () => {
    it('should return correct statistics', async () => {
      await database.saveTemplate(testTemplate);
      await database.saveTemplate({ ...testTemplate, id: 'template2', userId: 'user456' });
      
      const stats = database.getStats();
      
      expect(stats.totalTemplates).toBe(2);
      expect(stats.totalUsers).toBe(2);
      expect(stats.averageQuality).toBe(0.8);
    });

    it('should return zero stats for empty database', () => {
      const stats = database.getStats();
      
      expect(stats.totalTemplates).toBe(0);
      expect(stats.totalUsers).toBe(0);
      expect(stats.averageQuality).toBe(0);
    });
  });
});
