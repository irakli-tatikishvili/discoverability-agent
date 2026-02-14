/**
 * LLM Connector Types
 * 
 * Defines types for LLM-based query interpretation and response generation.
 */

// =============================================================================
// LLM Request/Response
// =============================================================================

export interface LLMRequest {
  /** User's query */
  query: string;
  
  /** Context about current page */
  pageContext: PageContext;
  
  /** Session summary */
  sessionSummary: SessionContext;
  
  /** Available pages from knowledge base */
  availablePages: PageSummary[];
  
  /** System instructions */
  systemPrompt?: string;
  
  /** Rule-based guidance for the LLM */
  ruleGuidance?: RuleGuidanceContext;
}

export interface RuleGuidanceContext {
  /** The matched rule ID */
  ruleId: string;
  
  /** User's likely goal/intent */
  userGoal: string;
  
  /** What we want to achieve */
  agentGoal: string;
  
  /** Key points to communicate */
  keyPoints: string[];
  
  /** Suggested pages from rule */
  suggestedPages: string[];
  
  /** Tone to use */
  tone: string;
  
  /** Fallback message if LLM fails */
  fallbackMessage: string;
}

export interface PageContext {
  /** Current page ID */
  pageId: string;
  
  /** Current page name */
  pageName: string;
  
  /** What this page does */
  description: string;
  
  /** Available actions */
  actions: string[];
  
  /** Current filters */
  filters: Record<string, unknown>;
  
  /** Glossary terms for this page */
  glossaryTerms: Array<{ term: string; definition: string }>;
}

export interface SessionContext {
  /** Pages visited */
  visitedPages: string[];
  
  /** Conversation turns */
  conversationTurns: number;
  
  /** Active goals */
  activeGoals: string[];
  
  /** Recent topics */
  recentTopics: string[];
}

export interface PageSummary {
  /** Page ID */
  id: string;
  
  /** Page name */
  name: string;
  
  /** Brief description */
  description: string;
  
  /** Main use cases */
  useCases: string[];
  
  /** Path */
  path: string;
}

// =============================================================================
// LLM Response
// =============================================================================

export interface LLMResponse {
  /** Interpreted intent */
  intent: InterpretedIntent;
  
  /** Generated response text */
  responseText: string;
  
  /** Suggested pages */
  suggestedPages?: string[];
  
  /** Suggested actions */
  suggestedActions?: string[];
  
  /** Follow-up questions */
  followUpQuestions?: string[];
  
  /** Confidence level */
  confidence: number;
  
  /** Was this a fallback response? */
  isFallback: boolean;
}

export interface InterpretedIntent {
  /** Primary intent category */
  category: IntentCategory;
  
  /** Specific intent */
  intent: string;
  
  /** Extracted entities */
  entities: Record<string, string>;
  
  /** Confidence */
  confidence: number;
}

export type IntentCategory =
  | 'navigation'
  | 'explanation'
  | 'comparison'
  | 'action'
  | 'troubleshooting'
  | 'recommendation'
  | 'greeting'
  | 'unknown';

// =============================================================================
// Prompt Templates
// =============================================================================

export interface PromptTemplate {
  /** Template name */
  name: string;
  
  /** System prompt */
  systemPrompt: string;
  
  /** User prompt template */
  userPromptTemplate: string;
  
  /** Variables required */
  requiredVariables: string[];
}
