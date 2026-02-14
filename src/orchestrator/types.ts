/**
 * Orchestrator Types
 * 
 * Defines the main interaction types for the agent.
 */

import { Suggestion } from '../suggestions/types';

// =============================================================================
// Interaction Types
// =============================================================================

export interface UserInput {
  /** User's message */
  message: string;
  
  /** Session ID */
  sessionId: string;
  
  /** Current page context from frontend */
  context: FrontendContext;
}

export interface FrontendContext {
  /** Current page path */
  path: string;
  
  /** Page ID (if known) */
  pageId?: string;
  
  /** Domain being analyzed */
  domain?: string;
  
  /** Comparison domains */
  comparisonDomains?: string[];
  
  /** Active filters */
  filters?: Record<string, unknown>;
  
  /** User's feature claims */
  claims: string[];
}

// =============================================================================
// Agent Response
// =============================================================================

export interface AgentResponse {
  /** Response message */
  message: string;
  
  /** Suggested pages with links */
  suggestions: Suggestion[];
  
  /** Quick action buttons */
  quickActions?: QuickAction[];
  
  /** Follow-up questions */
  followUpQuestions?: string[];
  
  /** Was this a proactive message? */
  isProactive: boolean;
  
  /** Message ID for tracking */
  messageId: string;
  
  /** Response metadata */
  metadata: ResponseMetadata;
}

export interface QuickAction {
  /** Button label */
  label: string;
  
  /** Action type */
  type: 'navigate' | 'filter' | 'action' | 'query';
  
  /** Target (page ID, filter value, or query) */
  target: string;
  
  /** Icon */
  icon?: string;
  
  /** Category: learn (explanations, tips) or navigate (go to pages) */
  category?: 'learn' | 'navigate';
}

export interface ResponseMetadata {
  /** How response was generated */
  source: 'rule' | 'llm' | 'suggestion' | 'fallback';
  
  /** Confidence level */
  confidence: number;
  
  /** Processing time in ms */
  processingTimeMs: number;
  
  /** Matched rule ID (if rule-based) */
  ruleId?: string;
  
  /** Current page ID (for page-specific responses) */
  pageId?: string;
}

// =============================================================================
// Session Events
// =============================================================================

export interface SessionStartRequest {
  /** User ID (optional) */
  userId?: string;
  
  /** Initial context */
  context: FrontendContext;
  
  /** User metadata */
  metadata?: Record<string, unknown>;
}

export interface SessionStartResponse {
  /** New session ID */
  sessionId: string;
  
  /** Greeting message */
  greeting: AgentResponse;
}

export interface PageChangeEvent {
  /** Session ID */
  sessionId: string;
  
  /** New context */
  context: FrontendContext;
  
  /** How user navigated (click, suggestion, direct, chat_open) */
  source: 'navigation' | 'suggestion' | 'direct' | 'back' | 'chat_open';
}
