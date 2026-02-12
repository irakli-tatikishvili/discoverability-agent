/**
 * Orchestrator
 * 
 * Main coordinator that ties together all agent components:
 * - Knowledge Base
 * - Rule Engine
 * - LLM Connector
 * - Suggestion Engine
 * - Session Store
 */

import { v4 as uuidv4 } from 'uuid';
import {
  UserInput,
  AgentResponse,
  QuickAction,
  ResponseMetadata,
  SessionStartRequest,
  SessionStartResponse,
  PageChangeEvent,
  FrontendContext,
} from './types';
import { KnowledgeBase, getKnowledgeBase } from '../knowledge/loader';
import { RuleEngine } from '../rules/engine';
import { LLMConnector } from '../llm/connector';
import { SuggestionEngine } from '../suggestions/engine';
import { SessionStore, getSessionStore } from '../session/store';
import { UserContext } from '../context/types';
import { Suggestion } from '../suggestions/types';

// =============================================================================
// Orchestrator Class
// =============================================================================

export class Orchestrator {
  private knowledgeBase!: KnowledgeBase;
  private ruleEngine!: RuleEngine;
  private llmConnector!: LLMConnector;
  private suggestionEngine!: SuggestionEngine;
  private sessionStore!: SessionStore;
  private initialized: boolean = false;

  /**
   * Initialize all components
   */
  async initialize(openaiApiKey?: string): Promise<void> {
    if (this.initialized) return;

    // Load knowledge base
    this.knowledgeBase = await getKnowledgeBase();
    
    // Initialize components
    this.ruleEngine = new RuleEngine(this.knowledgeBase);
    this.llmConnector = new LLMConnector(this.knowledgeBase, openaiApiKey);
    this.suggestionEngine = new SuggestionEngine(this.knowledgeBase);
    this.sessionStore = getSessionStore();

    this.initialized = true;
    console.log('Orchestrator initialized');
  }

  /**
   * Ensure orchestrator is initialized
   */
  private ensureInitialized(): void {
    if (!this.initialized) {
      throw new Error('Orchestrator not initialized. Call initialize() first.');
    }
  }

  // ===========================================================================
  // Session Management
  // ===========================================================================

  /**
   * Start a new session
   */
  async startSession(request: SessionStartRequest): Promise<SessionStartResponse> {
    this.ensureInitialized();

    // Create session
    const session = this.sessionStore.createSession(request.userId, request.metadata);

    // Build context
    const context = this.buildUserContext(request.context);

    // Record initial page visit
    const pageId = this.resolvePageId(request.context);
    this.sessionStore.recordPageVisit(
      session.sessionId,
      pageId,
      request.context.path,
      'direct'
    );

    // Generate greeting
    const isFirstVisit = true;
    const greeting = await this.generateGreeting(session.sessionId, context, isFirstVisit);

    return {
      sessionId: session.sessionId,
      greeting,
    };
  }

  /**
   * Handle page change
   */
  async handlePageChange(event: PageChangeEvent): Promise<AgentResponse | null> {
    this.ensureInitialized();

    const session = this.sessionStore.getSession(event.sessionId);
    if (!session) return null;

    // Resolve page ID
    const pageId = this.resolvePageId(event.context);

    // Record page visit
    this.sessionStore.recordPageVisit(
      event.sessionId,
      pageId,
      event.context.path,
      event.source
    );

    // Check if we should send a proactive message
    const context = this.buildUserContext(event.context);
    const isFirstVisitToPage = !session.visitedPages.some(v => v.pageId === pageId);

    if (isFirstVisitToPage) {
      return this.generateGreeting(event.sessionId, context, true);
    }

    return null;
  }

  // ===========================================================================
  // Message Handling
  // ===========================================================================

  /**
   * Handle user message
   */
  async handleMessage(input: UserInput): Promise<AgentResponse> {
    this.ensureInitialized();
    const startTime = Date.now();

    // Get session
    const session = this.sessionStore.getSession(input.sessionId);
    if (!session) {
      throw new Error(`Session not found: ${input.sessionId}`);
    }

    // Build context
    const context = this.buildUserContext(input.context);

    // Record user message
    this.sessionStore.addMessage(
      input.sessionId,
      'user',
      input.message,
      { pageId: context.currentPageId, filters: context.filters as Record<string, unknown> }
    );

    // Try rule engine first (fast path)
    const ruleMatch = this.ruleEngine.match(input.message, context, session);
    
    if (ruleMatch && ruleMatch.confidence > 0.7) {
      const response = this.buildRuleResponse(ruleMatch, context, startTime);
      
      // Record assistant message
      this.sessionStore.addMessage(
        input.sessionId,
        'assistant',
        response.message,
        { pageId: context.currentPageId, filters: context.filters as Record<string, unknown> },
        response.suggestions.map(s => ({
          type: s.type,
          targetId: s.pageId || s.id,
        }))
      );

      return response;
    }

    // Fall back to LLM for complex queries
    const sessionSummary = this.sessionStore.getSessionSummary(input.sessionId);
    const llmResponse = await this.llmConnector.interpret(
      input.message,
      context,
      sessionSummary
    );

    // Get suggestions based on LLM intent
    const suggestionContext = {
      currentPageId: context.currentPageId,
      visitedPages: session.visitedPages.map(v => v.pageId),
      suggestedNotVisited: session.suggestedButNotVisited,
      goals: session.inferredGoals.filter(g => !g.isCompleted).map(g => g.description),
      claims: context.userClaims,
      recentTopics: sessionSummary?.mainTopics || [],
      filters: context.filters as Record<string, unknown>,
      queryIntent: llmResponse.intent.intent,
    };

    const suggestionResponse = this.suggestionEngine.generateSuggestions({
      context: suggestionContext,
      limit: 3,
      excludePages: llmResponse.suggestedPages || [],
    });

    // Combine suggestions
    const allSuggestions: Suggestion[] = [];

    // Add LLM-suggested pages
    if (llmResponse.suggestedPages) {
      for (const pageId of llmResponse.suggestedPages) {
        const page = this.knowledgeBase.getPage(pageId);
        if (page) {
          allSuggestions.push({
            type: 'page',
            id: uuidv4(),
            title: page.name,
            description: page.valueProposition[0] || page.description,
            link: page.path,
            pageId: page.id,
            relevanceScore: 0.9,
            reason: 'Based on your question',
          });
        }
      }
    }

    // Add suggestion engine results
    allSuggestions.push(...suggestionResponse.suggestions);

    // Build response
    const response: AgentResponse = {
      message: llmResponse.responseText,
      suggestions: allSuggestions.slice(0, 4),
      quickActions: this.buildQuickActions(llmResponse.suggestedActions),
      followUpQuestions: llmResponse.followUpQuestions || suggestionResponse.followUpQuestions,
      isProactive: false,
      messageId: uuidv4(),
      metadata: {
        source: llmResponse.isFallback ? 'fallback' : 'llm',
        confidence: llmResponse.confidence,
        processingTimeMs: Date.now() - startTime,
      },
    };

    // Record assistant message
    this.sessionStore.addMessage(
      input.sessionId,
      'assistant',
      response.message,
      { pageId: context.currentPageId, filters: context.filters as Record<string, unknown> },
      response.suggestions.map(s => ({
        type: s.type,
        targetId: s.pageId || s.id,
      }))
    );

    return response;
  }

  // ===========================================================================
  // Helper Methods
  // ===========================================================================

  /**
   * Build UserContext from FrontendContext
   */
  private buildUserContext(frontend: FrontendContext): UserContext {
    const pageId = this.resolvePageId(frontend);

    return {
      currentPageId: pageId,
      currentPath: frontend.path,
      analyzedDomain: frontend.domain,
      comparisonDomains: frontend.comparisonDomains,
      filters: {
        country: frontend.filters?.country as string,
        webSource: frontend.filters?.webSource as 'desktop' | 'mobile_web' | 'total',
      },
      userClaims: frontend.claims,
      timestamp: new Date(),
    };
  }

  /**
   * Resolve page ID from path
   */
  private resolvePageId(context: FrontendContext): string {
    if (context.pageId) return context.pageId;

    const page = this.knowledgeBase.findPageByPath(context.path);
    return page?.id || 'unknown';
  }

  /**
   * Generate greeting message
   */
  private async generateGreeting(
    sessionId: string,
    context: UserContext,
    isFirstVisit: boolean
  ): Promise<AgentResponse> {
    const startTime = Date.now();

    // Get greeting from LLM connector
    const greetingText = await this.llmConnector.generateGreeting(context, isFirstVisit);

    // Get suggestions for current page
    const session = this.sessionStore.getSession(sessionId);
    const suggestionContext = {
      currentPageId: context.currentPageId,
      visitedPages: session?.visitedPages.map(v => v.pageId) || [],
      suggestedNotVisited: session?.suggestedButNotVisited || [],
      goals: [],
      claims: context.userClaims,
      recentTopics: [],
      filters: context.filters as Record<string, unknown>,
    };

    const suggestionResponse = this.suggestionEngine.generateSuggestions({
      context: suggestionContext,
      limit: 3,
      types: ['page', 'action'],
    });

    const response: AgentResponse = {
      message: greetingText,
      suggestions: suggestionResponse.suggestions,
      followUpQuestions: suggestionResponse.followUpQuestions,
      isProactive: true,
      messageId: uuidv4(),
      metadata: {
        source: 'suggestion',
        confidence: 1,
        processingTimeMs: Date.now() - startTime,
      },
    };

    // Record greeting message
    if (session) {
      this.sessionStore.addMessage(
        sessionId,
        'assistant',
        response.message,
        { pageId: context.currentPageId, filters: context.filters as Record<string, unknown> },
        response.suggestions.map(s => ({
          type: s.type,
          targetId: s.pageId || s.id,
        })),
        true // isProactive
      );
    }

    return response;
  }

  /**
   * Build response from rule match
   */
  private buildRuleResponse(
    ruleMatch: ReturnType<RuleEngine['match']>,
    context: UserContext,
    startTime: number
  ): AgentResponse {
    const { rule, processedResponse, confidence } = ruleMatch!;

    const suggestions: Suggestion[] = (processedResponse.suggestedPages || []).map(p => ({
      type: 'page' as const,
      id: uuidv4(),
      title: p.name,
      description: p.reason,
      link: p.path,
      pageId: p.id,
      relevanceScore: confidence,
      reason: p.reason,
    }));

    const quickActions = processedResponse.quickActions?.map(qa => ({
      label: qa.label,
      type: qa.type as 'navigate' | 'filter' | 'action',
      target: qa.target,
    }));

    return {
      message: processedResponse.message,
      suggestions,
      quickActions,
      followUpQuestions: processedResponse.followUpQuestions,
      isProactive: false,
      messageId: uuidv4(),
      metadata: {
        source: 'rule',
        confidence,
        processingTimeMs: Date.now() - startTime,
        ruleId: rule.id,
      },
    };
  }

  /**
   * Build quick actions from LLM suggestions
   */
  private buildQuickActions(actions?: string[]): QuickAction[] | undefined {
    if (!actions || actions.length === 0) return undefined;

    return actions.slice(0, 3).map(action => ({
      label: action,
      type: 'action' as const,
      target: action,
    }));
  }

  // ===========================================================================
  // Utility Methods
  // ===========================================================================

  /**
   * Get session info
   */
  getSessionInfo(sessionId: string) {
    return this.sessionStore.getSessionSummary(sessionId);
  }

  /**
   * Search knowledge base
   */
  searchPages(query: string) {
    return this.knowledgeBase.searchByUseCase(query);
  }

  /**
   * Get page by ID
   */
  getPage(pageId: string) {
    return this.knowledgeBase.getPage(pageId);
  }
}

// =============================================================================
// Singleton Instance
// =============================================================================

let orchestratorInstance: Orchestrator | null = null;

export async function getOrchestrator(openaiApiKey?: string): Promise<Orchestrator> {
  if (!orchestratorInstance) {
    orchestratorInstance = new Orchestrator();
    await orchestratorInstance.initialize(openaiApiKey);
  }
  return orchestratorInstance;
}
