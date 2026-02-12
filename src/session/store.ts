/**
 * Session Memory Store
 * 
 * In-memory session storage with visit history tracking.
 * In production, this could be replaced with Redis or another store.
 */

import { v4 as uuidv4 } from 'uuid';
import {
  SessionMemory,
  PageVisit,
  Message,
  InferredGoal,
  SessionAction,
  SessionMetadata,
  SessionSummary,
  SuggestionReference
} from './types';

// =============================================================================
// Session Store Class
// =============================================================================

export class SessionStore {
  private sessions: Map<string, SessionMemory> = new Map();
  private readonly maxSessions: number = 10000;
  private readonly sessionTTL: number = 24 * 60 * 60 * 1000; // 24 hours

  constructor() {
    // Cleanup expired sessions periodically
    setInterval(() => this.cleanup(), 60 * 60 * 1000); // Every hour
  }

  // ===========================================================================
  // Session Lifecycle
  // ===========================================================================

  /**
   * Create a new session
   */
  createSession(userId?: string, metadata?: Partial<SessionMetadata>): SessionMemory {
    const sessionId = uuidv4();
    const now = new Date();

    const session: SessionMemory = {
      sessionId,
      userId,
      startedAt: now,
      lastActivityAt: now,
      visitedPages: [],
      conversationHistory: [],
      suggestedButNotVisited: [],
      inferredGoals: [],
      actionsTaken: [],
      metadata: {
        ...metadata,
      },
    };

    this.sessions.set(sessionId, session);
    return session;
  }

  /**
   * Get a session by ID
   */
  getSession(sessionId: string): SessionMemory | undefined {
    const session = this.sessions.get(sessionId);
    if (session) {
      // Update last activity
      session.lastActivityAt = new Date();
    }
    return session;
  }

  /**
   * Delete a session
   */
  deleteSession(sessionId: string): boolean {
    return this.sessions.delete(sessionId);
  }

  /**
   * Cleanup expired sessions
   */
  private cleanup(): void {
    const now = Date.now();
    for (const [sessionId, session] of this.sessions) {
      if (now - session.lastActivityAt.getTime() > this.sessionTTL) {
        this.sessions.delete(sessionId);
      }
    }
  }

  // ===========================================================================
  // Page Visit Tracking
  // ===========================================================================

  /**
   * Record a page visit
   */
  recordPageVisit(
    sessionId: string,
    pageId: string,
    path: string,
    source: PageVisit['source'] = 'navigation',
    filtersUsed?: Record<string, unknown>
  ): void {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    const now = new Date();

    // Close previous visit
    const currentVisit = session.visitedPages[session.visitedPages.length - 1];
    if (currentVisit && !currentVisit.leftAt) {
      currentVisit.leftAt = now;
      currentVisit.duration = Math.round(
        (now.getTime() - currentVisit.arrivedAt.getTime()) / 1000
      );
    }

    // Record new visit
    session.visitedPages.push({
      pageId,
      path,
      arrivedAt: now,
      source,
      filtersUsed,
      actionsPerformed: [],
    });

    // Remove from suggested but not visited if applicable
    const suggestedIndex = session.suggestedButNotVisited.indexOf(pageId);
    if (suggestedIndex !== -1) {
      session.suggestedButNotVisited.splice(suggestedIndex, 1);
    }

    session.lastActivityAt = now;
  }

  /**
   * Record an action performed on current page
   */
  recordAction(
    sessionId: string,
    action: SessionAction['type'],
    details: Record<string, unknown>
  ): void {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    const currentVisit = session.visitedPages[session.visitedPages.length - 1];
    if (currentVisit) {
      currentVisit.actionsPerformed = currentVisit.actionsPerformed || [];
      currentVisit.actionsPerformed.push(action);
    }

    session.actionsTaken.push({
      type: action,
      details,
      pageId: currentVisit?.pageId || 'unknown',
      timestamp: new Date(),
    });

    session.lastActivityAt = new Date();
  }

  /**
   * Get unique pages visited
   */
  getUniqueVisitedPages(sessionId: string): string[] {
    const session = this.sessions.get(sessionId);
    if (!session) return [];

    return [...new Set(session.visitedPages.map(v => v.pageId))];
  }

  /**
   * Check if page was visited
   */
  wasPageVisited(sessionId: string, pageId: string): boolean {
    const session = this.sessions.get(sessionId);
    if (!session) return false;

    return session.visitedPages.some(v => v.pageId === pageId);
  }

  // ===========================================================================
  // Conversation Management
  // ===========================================================================

  /**
   * Add a message to conversation history
   */
  addMessage(
    sessionId: string,
    role: Message['role'],
    content: string,
    context?: { pageId: string; filters: Record<string, unknown> },
    suggestions?: SuggestionReference[],
    isProactive?: boolean
  ): Message {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error(`Session not found: ${sessionId}`);

    const message: Message = {
      id: uuidv4(),
      role,
      content,
      timestamp: new Date(),
      context,
      suggestions,
      isProactive,
    };

    session.conversationHistory.push(message);
    session.lastActivityAt = new Date();

    // Track suggested pages
    if (suggestions) {
      for (const suggestion of suggestions) {
        if (
          suggestion.type === 'page' &&
          !session.suggestedButNotVisited.includes(suggestion.targetId)
        ) {
          session.suggestedButNotVisited.push(suggestion.targetId);
        }
      }
    }

    return message;
  }

  /**
   * Mark a suggestion as clicked
   */
  markSuggestionClicked(sessionId: string, messageId: string, targetId: string): void {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    for (const message of session.conversationHistory) {
      if (message.id === messageId && message.suggestions) {
        const suggestion = message.suggestions.find(s => s.targetId === targetId);
        if (suggestion) {
          suggestion.wasClicked = true;
          suggestion.clickedAt = new Date();
        }
      }
    }
  }

  /**
   * Get recent conversation for context
   */
  getRecentConversation(sessionId: string, limit: number = 10): Message[] {
    const session = this.sessions.get(sessionId);
    if (!session) return [];

    return session.conversationHistory.slice(-limit);
  }

  // ===========================================================================
  // Goal Inference
  // ===========================================================================

  /**
   * Add an inferred goal
   */
  addInferredGoal(
    sessionId: string,
    description: string,
    confidence: number,
    evidence: string[],
    relatedPages: string[]
  ): InferredGoal {
    const session = this.sessions.get(sessionId);
    if (!session) throw new Error(`Session not found: ${sessionId}`);

    const goal: InferredGoal = {
      id: uuidv4(),
      description,
      confidence,
      inferredAt: new Date(),
      evidence,
      isCompleted: false,
      relatedPages,
    };

    session.inferredGoals.push(goal);
    return goal;
  }

  /**
   * Mark a goal as completed
   */
  markGoalCompleted(sessionId: string, goalId: string): void {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    const goal = session.inferredGoals.find(g => g.id === goalId);
    if (goal) {
      goal.isCompleted = true;
    }
  }

  /**
   * Get active (incomplete) goals
   */
  getActiveGoals(sessionId: string): InferredGoal[] {
    const session = this.sessions.get(sessionId);
    if (!session) return [];

    return session.inferredGoals.filter(g => !g.isCompleted);
  }

  // ===========================================================================
  // Session Summary
  // ===========================================================================

  /**
   * Generate a summary for LLM context
   */
  getSessionSummary(sessionId: string): SessionSummary | null {
    const session = this.sessions.get(sessionId);
    if (!session) return null;

    const uniquePages = this.getUniqueVisitedPages(sessionId);
    const activeGoals = this.getActiveGoals(sessionId);
    const durationMinutes = Math.round(
      (Date.now() - session.startedAt.getTime()) / (1000 * 60)
    );

    // Extract main topics from conversation
    const mainTopics: string[] = [];
    for (const message of session.conversationHistory) {
      if (message.context?.pageId && !mainTopics.includes(message.context.pageId)) {
        mainTopics.push(message.context.pageId);
      }
    }

    return {
      pagesVisitedCount: session.visitedPages.length,
      uniquePagesVisited: uniquePages,
      conversationTurns: session.conversationHistory.length,
      mainTopics: mainTopics.slice(0, 5),
      currentGoals: activeGoals.map(g => g.description),
      pendingSuggestions: session.suggestedButNotVisited,
      sessionDurationMinutes: durationMinutes,
    };
  }

  // ===========================================================================
  // Metadata Updates
  // ===========================================================================

  /**
   * Update session metadata
   */
  updateMetadata(sessionId: string, metadata: Partial<SessionMetadata>): void {
    const session = this.sessions.get(sessionId);
    if (!session) return;

    session.metadata = { ...session.metadata, ...metadata };
    session.lastActivityAt = new Date();
  }
}

// =============================================================================
// Singleton Instance
// =============================================================================

let instance: SessionStore | null = null;

export function getSessionStore(): SessionStore {
  if (!instance) {
    instance = new SessionStore();
  }
  return instance;
}
