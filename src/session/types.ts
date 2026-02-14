/**
 * Session Memory Types
 * 
 * Tracks user's conversation history, visited pages, and inferred goals.
 * Used to avoid repetitive suggestions and provide contextual responses.
 */

// =============================================================================
// Session Memory
// =============================================================================

export interface SessionMemory {
  /** Unique session identifier */
  sessionId: string;
  
  /** User identifier (if authenticated) */
  userId?: string;
  
  /** Session start time */
  startedAt: Date;
  
  /** Last activity timestamp */
  lastActivityAt: Date;
  
  /** Pages visited during this session */
  visitedPages: PageVisit[];
  
  /** Conversation history */
  conversationHistory: Message[];
  
  /** Pages suggested but not yet visited */
  suggestedButNotVisited: string[];
  
  /** Goals inferred from conversation */
  inferredGoals: InferredGoal[];
  
  /** Actions taken during session */
  actionsTaken: SessionAction[];
  
  /** Session metadata */
  metadata: SessionMetadata;
}

// =============================================================================
// Page Visits
// =============================================================================

export interface PageVisit {
  /** Page ID */
  pageId: string;
  
  /** Page path */
  path: string;
  
  /** Arrival timestamp */
  arrivedAt: Date;
  
  /** Departure timestamp (null if still on page) */
  leftAt?: Date;
  
  /** Duration in seconds */
  duration?: number;
  
  /** How user arrived (click suggestion, navigation, direct, chat_open) */
  source: 'suggestion' | 'navigation' | 'direct' | 'back' | 'chat_open';
  
  /** Filters applied on this page */
  filtersUsed?: Record<string, unknown>;
  
  /** Actions taken on this page */
  actionsPerformed?: string[];
}

// =============================================================================
// Conversation
// =============================================================================

export type MessageRole = 'user' | 'assistant' | 'system';

export interface Message {
  /** Message identifier */
  id: string;
  
  /** Who sent the message */
  role: MessageRole;
  
  /** Message content */
  content: string;
  
  /** Timestamp */
  timestamp: Date;
  
  /** User context at time of message */
  context?: {
    pageId: string;
    filters: Record<string, unknown>;
  };
  
  /** Suggestions included in this message (for assistant messages) */
  suggestions?: SuggestionReference[];
  
  /** Was this a proactive message? */
  isProactive?: boolean;
}

export interface SuggestionReference {
  /** Suggestion type */
  type: 'page' | 'action' | 'tip' | 'follow_up';
  
  /** Page/action ID */
  targetId: string;
  
  /** Was this suggestion clicked? */
  wasClicked?: boolean;
  
  /** Click timestamp */
  clickedAt?: Date;
}

// =============================================================================
// Inferred Goals
// =============================================================================

export interface InferredGoal {
  /** Goal identifier */
  id: string;
  
  /** Goal description */
  description: string;
  
  /** Confidence level (0-1) */
  confidence: number;
  
  /** When this goal was inferred */
  inferredAt: Date;
  
  /** Evidence for this goal */
  evidence: string[];
  
  /** Is this goal completed? */
  isCompleted: boolean;
  
  /** Pages that help achieve this goal */
  relatedPages: string[];
}

// =============================================================================
// Session Actions
// =============================================================================

export interface SessionAction {
  /** Action type */
  type: 'export' | 'compare' | 'filter' | 'expand' | 'click_link' | 'search';
  
  /** Action details */
  details: Record<string, unknown>;
  
  /** Page where action was taken */
  pageId: string;
  
  /** Timestamp */
  timestamp: Date;
}

// =============================================================================
// Session Metadata
// =============================================================================

export interface SessionMetadata {
  /** User's subscription tier */
  subscriptionTier?: string;
  
  /** User's role/persona */
  userRole?: 'marketer' | 'analyst' | 'executive' | 'sales' | 'unknown';
  
  /** Primary use case detected */
  primaryUseCase?: string;
  
  /** Browser/device info */
  userAgent?: string;
  
  /** Preferred language */
  language?: string;
}

// =============================================================================
// Session Summary (for LLM context)
// =============================================================================

export interface SessionSummary {
  /** Total pages visited */
  pagesVisitedCount: number;
  
  /** Unique pages visited */
  uniquePagesVisited: string[];
  
  /** Total conversation turns */
  conversationTurns: number;
  
  /** Main topics discussed */
  mainTopics: string[];
  
  /** Current inferred goals */
  currentGoals: string[];
  
  /** Suggestions not yet acted on */
  pendingSuggestions: string[];
  
  /** Session duration in minutes */
  sessionDurationMinutes: number;
}
