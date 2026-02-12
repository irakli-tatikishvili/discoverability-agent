/**
 * Suggestion Engine
 * 
 * Generates intelligent suggestions based on user context,
 * session history, and knowledge base relationships.
 */

import { v4 as uuidv4 } from 'uuid';
import {
  Suggestion,
  SuggestionContext,
  SuggestionRequest,
  SuggestionResponse,
  ScoringFactors,
} from './types';
import { KnowledgeBase } from '../knowledge/loader';
import { PageDefinition } from '../knowledge/types';

// =============================================================================
// Suggestion Engine Class
// =============================================================================

export class SuggestionEngine {
  private knowledgeBase: KnowledgeBase;

  constructor(knowledgeBase: KnowledgeBase) {
    this.knowledgeBase = knowledgeBase;
  }

  /**
   * Generate suggestions based on context
   */
  generateSuggestions(request: SuggestionRequest): SuggestionResponse {
    const { context, limit = 5, types, excludePages = [] } = request;
    
    const allSuggestions: Suggestion[] = [];

    // Get current page
    const currentPage = this.knowledgeBase.getPage(context.currentPageId);

    // 1. Add related page suggestions
    if (!types || types.includes('page')) {
      const pageSuggestions = this.getPageSuggestions(context, currentPage, excludePages);
      allSuggestions.push(...pageSuggestions);
    }

    // 2. Add action suggestions based on current page
    if (!types || types.includes('action')) {
      const actionSuggestions = this.getActionSuggestions(context, currentPage);
      allSuggestions.push(...actionSuggestions);
    }

    // 3. Add tip suggestions
    if (!types || types.includes('tip')) {
      const tipSuggestions = this.getTipSuggestions(context, currentPage);
      allSuggestions.push(...tipSuggestions);
    }

    // Sort by relevance score
    allSuggestions.sort((a, b) => b.relevanceScore - a.relevanceScore);

    // Apply limit
    const finalSuggestions = allSuggestions.slice(0, limit);

    // Generate proactive message
    const proactiveMessage = this.generateProactiveMessage(context, currentPage);

    // Generate follow-up questions
    const followUpQuestions = this.generateFollowUpQuestions(context, currentPage);

    return {
      suggestions: finalSuggestions,
      proactiveMessage,
      followUpQuestions,
    };
  }

  /**
   * Get page suggestions
   */
  private getPageSuggestions(
    context: SuggestionContext,
    currentPage: PageDefinition | undefined,
    excludePages: string[]
  ): Suggestion[] {
    const suggestions: Suggestion[] = [];
    const scoredPages = new Map<string, { page: PageDefinition; score: number; reason: string }>();

    // Get related pages from current page
    if (currentPage?.relatedPages) {
      for (const related of currentPage.relatedPages) {
        const relatedPage = this.knowledgeBase.getPage(related.id);
        if (!relatedPage) continue;

        const score = this.calculatePageScore(relatedPage, context, {
          relationshipScore: 0.8,
          visitedPenalty: 0.5,
          suggestedPenalty: 0.3,
          goalBonus: 0.2,
          intentBonus: 0.3,
          categoryBonus: 0.1,
        });

        scoredPages.set(relatedPage.id, {
          page: relatedPage,
          score,
          reason: related.reason,
        });
      }
    }

    // Add pages matching user goals
    for (const goal of context.goals) {
      const matchingPages = this.knowledgeBase.searchByUseCase(goal);
      for (const { page, score: matchScore } of matchingPages.slice(0, 3)) {
        if (!scoredPages.has(page.id)) {
          const score = this.calculatePageScore(page, context, {
            relationshipScore: matchScore * 0.5,
            visitedPenalty: 0.5,
            suggestedPenalty: 0.3,
            goalBonus: 0.4,
            intentBonus: 0.2,
            categoryBonus: 0.1,
          });

          scoredPages.set(page.id, {
            page,
            score,
            reason: `Helps with: ${goal}`,
          });
        }
      }
    }

    // Add pages matching query intent
    if (context.queryIntent) {
      const intentPages = this.knowledgeBase.searchByKeyword(context.queryIntent);
      for (const page of intentPages.slice(0, 3)) {
        if (!scoredPages.has(page.id)) {
          const score = this.calculatePageScore(page, context, {
            relationshipScore: 0.6,
            visitedPenalty: 0.5,
            suggestedPenalty: 0.3,
            goalBonus: 0.1,
            intentBonus: 0.4,
            categoryBonus: 0.1,
          });

          scoredPages.set(page.id, {
            page,
            score,
            reason: page.valueProposition[0] || page.description,
          });
        }
      }
    }

    // Convert to suggestions
    for (const [pageId, { page, score, reason }] of scoredPages) {
      // Skip excluded pages
      if (excludePages.includes(pageId)) continue;
      
      // Skip pages user doesn't have access to
      if (!this.hasAccess(page, context.claims)) continue;

      suggestions.push({
        type: 'page',
        id: uuidv4(),
        title: page.name,
        description: reason,
        link: page.path,
        pageId: page.id,
        relevanceScore: score,
        reason,
        category: page.category,
        requiredClaims: page.requiredClaims,
        icon: this.getIconForCategory(page.category),
      });
    }

    return suggestions;
  }

  /**
   * Get action suggestions for current page
   */
  private getActionSuggestions(
    context: SuggestionContext,
    currentPage: PageDefinition | undefined
  ): Suggestion[] {
    const suggestions: Suggestion[] = [];

    if (!currentPage) return suggestions;

    // Suggest relevant actions based on page type
    const actions = currentPage.actions || [];
    
    // Prioritize certain actions
    const priorityActions = [
      { pattern: 'compare', priority: 0.9, reason: 'Compare with competitors for deeper insights' },
      { pattern: 'filter', priority: 0.7, reason: 'Filter to focus your analysis' },
      { pattern: 'export', priority: 0.6, reason: 'Export data for reporting' },
      { pattern: 'expand', priority: 0.5, reason: 'Expand for more details' },
    ];

    for (const action of actions) {
      for (const { pattern, priority, reason } of priorityActions) {
        if (action.toLowerCase().includes(pattern)) {
          suggestions.push({
            type: 'action',
            id: uuidv4(),
            title: action,
            description: reason,
            action,
            relevanceScore: priority,
            reason,
            icon: this.getIconForAction(pattern),
          });
          break;
        }
      }
    }

    // Limit to top 3 action suggestions
    return suggestions.slice(0, 3);
  }

  /**
   * Get tip suggestions
   */
  private getTipSuggestions(
    context: SuggestionContext,
    currentPage: PageDefinition | undefined
  ): Suggestion[] {
    const suggestions: Suggestion[] = [];

    if (!currentPage?.tips) return suggestions;

    // Select most relevant tips
    const tips = currentPage.tips.slice(0, 2);
    
    for (const tip of tips) {
      suggestions.push({
        type: 'tip',
        id: uuidv4(),
        title: 'Tip',
        description: tip,
        relevanceScore: 0.5,
        reason: 'Helpful tip for this page',
        icon: 'lightbulb',
      });
    }

    return suggestions;
  }

  /**
   * Calculate page suggestion score
   */
  private calculatePageScore(
    page: PageDefinition,
    context: SuggestionContext,
    factors: ScoringFactors
  ): number {
    let score = factors.relationshipScore;

    // Penalize visited pages
    if (context.visitedPages.includes(page.id)) {
      score -= factors.visitedPenalty;
    }

    // Penalize already suggested pages
    if (context.suggestedNotVisited.includes(page.id)) {
      score -= factors.suggestedPenalty;
    }

    // Bonus for matching goals
    for (const goal of context.goals) {
      const goalLower = goal.toLowerCase();
      for (const useCase of page.useCases || []) {
        if (useCase.toLowerCase().includes(goalLower)) {
          score += factors.goalBonus;
          break;
        }
      }
    }

    // Bonus for matching query intent
    if (context.queryIntent) {
      const intentLower = context.queryIntent.toLowerCase();
      for (const keyword of page.keywords || []) {
        if (keyword.toLowerCase().includes(intentLower)) {
          score += factors.intentBonus;
          break;
        }
      }
    }

    return Math.max(0, Math.min(1, score));
  }

  /**
   * Check if user has access to page
   */
  private hasAccess(page: PageDefinition, claims: string[]): boolean {
    return page.requiredClaims.every(claim => claims.includes(claim));
  }

  /**
   * Generate proactive message for current page
   */
  private generateProactiveMessage(
    context: SuggestionContext,
    currentPage: PageDefinition | undefined
  ): string | undefined {
    if (!currentPage) return undefined;

    // If first visit to this page, give an intro
    if (!context.visitedPages.includes(currentPage.id)) {
      return `Welcome to **${currentPage.name}**! ${currentPage.valueProposition[0]}`;
    }

    return undefined;
  }

  /**
   * Generate follow-up questions
   */
  private generateFollowUpQuestions(
    context: SuggestionContext,
    currentPage: PageDefinition | undefined
  ): string[] {
    const questions: string[] = [];

    if (!currentPage) {
      return [
        "What would you like to analyze today?",
        "Need help finding something specific?",
      ];
    }

    // Based on page type, suggest relevant questions
    const useCases = currentPage.useCases || [];
    const sampleUseCases = useCases.slice(0, 2).map(uc => {
      // Convert use case to a question format
      if (uc.startsWith('How') || uc.startsWith('What') || uc.startsWith('Where')) {
        return uc;
      }
      return `Want to know ${uc.toLowerCase()}?`;
    });

    questions.push(...sampleUseCases);

    // Add generic follow-ups
    if (!context.visitedPages.includes('competitors-overview')) {
      questions.push("Would you like to compare with competitors?");
    }

    return questions.slice(0, 3);
  }

  /**
   * Get icon for category
   */
  private getIconForCategory(category: string): string {
    const icons: Record<string, string> = {
      'traffic-analysis': 'trending-up',
      'referral-analysis': 'link',
      'keyword-research': 'search',
      'audience-analysis': 'users',
      'competitive-analysis': 'target',
    };
    return icons[category] || 'file';
  }

  /**
   * Get icon for action type
   */
  private getIconForAction(action: string): string {
    const icons: Record<string, string> = {
      'compare': 'git-compare',
      'filter': 'filter',
      'export': 'download',
      'expand': 'chevron-down',
    };
    return icons[action] || 'play';
  }

  /**
   * Get suggestions for a specific goal
   */
  getGoalBasedSuggestions(goal: string, claims: string[]): Suggestion[] {
    const matchingPages = this.knowledgeBase.searchByUseCase(goal);
    
    return matchingPages
      .filter(({ page }) => this.hasAccess(page, claims))
      .slice(0, 5)
      .map(({ page, score }) => ({
        type: 'page' as const,
        id: uuidv4(),
        title: page.name,
        description: page.valueProposition[0] || page.description,
        link: page.path,
        pageId: page.id,
        relevanceScore: score,
        reason: `Helps with: ${goal}`,
        category: page.category,
        requiredClaims: page.requiredClaims,
      }));
  }
}
