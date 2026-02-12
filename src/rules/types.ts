/**
 * Rule Engine Types
 * 
 * Defines the structure for rule-based pattern matching.
 * Rules provide fast, deterministic responses for common queries.
 */

import { UserContext } from '../context/types';

// =============================================================================
// Rule Definition
// =============================================================================

export interface Rule {
  /** Unique rule identifier */
  id: string;
  
  /** Rule name for debugging */
  name: string;
  
  /** Patterns to match (regex or keyword patterns) */
  patterns: string[];
  
  /** Required context for this rule to match */
  requiredContext?: Partial<RuleContext>;
  
  /** Action to take when rule matches */
  action: RuleAction;
  
  /** Response template */
  response: RuleResponse;
  
  /** Priority (higher = checked first) */
  priority: number;
  
  /** Is this rule enabled? */
  enabled: boolean;
  
  /** Tags for categorization */
  tags?: string[];
}

export interface RuleContext {
  /** Required page ID (or array of IDs) */
  pageId?: string | string[];
  
  /** Required page category */
  category?: string;
  
  /** Required page type */
  pageType?: string;
  
  /** User must have these claims */
  requiredClaims?: string[];
  
  /** User must NOT have visited these pages */
  notVisitedPages?: string[];
  
  /** User must have visited these pages */
  visitedPages?: string[];
}

export type RuleAction = 'navigate' | 'explain' | 'suggest' | 'define' | 'tip';

export interface RuleResponse {
  /** Message template (supports {placeholders}) */
  message: string;
  
  /** Page to link to (for navigate/suggest actions) */
  pageLink?: string;
  
  /** Multiple pages to suggest */
  pageLinks?: string[];
  
  /** Quick action buttons */
  quickActions?: QuickAction[];
  
  /** Glossary term to define (for define action) */
  term?: string;
  
  /** Follow-up questions to ask */
  followUpQuestions?: string[];
}

export interface QuickAction {
  /** Action label */
  label: string;
  
  /** Action type */
  type: 'link' | 'filter' | 'action';
  
  /** Target (page ID for link, filter value for filter) */
  target: string;
  
  /** Additional parameters */
  params?: Record<string, unknown>;
}

// =============================================================================
// Rule Match Result
// =============================================================================

export interface RuleMatchResult {
  /** Matched rule */
  rule: Rule;
  
  /** Confidence score (0-1) */
  confidence: number;
  
  /** Extracted entities from query */
  extractedEntities?: Record<string, string>;
  
  /** Processed response with placeholders filled */
  processedResponse: ProcessedRuleResponse;
}

export interface ProcessedRuleResponse {
  /** Final message to display */
  message: string;
  
  /** Pages to suggest with full details */
  suggestedPages?: Array<{
    id: string;
    name: string;
    path: string;
    reason: string;
  }>;
  
  /** Quick actions */
  quickActions?: QuickAction[];
  
  /** Follow-up questions */
  followUpQuestions?: string[];
}

// =============================================================================
// Rule Categories
// =============================================================================

export type RuleCategory =
  | 'navigation'      // "Take me to X", "Where can I find Y"
  | 'explanation'     // "What is X", "How does Y work"
  | 'comparison'      // "How do I compare", "What's the difference"
  | 'action'          // "How do I export", "Can I filter by"
  | 'troubleshooting' // "Why am I seeing", "Something is wrong"
  | 'recommendation'; // "What should I do next", "Where should I go"
