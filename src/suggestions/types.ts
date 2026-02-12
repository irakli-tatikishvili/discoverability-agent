/**
 * Suggestion Engine Types
 * 
 * Defines the structure for intelligent page and action suggestions.
 */

// =============================================================================
// Suggestion Types
// =============================================================================

export type SuggestionType = 'page' | 'action' | 'tip' | 'follow_up';

export interface Suggestion {
  /** Suggestion type */
  type: SuggestionType;
  
  /** Unique identifier */
  id: string;
  
  /** Display title */
  title: string;
  
  /** Description/reason */
  description: string;
  
  /** Link (for page suggestions) */
  link?: string;
  
  /** Page ID (for page suggestions) */
  pageId?: string;
  
  /** Action to perform (for action suggestions) */
  action?: string;
  
  /** Relevance score (0-1) */
  relevanceScore: number;
  
  /** Why this is being suggested */
  reason: string;
  
  /** Category for grouping */
  category?: string;
  
  /** Required claims to show this suggestion */
  requiredClaims?: string[];
  
  /** Icon identifier */
  icon?: string;
}

// =============================================================================
// Suggestion Context
// =============================================================================

export interface SuggestionContext {
  /** Current page ID */
  currentPageId: string;
  
  /** Pages already visited */
  visitedPages: string[];
  
  /** Pages already suggested but not visited */
  suggestedNotVisited: string[];
  
  /** User's inferred goals */
  goals: string[];
  
  /** User's access claims */
  claims: string[];
  
  /** Recent conversation topics */
  recentTopics: string[];
  
  /** Current filters applied */
  filters: Record<string, unknown> | object;
  
  /** Intent from current query (if any) */
  queryIntent?: string;
}

// =============================================================================
// Suggestion Request/Response
// =============================================================================

export interface SuggestionRequest {
  /** Context for generating suggestions */
  context: SuggestionContext;
  
  /** Maximum number of suggestions */
  limit?: number;
  
  /** Filter by suggestion type */
  types?: SuggestionType[];
  
  /** Exclude specific pages */
  excludePages?: string[];
  
  /** Prioritize specific categories */
  prioritizeCategories?: string[];
}

export interface SuggestionResponse {
  /** List of suggestions */
  suggestions: Suggestion[];
  
  /** Proactive message (if any) */
  proactiveMessage?: string;
  
  /** Follow-up questions */
  followUpQuestions?: string[];
}

// =============================================================================
// Scoring Factors
// =============================================================================

export interface ScoringFactors {
  /** Base relevance from page relationships */
  relationshipScore: number;
  
  /** Penalty for already visited pages */
  visitedPenalty: number;
  
  /** Penalty for already suggested pages */
  suggestedPenalty: number;
  
  /** Bonus for matching user goals */
  goalBonus: number;
  
  /** Bonus for matching query intent */
  intentBonus: number;
  
  /** Bonus for being in prioritized category */
  categoryBonus: number;
}
