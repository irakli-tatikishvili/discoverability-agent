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
import { PageDefinition } from '../knowledge/types';
import { RuleEngine } from '../rules/engine';
import { RuleMatchResult } from '../rules/types';
import { LLMConnector } from '../llm/connector';
import { SuggestionEngine } from '../suggestions/engine';
import { SessionStore, getSessionStore } from '../session/store';
import { SessionMemory, SessionSummary } from '../session/types';
import { UserContext } from '../context/types';
import { Suggestion } from '../suggestions/types';
import { quizStorage, QuizContext, getGoalsForUser, getGoalsForPage, Goal, formatGoalForChat } from '../quiz';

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
   * Handle page change - This is where we explain the page and suggest next steps
   */
  async handlePageChange(event: PageChangeEvent): Promise<AgentResponse | null> {
    this.ensureInitialized();

    const session = this.sessionStore.getSession(event.sessionId);
    if (!session) return null;

    // Resolve page ID
    const pageId = this.resolvePageId(event.context);
    
    // Check if first visit BEFORE recording (important!)
    const isFirstVisitToPage = !session.visitedPages.some(v => v.pageId === pageId);

    // Record page visit
    this.sessionStore.recordPageVisit(
      event.sessionId,
      pageId,
      event.context.path,
      event.source
    );

    // Build context
    const context = this.buildUserContext(event.context);

    // Handle chat open event - show personalized greeting
    if (event.source === 'chat_open') {
      return this.generateChatOpenGreeting(event.sessionId, pageId, context, session);
    }

    // Always generate a page explanation when user navigates to a page
    // Show explanation on first visit OR when explicitly navigating via quick action
    if (pageId !== 'unknown' && (isFirstVisitToPage || event.source === 'navigation')) {
      return this.generatePageExplanation(event.sessionId, pageId, context, session);
    }

    return null;
  }

  /**
   * Generate greeting when user opens chat widget
   */
  private generateChatOpenGreeting(
    sessionId: string,
    pageId: string,
    context: UserContext,
    session: SessionMemory
  ): AgentResponse {
    const page = this.knowledgeBase.getPage(pageId);
    const quizContext = quizStorage.getQuizContext(sessionId);
    
    const parts: string[] = [];
    parts.push("**Hi! I'm your personal assistant.** 👋");
    parts.push('');
    
    if (quizContext) {
      // Personalized based on quiz
      parts.push(`Based on your goal of **${quizContext.primaryFocusLabel}**, I'm here to help you get the most out of SimilarWeb.`);
      parts.push('');
      
      if (page) {
        parts.push(`You're currently on **${page.name}**.`);
        parts.push('');
      }
      
      // Show the first relevant goal for this page
      const pageGoals = getGoalsForPage(
        quizContext.primaryFocus as any,
        quizContext.subFocuses as any[],
        pageId
      );
      
      if (pageGoals.length > 0) {
        const firstGoal = pageGoals[0];
        parts.push(`🎯 **Your first goal:** ${firstGoal.title}`);
        parts.push('');
        parts.push('**Steps:**');
        firstGoal.steps.forEach((step, i) => {
          parts.push(`${i + 1}. ${step}`);
        });
        parts.push('');
      } else {
        // No goal for this page - show general goal
        const allGoals = getGoalsForUser(
          quizContext.primaryFocus as any,
          quizContext.subFocuses as any[]
        );
        if (allGoals.length > 0) {
          const firstGoal = allGoals[0];
          parts.push(`🎯 **Recommended goal:** ${firstGoal.title}`);
          parts.push(`📍 Go to **${this.knowledgeBase.getPage(firstGoal.page)?.name || firstGoal.page}** to complete this.`);
          parts.push('');
        }
      }
      
      parts.push("💬 Feel free to ask me anything!");
    } else {
      // Generic greeting
      parts.push("I'll help you navigate the platform and discover insights.");
      parts.push('');
      if (page) {
        parts.push(`You're on **${page.name}**. Let me know what you'd like to explore!`);
      }
    }
    
    // Build navigate-only quick actions
    const quickActions: QuickAction[] = [];
    
    // Get recommended pages from quiz or related pages
    const pagesToSuggest: string[] = [];
    
    if (quizContext && quizContext.recommendedPages.length > 0) {
      for (const recPageId of quizContext.recommendedPages) {
        if (recPageId !== pageId && !session.visitedPages.some(v => v.pageId === recPageId)) {
          pagesToSuggest.push(recPageId);
        }
      }
    }
    
    // Fallback to related pages if not enough suggestions
    if (pagesToSuggest.length < 3 && page?.relatedPages) {
      for (const related of page.relatedPages) {
        const relatedId = typeof related === 'string' ? related : related.id;
        if (relatedId !== pageId && !pagesToSuggest.includes(relatedId)) {
          pagesToSuggest.push(relatedId);
        }
      }
    }
    
    // Build quick actions from suggested pages
    for (const suggestedId of pagesToSuggest.slice(0, 3)) {
      const suggestedPage = this.knowledgeBase.getPage(suggestedId);
      if (suggestedPage) {
        quickActions.push({
          label: suggestedPage.name,
          type: 'navigate',
          target: suggestedPage.id,
          category: 'navigate',
        });
      }
    }

    return {
      message: parts.join('\n'),
      suggestions: [],
      quickActions,
      followUpQuestions: ['What can I do on this page?', 'What should I explore first?'],
      isProactive: true,
      messageId: uuidv4(),
      metadata: {
        source: 'suggestion',
        confidence: 1.0,
        processingTimeMs: 0,
      },
    };
  }

  /**
   * Generate a page explanation when user lands on a page
   * Explains what can be done and suggests related pages
   */
  private async generatePageExplanation(
    sessionId: string,
    pageId: string,
    context: UserContext,
    session: SessionMemory
  ): Promise<AgentResponse> {
    const startTime = Date.now();
    const page = this.knowledgeBase.getPage(pageId);

    if (!page) {
      // Unknown page - provide general help
      return this.generateGreeting(sessionId, context, true);
    }

    // Build the explanation message
    const message = this.buildPageExplanationMessage(page, session);

    // Build quick actions: navigate only (max 3)
    const quickActions: QuickAction[] = [];
    const quizContext = quizStorage.getQuizContext(sessionId);
    
    // Navigate actions - prioritize quiz-recommended pages, then related pages
    let navCount = 0;
    
    // First, check if any quiz-recommended pages are related
    if (quizContext && quizContext.recommendedPages.length > 0) {
      for (const recPageId of quizContext.recommendedPages) {
        if (navCount >= 3) break;
        if (recPageId === pageId) continue; // Skip current page
        const recPage = this.knowledgeBase.getPage(recPageId);
        if (recPage && !session.visitedPages.some((v: { pageId: string }) => v.pageId === recPageId)) {
          quickActions.push({
            label: recPage.name,
            type: 'navigate',
            target: recPage.id,
            category: 'navigate',
          });
          navCount++;
        }
      }
    }
    
    // Fill remaining with related pages
    if (navCount < 3 && page.relatedPages && page.relatedPages.length > 0) {
      for (const related of page.relatedPages) {
        if (navCount >= 3) break;
        const relatedPage = this.knowledgeBase.getPage(related.id);
        // Skip if already added from quiz recommendations
        if (relatedPage && !quickActions.some(qa => qa.target === related.id)) {
          quickActions.push({
            label: relatedPage.name,
            type: 'navigate',
            target: relatedPage.id,
            category: 'navigate',
          });
          navCount++;
        }
      }
    }

    // Build follow-up questions based on use cases
    const followUpQuestions = this.buildFollowUpQuestions(page, session);

    const response: AgentResponse = {
      message,
      suggestions: [], // No card-style suggestions, only quick action buttons
      quickActions: quickActions.length > 0 ? quickActions : undefined,
      followUpQuestions,
      isProactive: true,
      messageId: uuidv4(),
      metadata: {
        source: 'suggestion',
        confidence: 1,
        processingTimeMs: Date.now() - startTime,
        pageId,
      },
    };

    // Record the message
    this.sessionStore.addMessage(
      sessionId,
      'assistant',
      response.message,
      { pageId: context.currentPageId, filters: context.filters as Record<string, unknown> },
      [],
      true
    );

    return response;
  }

  /**
   * Build the page explanation message
   * Differentiates between first session and returning users
   */
  private buildPageExplanationMessage(page: PageDefinition, session: SessionMemory): string {
    const parts: string[] = [];
    const quizContext = quizStorage.getQuizContext(session.sessionId);
    
    // Consider it "first session" if: few page visits OR quiz context exists and this is recommended landing
    const hasMinimalHistory = session.visitedPages.length <= 2;
    const isQuizLandingPage = quizContext && quizContext.recommendedPages[0] === page.id;
    const isFirstSession = hasMinimalHistory || isQuizLandingPage;

    // Header - different for quiz-based vs regular navigation
    if (quizContext && isQuizLandingPage) {
      // Post-quiz landing page - personalized welcome
      parts.push(`**Welcome!** 🎯`);
      parts.push(`Based on your goal of **${quizContext.primaryFocusLabel}**, this is the perfect place to start.`);
    } else if (isFirstSession) {
      parts.push(`**Welcome to ${page.name}!** 👋`);
    } else {
      // User navigated to a new page - conversational acknowledgment
      parts.push(`**Great, now you're on ${page.name}!** 👍`);
    }
    parts.push('');

    // What you can do here - use specific use cases
    if (page.useCases && page.useCases.length > 0) {
      const topUseCases = page.useCases.slice(0, 2);
      parts.push(`**On this page you can:**`);
      topUseCases.forEach(uc => parts.push(`• ${uc}`));
      parts.push('');
    }

    // Only suggest next pages if there's a meaningful reason
    const nextStep = this.getSmartNextStep(page, session, quizContext);
    if (nextStep) {
      parts.push(nextStep);
      parts.push('');
    }
    
    // Always add a friendly closing
    parts.push("💬 Feel free to ask me anything!");

    return parts.join('\n');
  }

  /**
   * Get a smart, contextual next step suggestion with a reason
   * Returns null if there's no meaningful suggestion
   */
  private getSmartNextStep(
    currentPage: PageDefinition,
    session: SessionMemory,
    quizContext: QuizContext | null
  ): string | null {
    // Check if user has unvisited quiz-recommended pages that relate to current page
    if (quizContext && quizContext.recommendedPages.length > 0) {
      for (const pageId of quizContext.recommendedPages) {
        if (pageId === currentPage.id) continue;
        if (session.visitedPages.some(v => v.pageId === pageId)) continue;
        
        const page = this.knowledgeBase.getPage(pageId);
        if (page) {
          // Give specific reason based on the workflow
          const reason = this.getWorkflowReason(currentPage, page, quizContext);
          if (reason) {
            return `💡 **Tip:** ${reason} Check out **${page.name}**.`;
          }
        }
      }
    }
    
    // Check related pages for natural workflow
    if (currentPage.relatedPages && currentPage.relatedPages.length > 0) {
      for (const related of currentPage.relatedPages) {
        if (session.visitedPages.some(v => v.pageId === related.id)) continue;
        
        const page = this.knowledgeBase.getPage(related.id);
        if (page && related.reason) {
          // Use the reason description if available
          return `💡 **Tip:** ${related.reason} Check out **${page.name}**.`;
        }
      }
    }
    
    return null; // No meaningful suggestion
  }

  /**
   * Get workflow-specific reason for suggesting a page
   */
  private getWorkflowReason(
    fromPage: PageDefinition,
    toPage: PageDefinition,
    quizContext: QuizContext | null
  ): string | null {
    // Define natural workflows based on page categories
    const workflows: Record<string, Record<string, string>> = {
      'search-overview': {
        'keyword-generator': 'Found interesting keywords? Expand your research with',
        'backlinks-overview': 'Want to boost rankings? See who links to competitors at',
      },
      'marketing-channels': {
        'incoming-traffic': 'Want details on referral sources?',
        'search-overview': 'Curious about their search strategy?',
      },
      'website-performance': {
        'marketing-channels': 'See where their traffic comes from at',
        'similar-sites': 'Find competitors to benchmark against at',
      },
      'backlinks-overview': {
        'search-overview': 'See how backlinks impact search rankings at',
        'keyword-generator': 'Find keywords your backlinks rank for at',
      },
    };
    
    const pageWorkflow = workflows[fromPage.id];
    if (pageWorkflow && pageWorkflow[toPage.id]) {
      return pageWorkflow[toPage.id];
    }
    
    // Generic quiz-based reasons
    if (quizContext) {
      const focusReasons: Record<string, string> = {
        'analyze-competitors-market': 'To continue your competitive analysis,',
        'improve-seo-ppc': 'To improve your search strategy,',
      };
      if (focusReasons[quizContext.primaryFocus]) {
        return focusReasons[quizContext.primaryFocus];
      }
    }
    
    return null;
  }

  /**
   * Get suggested next pages for the user (used for quick actions)
   */
  private getNextPageSuggestions(
    currentPage: PageDefinition, 
    session: SessionMemory, 
    quizContext: QuizContext | null
  ): string[] {
    const suggestions: string[] = [];
    
    // First, prioritize quiz-recommended pages the user hasn't visited
    if (quizContext && quizContext.recommendedPages.length > 0) {
      for (const pageId of quizContext.recommendedPages) {
        if (pageId === currentPage.id) continue;
        if (session.visitedPages.some(v => v.pageId === pageId)) continue;
        
        const page = this.knowledgeBase.getPage(pageId);
        if (page && suggestions.length < 2) {
          suggestions.push(page.name);
        }
      }
    }
    
    // If not enough from quiz, use related pages
    if (suggestions.length < 2 && currentPage.relatedPages) {
      for (const related of currentPage.relatedPages) {
        if (session.visitedPages.some(v => v.pageId === related.id)) continue;
        
        const page = this.knowledgeBase.getPage(related.id);
        if (page && suggestions.length < 2) {
          suggestions.push(page.name);
        }
      }
    }
    
    return suggestions;
  }

  /**
   * Get reason for next page suggestion (legacy - used in some places)
   */
  private getNextPageReason(quizContext: QuizContext | null, currentPage: PageDefinition): string {
    if (quizContext) {
      const reasonMap: Record<string, string> = {
        'analyze-competitors-market': 'deepen your competitive analysis',
        'improve-seo-ppc': 'optimize your search strategy',
        'genai-visibility': 'track your AI visibility',
        'app-mobile-analysis': 'understand your mobile presence',
        'sales-leads': 'find more sales opportunities',
        'amazon-marketplace': 'grow your marketplace presence',
      };
      return reasonMap[quizContext.primaryFocus] || 'continue your analysis';
    }
    return 'get more insights';
  }

  /**
   * Build follow-up questions based on page use cases
   * Context-aware: what can user do HERE and what's NEXT
   */
  private buildFollowUpQuestions(page: PageDefinition, session: SessionMemory): string[] {
    const questions: string[] = [];
    const isFirstSession = session.visitedPages.length <= 1;
    const quizContext = quizStorage.getQuizContext(session.sessionId);

    // Action-oriented questions about CURRENT page capabilities
    if (page.actions && page.actions.length > 0) {
      // Pick a relevant action to ask about
      const action = page.actions[0];
      questions.push(`How do I ${action.toLowerCase()}?`);
    }

    // Add comparison/benchmark question if applicable
    if (page.actions?.some((a: string) => a.toLowerCase().includes('compare') || a.toLowerCase().includes('benchmark'))) {
      questions.push('How do I benchmark against competitors?');
    }

    // Quiz-aware suggestions: guide to recommended pages
    if (quizContext && quizContext.recommendedPages.length > 0) {
      for (const recPageId of quizContext.recommendedPages) {
        if (recPageId !== page.id && questions.length < 3) {
          const recPage = this.knowledgeBase.getPage(recPageId);
          if (recPage && !session.visitedPages.some(v => v.pageId === recPageId)) {
            questions.push(`Take me to ${recPage.name}`);
            break;
          }
        }
      }
    }

    // Add related page questions if space
    if (questions.length < 3 && page.relatedPages && page.relatedPages.length > 0) {
      const unvisitedRelated = page.relatedPages.find(
        (r: { id: string }) => !session.visitedPages.some((v: { pageId: string }) => v.pageId === r.id)
      );
      if (unvisitedRelated) {
        const relatedPage = this.knowledgeBase.getPage(unvisitedRelated.id);
        if (relatedPage) {
          questions.push(`What can I learn from ${relatedPage.name}?`);
        }
      }
    }

    // First session: add orientation question
    if (isFirstSession && questions.length < 3) {
      questions.push('What should I explore first?');
    } else if (questions.length < 3) {
      questions.push('What insights should I focus on?');
    }

    return questions.slice(0, 3);
  }

  // ===========================================================================
  // Message Handling
  // ===========================================================================

  /**
   * Handle user message
   * 
   * Architecture:
   * 1. Rules define guidance/strategy (where to guide the user)
   * 2. LLM generates natural responses using that guidance
   * 3. If no LLM, use rule response directly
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

    // Special handling: "what page am I on?" type questions
    if (this.isCurrentPageQuery(input.message)) {
      return this.handleCurrentPageQuery(input.sessionId, context, session, startTime);
    }

    // Step 1: Get guidance from rule engine
    const ruleMatch = this.ruleEngine.match(input.message, context, session);
    
    // Step 2: Determine response strategy
    const sessionSummary = this.sessionStore.getSessionSummary(input.sessionId);
    let response: AgentResponse;

    if (this.llmConnector.isAvailable()) {
      // LLM is available - use rules as guidance for LLM
      response = await this.handleWithLLM(
        input.message,
        context,
        session,
        sessionSummary,
        ruleMatch,
        startTime
      );
    } else if (ruleMatch && ruleMatch.confidence > 0.5) {
      // No LLM, but we have a rule match - use rule response
      response = this.buildRuleResponse(ruleMatch, context, startTime);
    } else {
      // No LLM, no strong rule match - use fallback
      response = await this.handleFallback(
        input.message,
        context,
        session,
        sessionSummary,
        startTime
      );
    }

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

  /**
   * Handle message with LLM, using rule guidance
   */
  private async handleWithLLM(
    message: string,
    context: UserContext,
    session: SessionMemory,
    sessionSummary: SessionSummary | null,
    ruleMatch: ReturnType<RuleEngine['match']>,
    startTime: number
  ): Promise<AgentResponse> {
    // Build rule guidance for LLM if we have a match
    const ruleGuidance = ruleMatch ? {
      ruleId: ruleMatch.rule.id,
      userGoal: ruleMatch.rule.guidance?.userGoal || ruleMatch.rule.name,
      agentGoal: ruleMatch.rule.guidance?.agentGoal || `Help user with ${ruleMatch.rule.action}`,
      keyPoints: ruleMatch.rule.guidance?.keyPoints || [],
      suggestedPages: this.extractPageIds(ruleMatch),
      tone: ruleMatch.rule.guidance?.tone || 'helpful',
      fallbackMessage: ruleMatch.processedResponse.message,
    } : undefined;

    // Call LLM with guidance
    const llmResponse = await this.llmConnector.interpretWithGuidance(
      message,
      context,
      sessionSummary,
      ruleGuidance
    );

    // Get additional suggestions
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

    // Combine suggestions (prioritize LLM suggestions, then rule suggestions, then engine)
    const allSuggestions = this.buildSuggestions(
      llmResponse.suggestedPages || [],
      ruleMatch,
      suggestionResponse.suggestions
    );

    return {
      message: llmResponse.responseText,
      suggestions: [], // No card-style suggestions, only quick action buttons
      quickActions: this.buildQuickActions(llmResponse.suggestedActions) || 
                    ruleMatch?.processedResponse.quickActions?.map(qa => ({
                      label: qa.label,
                      type: qa.type as 'navigate' | 'filter' | 'action',
                      target: qa.target,
                    })),
      followUpQuestions: llmResponse.followUpQuestions || 
                         ruleMatch?.processedResponse.followUpQuestions ||
                         suggestionResponse.followUpQuestions,
      isProactive: false,
      messageId: uuidv4(),
      metadata: {
        source: 'llm',
        confidence: llmResponse.confidence,
        processingTimeMs: Date.now() - startTime,
        ruleId: ruleMatch?.rule.id,
      },
    };
  }

  /**
   * Handle message without LLM (fallback mode)
   */
  private async handleFallback(
    message: string,
    context: UserContext,
    session: SessionMemory,
    sessionSummary: SessionSummary | null,
    startTime: number
  ): Promise<AgentResponse> {
    // Use LLM connector's fallback (which has enhanced pattern matching)
    const llmResponse = await this.llmConnector.interpret(
      message,
      context,
      sessionSummary
    );

    // Get suggestions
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

    // Build suggestions from LLM response
    const suggestions = this.buildSuggestions(
      llmResponse.suggestedPages || [],
      null,
      suggestionResponse.suggestions
    );

    return {
      message: llmResponse.responseText,
      suggestions: [], // No card-style suggestions, only quick action buttons
      quickActions: this.buildQuickActions(llmResponse.suggestedActions),
      followUpQuestions: llmResponse.followUpQuestions || suggestionResponse.followUpQuestions,
      isProactive: false,
      messageId: uuidv4(),
      metadata: {
        source: 'fallback',
        confidence: llmResponse.confidence,
        processingTimeMs: Date.now() - startTime,
      },
    };
  }

  /**
   * Extract page IDs from rule match
   */
  private extractPageIds(ruleMatch: RuleMatchResult): string[] {
    const pages: string[] = [];
    if (ruleMatch.rule.response.pageLink) {
      pages.push(ruleMatch.rule.response.pageLink);
    }
    if (ruleMatch.rule.response.pageLinks) {
      pages.push(...ruleMatch.rule.response.pageLinks);
    }
    return pages;
  }

  /**
   * Build combined suggestions from multiple sources
   */
  private buildSuggestions(
    llmPages: string[],
    ruleMatch: RuleMatchResult | null,
    engineSuggestions: Suggestion[]
  ): Suggestion[] {
    const suggestions: Suggestion[] = [];
    const addedPageIds = new Set<string>();

    // Add LLM-suggested pages first
    for (const pageId of llmPages) {
      if (addedPageIds.has(pageId)) continue;
      const page = this.knowledgeBase.getPage(pageId);
      if (page) {
        suggestions.push({
          type: 'page',
          id: uuidv4(),
          title: page.name,
          description: page.valueProposition?.[0] || page.description,
          link: page.path,
          pageId: page.id,
          relevanceScore: 0.95,
          reason: 'Based on your question',
        });
        addedPageIds.add(pageId);
      }
    }

    // Add rule-suggested pages
    if (ruleMatch?.processedResponse.suggestedPages) {
      for (const suggestedPage of ruleMatch.processedResponse.suggestedPages) {
        if (addedPageIds.has(suggestedPage.id)) continue;
        suggestions.push({
          type: 'page',
          id: uuidv4(),
          title: suggestedPage.name,
          description: suggestedPage.reason,
          link: suggestedPage.path,
          pageId: suggestedPage.id,
          relevanceScore: 0.9,
          reason: suggestedPage.reason,
        });
        addedPageIds.add(suggestedPage.id);
      }
    }

    // Add engine suggestions
    for (const suggestion of engineSuggestions) {
      if (suggestion.pageId && addedPageIds.has(suggestion.pageId)) continue;
      suggestions.push(suggestion);
      if (suggestion.pageId) addedPageIds.add(suggestion.pageId);
    }

    return suggestions;
  }

  // ===========================================================================
  // Helper Methods
  // ===========================================================================

  /**
   * Check if the message is asking about the current page
   */
  private isCurrentPageQuery(message: string): boolean {
    const lowerMessage = message.toLowerCase();
    const patterns = [
      'what page',
      'which page',
      'where am i',
      'current page',
      'this page',
      'what can i do here',
      'what is this page',
      'what does this page',
      'tell me about this page',
      'explain this page',
      'page am i on',
    ];
    return patterns.some(pattern => lowerMessage.includes(pattern));
  }

  /**
   * Handle "what page am I on?" type queries
   */
  private handleCurrentPageQuery(
    sessionId: string,
    context: UserContext,
    session: SessionMemory,
    startTime: number
  ): AgentResponse {
    const page = this.knowledgeBase.getPage(context.currentPageId);
    const quizContext = quizStorage.getQuizContext(sessionId);
    
    if (!page || context.currentPageId === 'unknown') {
      return {
        message: "I'm not sure which page you're on. Could you tell me what you're looking at, or navigate to a specific page?",
        suggestions: [],
        quickActions: [],
        followUpQuestions: ['What are you trying to accomplish?'],
        isProactive: false,
        messageId: uuidv4(),
        metadata: {
          source: 'rule',
          confidence: 0.5,
          processingTimeMs: Date.now() - startTime,
        },
      };
    }

    // Build page explanation
    const parts: string[] = [];
    parts.push(`**You're on ${page.name}!** 📍`);
    parts.push('');

    // What you can do here - use specific use cases
    if (page.useCases && page.useCases.length > 0) {
      const topUseCases = page.useCases.slice(0, 2);
      parts.push(`**On this page you can:**`);
      topUseCases.forEach(uc => parts.push(`• ${uc}`));
      parts.push('');
    }

    // Smart suggestion or helpful question
    const nextStep = this.getSmartNextStep(page, session, quizContext);
    if (nextStep) {
      parts.push(nextStep);
      parts.push('');
    }

    parts.push("💬 Feel free to ask me anything!");

    // Build quick actions for this page - navigate only (max 3)
    const quickActions: QuickAction[] = [];
    
    // Navigate actions (max 3)
    let navCount = 0;
    if (quizContext && quizContext.recommendedPages.length > 0) {
      for (const recPageId of quizContext.recommendedPages) {
        if (navCount >= 3) break;
        if (recPageId === page.id) continue;
        const recPage = this.knowledgeBase.getPage(recPageId);
        if (recPage && !session.visitedPages.some((v: { pageId: string }) => v.pageId === recPageId)) {
          quickActions.push({
            label: recPage.name,
            type: 'navigate',
            target: recPage.id,
            category: 'navigate',
          });
          navCount++;
        }
      }
    }
    
    // Fallback to related pages if not enough nav actions
    if (navCount < 3 && page.relatedPages) {
      for (const related of page.relatedPages) {
        if (navCount >= 3) break;
        const relatedId = typeof related === 'string' ? related : related.id;
        const relatedPage = this.knowledgeBase.getPage(relatedId);
        if (relatedPage && !session.visitedPages.some((v: { pageId: string }) => v.pageId === relatedId)) {
          quickActions.push({
            label: relatedPage.name,
            type: 'navigate',
            target: relatedPage.id,
            category: 'navigate',
          });
          navCount++;
        }
      }
    }

    return {
      message: parts.join('\n'),
      suggestions: [],
      quickActions,
      followUpQuestions: this.generatePageFollowUps(page),
      isProactive: false,
      messageId: uuidv4(),
      metadata: {
        source: 'rule',
        confidence: 1.0,
        processingTimeMs: Date.now() - startTime,
        pageId: page.id,
      },
    };
  }

  /**
   * Generate follow-up questions for a page
   */
  private generatePageFollowUps(page: PageDefinition): string[] {
    const questions: string[] = [];
    
    if (page.actions && page.actions.length > 0) {
      questions.push(`How do I ${page.actions[0].toLowerCase()}?`);
    }
    
    if (page.relatedPages && page.relatedPages.length > 0) {
      const firstRelated = page.relatedPages[0];
      const relatedId = typeof firstRelated === 'string' ? firstRelated : firstRelated.id;
      const relatedPage = this.knowledgeBase.getPage(relatedId);
      if (relatedPage) {
        questions.push(`What about ${relatedPage.name}?`);
      }
    }
    
    questions.push('What should I do next?');
    
    return questions.slice(0, 3);
  }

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
   * Differentiates between first session (new user) and returning session
   */
  private async generateGreeting(
    sessionId: string,
    context: UserContext,
    isFirstVisit: boolean
  ): Promise<AgentResponse> {
    const startTime = Date.now();
    const session = this.sessionStore.getSession(sessionId);

    // Check for quiz context to personalize greeting
    const quizContext = quizStorage.getQuizContext(sessionId);
    
    // Determine if this is truly a first-time session or a returning user
    const isFirstSession = !session || session.visitedPages.length === 0;
    const currentPage = context.currentPageId 
      ? (this.knowledgeBase.getPage(context.currentPageId) || null) 
      : null;
    
    let greetingText: string;
    
    if (quizContext) {
      // Personalized greeting based on quiz - tailor to first vs returning
      greetingText = this.buildQuizBasedGreeting(quizContext, isFirstSession, currentPage);
    } else if (isFirstSession) {
      // First session without quiz - welcome new user
      greetingText = this.buildFirstSessionGreeting(currentPage);
    } else {
      // Returning session - acknowledge context
      greetingText = this.buildReturningSessionGreeting(context, session!, currentPage);
    }

    // Get suggestions - prioritize quiz recommendations if available
    let suggestions: Suggestion[] = [];
    let followUpQuestions: string[] = [];

    if (quizContext && quizContext.recommendedPages.length > 0) {
      // Use quiz recommendations for suggestions
      suggestions = this.buildQuizSuggestions(quizContext);
      followUpQuestions = this.buildQuizFollowUps(quizContext);
    } else {
      // Use suggestion engine for default suggestions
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
      
      suggestions = suggestionResponse.suggestions;
      followUpQuestions = suggestionResponse.followUpQuestions || [];
    }

    // Build quick actions for greeting: navigate only (max 3)
    const quickActions: QuickAction[] = [];
    
    // Add navigate actions from suggestions
    let navCount = 0;
    for (const suggestion of suggestions) {
      if (navCount >= 3) break;
      if (suggestion.type === 'page' && suggestion.pageId) {
        const suggPage = this.knowledgeBase.getPage(suggestion.pageId);
        if (suggPage) {
          quickActions.push({
            label: suggPage.name,
            type: 'navigate',
            target: suggPage.id,
            category: 'navigate',
          });
          navCount++;
        }
      }
    }

    const response: AgentResponse = {
      message: greetingText,
      suggestions: [], // No card-style suggestions, only quick action buttons
      quickActions: quickActions.length > 0 ? quickActions : undefined,
      followUpQuestions,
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
        [],
        true // isProactive
      );
    }

    return response;
  }

  /**
   * Build greeting for first-time session (no quiz completed)
   */
  private buildFirstSessionGreeting(currentPage: PageDefinition | null): string {
    const parts: string[] = [];
    
    parts.push('**Welcome to SimilarWeb!** 👋');
    parts.push('');
    parts.push("I'm your onboarding assistant. I'll help you navigate the platform and discover insights.");
    parts.push('');
    
    if (currentPage) {
      parts.push(`You're currently on **${currentPage.name}**.`);
      if (currentPage.valueProposition && currentPage.valueProposition.length > 0) {
        const value = Array.isArray(currentPage.valueProposition) 
          ? currentPage.valueProposition[0] 
          : currentPage.valueProposition;
        parts.push(`Here you can ${value.toLowerCase()}.`);
      }
    } else {
      parts.push('Let me help you find the right starting point based on your goals.');
    }
    parts.push('');
    parts.push('💬 Feel free to ask me anything!');
    
    return parts.join('\n');
  }

  /**
   * Build greeting for returning session
   */
  private buildReturningSessionGreeting(
    context: UserContext, 
    session: SessionMemory,
    currentPage: PageDefinition | null
  ): string {
    const parts: string[] = [];
    const visitCount = session.visitedPages.length;
    
    parts.push('**Welcome back!** 👋');
    parts.push('');
    
    if (currentPage) {
      parts.push(`You're on **${currentPage.name}**.`);
      
      // Remind what they can do here
      if (currentPage.actions && currentPage.actions.length > 0) {
        parts.push(`On this page, you can: ${currentPage.actions.slice(0, 2).join(', ')}.`);
      }
      parts.push('');
    }
    
    // Reference their exploration history
    if (visitCount > 1) {
      const recentPages = session.visitedPages
        .slice(-3)
        .map(v => this.knowledgeBase.getPage(v.pageId)?.name)
        .filter(Boolean);
      if (recentPages.length > 0) {
        parts.push(`You've explored ${visitCount} pages so far.`);
      }
    }
    
    parts.push('💬 Feel free to ask me anything!');
    
    return parts.join('\n');
  }

  /**
   * Build personalized greeting based on quiz context
   */
  private buildQuizBasedGreeting(
    quizContext: QuizContext, 
    isFirstSession: boolean,
    currentPage: PageDefinition | null
  ): string {
    const focusLabels: Record<string, string> = {
      'analyze-competitors-market': 'competitive analysis and market trends',
      'improve-seo-ppc': 'SEO and PPC optimization',
      'genai-visibility': 'Gen AI visibility',
      'app-mobile-analysis': 'app and mobile analysis',
      'sales-leads': 'sales lead generation',
      'amazon-marketplace': 'Amazon marketplace insights',
    };

    const focusDesc = focusLabels[quizContext.primaryFocus] || 'getting started';
    const parts: string[] = [];
    
    if (isFirstSession) {
      // First session with quiz - direct and actionable welcome
      parts.push(`**Welcome!** 🎯`);
      parts.push('');
      parts.push(`Based on your goal of **${focusDesc}**, I've brought you to the right place.`);
      
      if (currentPage) {
        parts.push('');
        parts.push(`**${currentPage.name}** is your starting point.`);
        
        // Show what they can do HERE - be specific and actionable
        if (currentPage.valueProposition && currentPage.valueProposition.length > 0) {
          parts.push('');
          parts.push('**On this page you can:**');
          const values = Array.isArray(currentPage.valueProposition) 
            ? currentPage.valueProposition.slice(0, 2)
            : [currentPage.valueProposition];
          for (const value of values) {
            parts.push(`• ${value}`);
          }
        }
      }
      parts.push('');
      parts.push("💬 Feel free to ask me anything!");
    } else {
      // Returning session with quiz context
      parts.push(`**Welcome back!** 🎯`);
      parts.push('');
      
      if (currentPage) {
        parts.push(`You're on **${currentPage.name}**.`);
        if (currentPage.actions && currentPage.actions.length > 0) {
          parts.push(`Here you can ${currentPage.actions[0].toLowerCase()}.`);
        }
        parts.push('');
      }
      
      parts.push("💬 Feel free to ask me anything!");
    }
    
    return parts.join('\n');
  }

  /**
   * Build suggestions from quiz recommendations
   */
  private buildQuizSuggestions(quizContext: QuizContext): Suggestion[] {
    return quizContext.recommendedPages.slice(0, 3).map(pageId => {
      const page = this.knowledgeBase.getPage(pageId);
      // Handle valueProposition which can be string or string[]
      let description = '';
      if (page?.valueProposition) {
        description = Array.isArray(page.valueProposition) 
          ? page.valueProposition[0] 
          : page.valueProposition;
      } else if (page?.description) {
        description = page.description;
      }
      
      return {
        type: 'page' as const,
        id: uuidv4(),
        title: page?.name || this.formatPageId(pageId),
        description,
        link: page?.path || '',
        pageId,
        relevanceScore: 1,
        reason: 'Recommended based on your goals',
      };
    });
  }

  /**
   * Build follow-up questions from quiz context
   */
  private buildQuizFollowUps(quizContext: QuizContext): string[] {
    const questions: string[] = [];
    
    if (quizContext.subFocusLabels.length > 0) {
      const firstFocus = quizContext.subFocusLabels[0];
      questions.push(`How do I ${firstFocus.toLowerCase()}?`);
    }
    
    questions.push('What should I look at first?');
    questions.push('Show me how to compare competitors');
    
    return questions.slice(0, 3);
  }

  /**
   * Format page ID to display name
   */
  private formatPageId(pageId: string): string {
    return pageId
      .split('-')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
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

    const quickActions = processedResponse.quickActions?.map(qa => {
      const isNavigate = qa.type === 'link';
      return {
        label: qa.label,
        // Map 'link' type to 'navigate' for frontend compatibility
        type: (isNavigate ? 'navigate' : qa.type) as 'navigate' | 'filter' | 'action' | 'query',
        target: qa.target,
        // Determine category: link types are navigation, others are learn
        category: (isNavigate ? 'navigate' : 'learn') as 'learn' | 'navigate',
      };
    });

    return {
      message: processedResponse.message,
      suggestions: [], // No card-style suggestions, only quick action buttons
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
