import { DatabaseAdapter, FingerprintTemplate } from '../types';

/**
 * In-memory database adapter for testing and development
 * In production, you would implement this interface with a real database
 */
export class MemoryDatabase implements DatabaseAdapter {
  private templates: Map<string, FingerprintTemplate> = new Map();
  private userTemplates: Map<string, Set<string>> = new Map();

  async saveTemplate(template: FingerprintTemplate): Promise<boolean> {
    try {
      this.templates.set(template.id, { ...template });
      
      // Update user templates index
      if (!this.userTemplates.has(template.userId)) {
        this.userTemplates.set(template.userId, new Set());
      }
      this.userTemplates.get(template.userId)!.add(template.id);
      
      return true;
    } catch (error) {
      console.error('Error saving template:', error);
      return false;
    }
  }

  async getTemplate(templateId: string): Promise<FingerprintTemplate | null> {
    const template = this.templates.get(templateId);
    return template ? { ...template } : null;
  }

  async getTemplatesByUser(userId: string): Promise<FingerprintTemplate[]> {
    const templateIds = this.userTemplates.get(userId);
    if (!templateIds) {
      return [];
    }
    
    const templates: FingerprintTemplate[] = [];
    for (const templateId of templateIds) {
      const template = this.templates.get(templateId);
      if (template) {
        templates.push({ ...template });
      }
    }
    
    return templates;
  }

  async deleteTemplate(templateId: string): Promise<boolean> {
    try {
      const template = this.templates.get(templateId);
      if (!template) {
        return false;
      }
      
      // Remove from templates map
      this.templates.delete(templateId);
      
      // Remove from user templates index
      const userTemplates = this.userTemplates.get(template.userId);
      if (userTemplates) {
        userTemplates.delete(templateId);
        if (userTemplates.size === 0) {
          this.userTemplates.delete(template.userId);
        }
      }
      
      return true;
    } catch (error) {
      console.error('Error deleting template:', error);
      return false;
    }
  }

  async searchTemplates(query: FingerprintTemplate): Promise<FingerprintTemplate[]> {
    // Simple search implementation - in practice, you'd use more sophisticated matching
    const results: FingerprintTemplate[] = [];
    
    for (const template of this.templates.values()) {
      // Basic similarity check based on template length and quality
      const lengthSimilarity = 1 - Math.abs(template.template.length - query.template.length) / 
        Math.max(template.template.length, query.template.length);
      const qualitySimilarity = 1 - Math.abs(template.quality - query.quality);
      
      const similarity = (lengthSimilarity + qualitySimilarity) / 2;
      
      if (similarity > 0.8) { // Higher threshold for similarity
        results.push({ ...template });
      }
    }
    
    return results;
  }

  /**
   * Get all templates (for debugging/admin purposes)
   */
  getAllTemplates(): FingerprintTemplate[] {
    return Array.from(this.templates.values()).map(t => ({ ...t }));
  }

  /**
   * Get all user IDs
   */
  getAllUserIds(): string[] {
    return Array.from(this.userTemplates.keys());
  }

  /**
   * Clear all data
   */
  clear(): void {
    this.templates.clear();
    this.userTemplates.clear();
  }

  /**
   * Get database statistics
   */
  getStats(): {
    totalTemplates: number;
    totalUsers: number;
    averageQuality: number;
  } {
    const templates = Array.from(this.templates.values());
    const totalTemplates = templates.length;
    const totalUsers = this.userTemplates.size;
    const averageQuality = totalTemplates > 0 
      ? templates.reduce((sum, t) => sum + t.quality, 0) / totalTemplates 
      : 0;
    
    return {
      totalTemplates,
      totalUsers,
      averageQuality
    };
  }
}
