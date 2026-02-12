/**
 * Knowledge Base Loader
 * 
 * Loads page definitions from YAML files and provides indexed access.
 * Supports searching by keywords, use cases, and categories.
 */

import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'yaml';
import { PageDefinition, CategoryDefinition } from './types';

// =============================================================================
// Knowledge Base Class
// =============================================================================

export class KnowledgeBase {
  private pages: Map<string, PageDefinition> = new Map();
  private categories: Map<string, CategoryDefinition> = new Map();
  
  // Indexes for fast lookup
  private keywordIndex: Map<string, Set<string>> = new Map(); // keyword -> page IDs
  private categoryIndex: Map<string, Set<string>> = new Map(); // category -> page IDs
  private useCaseIndex: Map<string, string[]> = new Map(); // normalized use case -> page IDs
  
  constructor() {}

  /**
   * Load all page definitions from YAML files
   */
  async load(pagesDir: string, categoriesFile: string): Promise<void> {
    // Load categories first
    await this.loadCategories(categoriesFile);
    
    // Load all page files
    await this.loadPages(pagesDir);
    
    // Build indexes
    this.buildIndexes();
    
    console.log(`Knowledge base loaded: ${this.pages.size} pages, ${this.categories.size} categories`);
  }

  /**
   * Load categories from YAML
   */
  private async loadCategories(filePath: string): Promise<void> {
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const data = yaml.parse(content);
      
      for (const category of data.categories) {
        this.categories.set(category.id, category);
      }
    } catch (error) {
      console.error(`Error loading categories from ${filePath}:`, error);
    }
  }

  /**
   * Load all page YAML files from directory
   */
  private async loadPages(dir: string): Promise<void> {
    try {
      const files = fs.readdirSync(dir).filter(f => f.endsWith('.yaml') || f.endsWith('.yml'));
      
      for (const file of files) {
        const filePath = path.join(dir, file);
        const content = fs.readFileSync(filePath, 'utf-8');
        const page = yaml.parse(content) as PageDefinition;
        
        if (page.id) {
          this.pages.set(page.id, page);
        }
      }
    } catch (error) {
      console.error(`Error loading pages from ${dir}:`, error);
    }
  }

  /**
   * Build search indexes for fast lookup
   */
  private buildIndexes(): void {
    for (const [pageId, page] of this.pages) {
      // Index by keywords
      for (const keyword of page.keywords || []) {
        const normalized = this.normalizeText(keyword);
        if (!this.keywordIndex.has(normalized)) {
          this.keywordIndex.set(normalized, new Set());
        }
        this.keywordIndex.get(normalized)!.add(pageId);
      }
      
      // Index by category
      const categoryId = page.category;
      if (!this.categoryIndex.has(categoryId)) {
        this.categoryIndex.set(categoryId, new Set());
      }
      this.categoryIndex.get(categoryId)!.add(pageId);
      
      // Index by use cases
      for (const useCase of page.useCases || []) {
        const normalized = this.normalizeText(useCase);
        if (!this.useCaseIndex.has(normalized)) {
          this.useCaseIndex.set(normalized, []);
        }
        this.useCaseIndex.get(normalized)!.push(pageId);
      }
    }
  }

  /**
   * Normalize text for matching
   */
  private normalizeText(text: string): string {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .trim();
  }

  // ===========================================================================
  // Lookup Methods
  // ===========================================================================

  /**
   * Get a page by ID
   */
  getPage(id: string): PageDefinition | undefined {
    return this.pages.get(id);
  }

  /**
   * Get all pages
   */
  getAllPages(): PageDefinition[] {
    return Array.from(this.pages.values());
  }

  /**
   * Get pages by category
   */
  getPagesByCategory(categoryId: string): PageDefinition[] {
    const pageIds = this.categoryIndex.get(categoryId);
    if (!pageIds) return [];
    return Array.from(pageIds).map(id => this.pages.get(id)!).filter(Boolean);
  }

  /**
   * Get a category by ID
   */
  getCategory(id: string): CategoryDefinition | undefined {
    return this.categories.get(id);
  }

  /**
   * Get all categories
   */
  getAllCategories(): CategoryDefinition[] {
    return Array.from(this.categories.values());
  }

  // ===========================================================================
  // Search Methods
  // ===========================================================================

  /**
   * Search pages by keyword
   */
  searchByKeyword(keyword: string): PageDefinition[] {
    const normalized = this.normalizeText(keyword);
    const results = new Set<string>();
    
    // Exact match
    const exactMatch = this.keywordIndex.get(normalized);
    if (exactMatch) {
      exactMatch.forEach(id => results.add(id));
    }
    
    // Partial match
    for (const [indexedKeyword, pageIds] of this.keywordIndex) {
      if (indexedKeyword.includes(normalized) || normalized.includes(indexedKeyword)) {
        pageIds.forEach(id => results.add(id));
      }
    }
    
    return Array.from(results).map(id => this.pages.get(id)!).filter(Boolean);
  }

  /**
   * Search pages by use case / question
   */
  searchByUseCase(query: string): Array<{ page: PageDefinition; score: number }> {
    const normalizedQuery = this.normalizeText(query);
    const queryWords = normalizedQuery.split(/\s+/).filter(w => w.length > 2);
    const scores = new Map<string, number>();
    
    // Score each page based on use case match
    for (const [pageId, page] of this.pages) {
      let score = 0;
      
      // Check use cases
      for (const useCase of page.useCases || []) {
        const normalizedUseCase = this.normalizeText(useCase);
        const useCaseWords = normalizedUseCase.split(/\s+/);
        
        // Count matching words
        for (const word of queryWords) {
          if (useCaseWords.some(uw => uw.includes(word) || word.includes(uw))) {
            score += 1;
          }
        }
        
        // Bonus for phrase match
        if (normalizedUseCase.includes(normalizedQuery)) {
          score += 5;
        }
      }
      
      // Check value propositions
      for (const value of page.valueProposition || []) {
        const normalizedValue = this.normalizeText(value);
        for (const word of queryWords) {
          if (normalizedValue.includes(word)) {
            score += 0.5;
          }
        }
      }
      
      // Check keywords
      for (const keyword of page.keywords || []) {
        const normalizedKeyword = this.normalizeText(keyword);
        for (const word of queryWords) {
          if (normalizedKeyword.includes(word) || word.includes(normalizedKeyword)) {
            score += 0.5;
          }
        }
      }
      
      if (score > 0) {
        scores.set(pageId, score);
      }
    }
    
    // Sort by score and return
    return Array.from(scores.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([id, score]) => ({ page: this.pages.get(id)!, score }))
      .filter(r => r.page);
  }

  /**
   * Find page by URL path
   */
  findPageByPath(path: string): PageDefinition | undefined {
    for (const page of this.pages.values()) {
      // Convert path pattern to regex
      const pattern = page.path
        .replace(/\{[^}]+\}/g, '[^/]+')
        .replace(/\//g, '\\/');
      
      const regex = new RegExp(`^${pattern}$`);
      if (regex.test(path)) {
        return page;
      }
    }
    return undefined;
  }

  /**
   * Get related pages with reasons
   */
  getRelatedPages(pageId: string): Array<{ page: PageDefinition; reason: string }> {
    const page = this.pages.get(pageId);
    if (!page || !page.relatedPages) return [];
    
    return page.relatedPages
      .map(rel => {
        const relatedPage = this.pages.get(rel.id);
        if (!relatedPage) return null;
        return { page: relatedPage, reason: rel.reason };
      })
      .filter(Boolean) as Array<{ page: PageDefinition; reason: string }>;
  }

  /**
   * Get pages accessible with given claims
   */
  getAccessiblePages(claims: string[]): PageDefinition[] {
    return Array.from(this.pages.values()).filter(page => {
      return page.requiredClaims.every(claim => claims.includes(claim));
    });
  }

  // ===========================================================================
  // Glossary & FAQ Methods
  // ===========================================================================

  /**
   * Search for a term definition across all pages
   */
  findTermDefinition(term: string): { term: string; definition: string; pageId: string } | undefined {
    const normalizedTerm = this.normalizeText(term);
    
    for (const [pageId, page] of this.pages) {
      for (const entry of page.glossary || []) {
        if (this.normalizeText(entry.term) === normalizedTerm) {
          return { ...entry, pageId };
        }
      }
    }
    return undefined;
  }

  /**
   * Get all glossary terms
   */
  getAllGlossaryTerms(): Array<{ term: string; definition: string; pageId: string }> {
    const terms: Array<{ term: string; definition: string; pageId: string }> = [];
    
    for (const [pageId, page] of this.pages) {
      for (const entry of page.glossary || []) {
        terms.push({ ...entry, pageId });
      }
    }
    
    return terms;
  }

  /**
   * Search FAQs across all pages
   */
  searchFAQs(query: string): Array<{ question: string; answer: string; pageId: string }> {
    const normalizedQuery = this.normalizeText(query);
    const results: Array<{ question: string; answer: string; pageId: string; score: number }> = [];
    
    for (const [pageId, page] of this.pages) {
      for (const faq of page.faqs || []) {
        const normalizedQuestion = this.normalizeText(faq.question);
        
        // Simple scoring based on word overlap
        const queryWords = normalizedQuery.split(/\s+/);
        const questionWords = normalizedQuestion.split(/\s+/);
        const overlap = queryWords.filter(w => questionWords.includes(w)).length;
        
        if (overlap > 0) {
          results.push({ ...faq, pageId, score: overlap });
        }
      }
    }
    
    return results
      .sort((a, b) => b.score - a.score)
      .map(({ question, answer, pageId }) => ({ question, answer, pageId }));
  }
}

// =============================================================================
// Singleton Instance
// =============================================================================

let instance: KnowledgeBase | null = null;

export async function getKnowledgeBase(): Promise<KnowledgeBase> {
  if (!instance) {
    instance = new KnowledgeBase();
    const pagesDir = path.join(__dirname, 'pages');
    const categoriesFile = path.join(__dirname, 'categories.yaml');
    await instance.load(pagesDir, categoriesFile);
  }
  return instance;
}

export function resetKnowledgeBase(): void {
  instance = null;
}
