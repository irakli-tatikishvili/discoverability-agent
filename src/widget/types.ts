/**
 * Widget Types
 * 
 * Types for the embedded chat widget.
 */

import { AgentResponse } from '../orchestrator/types';
import { Suggestion } from '../suggestions/types';

// =============================================================================
// Widget State
// =============================================================================

export interface WidgetState {
  /** Is the widget open? */
  isOpen: boolean;
  
  /** Is loading a response? */
  isLoading: boolean;
  
  /** Current session ID */
  sessionId: string | null;
  
  /** Chat messages */
  messages: ChatMessage[];
  
  /** Current input value */
  inputValue: string;
  
  /** Has unread messages? */
  hasUnread: boolean;
}

export interface ChatMessage {
  /** Message ID */
  id: string;
  
  /** Who sent the message */
  role: 'user' | 'assistant';
  
  /** Message content (markdown) */
  content: string;
  
  /** Timestamp */
  timestamp: Date;
  
  /** Suggestions (for assistant messages) */
  suggestions?: Suggestion[];
  
  /** Quick actions (for assistant messages) */
  quickActions?: QuickAction[];
  
  /** Follow-up questions */
  followUpQuestions?: string[];
  
  /** Is this a proactive message? */
  isProactive?: boolean;
}

export interface QuickAction {
  label: string;
  type: 'navigate' | 'filter' | 'action' | 'query';
  target: string;
  icon?: string;
}

// =============================================================================
// Widget Configuration
// =============================================================================

export interface WidgetConfig {
  /** API base URL */
  apiUrl: string;
  
  /** Position on screen */
  position: 'bottom-right' | 'bottom-left';
  
  /** Theme */
  theme: 'light' | 'dark' | 'auto';
  
  /** Initial greeting delay (ms) */
  greetingDelay: number;
  
  /** Enable proactive messages? */
  enableProactive: boolean;
  
  /** Z-index for widget */
  zIndex: number;
}

// =============================================================================
// Widget Events
// =============================================================================

export type WidgetEventType =
  | 'open'
  | 'close'
  | 'message_sent'
  | 'message_received'
  | 'suggestion_clicked'
  | 'action_clicked';

export interface WidgetEvent {
  type: WidgetEventType;
  payload: Record<string, unknown>;
  timestamp: Date;
}

// =============================================================================
// Context Bridge
// =============================================================================

export interface PageContext {
  /** Current URL path */
  path: string;
  
  /** Page ID if detectable */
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

export interface ContextBridge {
  /** Get current page context */
  getContext(): PageContext;
  
  /** Listen for context changes */
  onContextChange(callback: (context: PageContext) => void): () => void;
  
  /** Navigate to a page */
  navigateTo(path: string): void;
  
  /** Apply a filter */
  applyFilter(filter: string, value: unknown): void;
}
