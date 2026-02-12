/**
 * LLM Connector
 * 
 * Handles complex queries using LLM for intent interpretation
 * and natural language response generation.
 */

import OpenAI from 'openai';
import {
  LLMRequest,
  LLMResponse,
  InterpretedIntent,
  IntentCategory,
  PageContext,
  SessionContext,
  PageSummary,
} from './types';
import { KnowledgeBase } from '../knowledge/loader';
import { UserContext } from '../context/types';
import { SessionSummary } from '../session/types';

// =============================================================================
// LLM Connector Class
// =============================================================================

export class LLMConnector {
  private openai: OpenAI | null = null;
  private knowledgeBase: KnowledgeBase;
  private model: string = 'gpt-4o-mini';

  constructor(knowledgeBase: KnowledgeBase, apiKey?: string) {
    this.knowledgeBase = knowledgeBase;
    
    if (apiKey) {
      this.openai = new OpenAI({ apiKey });
    }
  }

  /**
   * Check if LLM is available
   */
  isAvailable(): boolean {
    return this.openai !== null;
  }

  /**
   * Interpret a user query and generate response
   */
  async interpret(
    query: string,
    context: UserContext,
    sessionSummary: SessionSummary | null
  ): Promise<LLMResponse> {
    // If no LLM available, return fallback
    if (!this.openai) {
      return this.getFallbackResponse(query);
    }

    try {
      // Build the request
      const request = this.buildRequest(query, context, sessionSummary);
      
      // Call LLM
      const completion = await this.openai.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: this.getSystemPrompt() },
          { role: 'user', content: this.formatUserPrompt(request) },
        ],
        temperature: 0.7,
        max_tokens: 500,
        response_format: { type: 'json_object' },
      });

      const responseContent = completion.choices[0]?.message?.content;
      if (!responseContent) {
        return this.getFallbackResponse(query);
      }

      // Parse response
      const parsed = JSON.parse(responseContent);
      return this.parseResponse(parsed);
      
    } catch (error) {
      console.error('LLM error:', error);
      return this.getFallbackResponse(query);
    }
  }

  /**
   * Build LLM request from context
   */
  private buildRequest(
    query: string,
    context: UserContext,
    sessionSummary: SessionSummary | null
  ): LLMRequest {
    // Get current page info
    const currentPage = this.knowledgeBase.getPage(context.currentPageId);
    
    const pageContext: PageContext = currentPage ? {
      pageId: currentPage.id,
      pageName: currentPage.name,
      description: currentPage.description,
      actions: currentPage.actions || [],
      filters: context.filters as Record<string, unknown>,
      glossaryTerms: currentPage.glossary || [],
    } : {
      pageId: 'unknown',
      pageName: 'Unknown Page',
      description: '',
      actions: [],
      filters: {},
      glossaryTerms: [],
    };

    const sessionContext: SessionContext = sessionSummary ? {
      visitedPages: sessionSummary.uniquePagesVisited,
      conversationTurns: sessionSummary.conversationTurns,
      activeGoals: sessionSummary.currentGoals,
      recentTopics: sessionSummary.mainTopics,
    } : {
      visitedPages: [],
      conversationTurns: 0,
      activeGoals: [],
      recentTopics: [],
    };

    // Get available pages (filtered by claims)
    const accessiblePages = this.knowledgeBase.getAccessiblePages(context.userClaims);
    const availablePages: PageSummary[] = accessiblePages.slice(0, 20).map(page => ({
      id: page.id,
      name: page.name,
      description: page.description,
      useCases: page.useCases.slice(0, 3),
      path: page.path,
    }));

    return {
      query,
      pageContext,
      sessionSummary: sessionContext,
      availablePages,
    };
  }

  /**
   * Get system prompt
   */
  private getSystemPrompt(): string {
    return `You are a helpful SimilarWeb platform assistant. Your role is to help users navigate the platform and find the insights they need.

IMPORTANT GUIDELINES:
1. Be concise and helpful
2. Always suggest specific pages when relevant
3. Explain metrics and features when asked
4. Remember the user's current context
5. Avoid suggesting pages the user has already visited unless they ask
6. Use markdown formatting for emphasis

RESPONSE FORMAT (JSON):
{
  "intent": {
    "category": "navigation|explanation|comparison|action|troubleshooting|recommendation|greeting|unknown",
    "intent": "specific intent description",
    "entities": {"key": "value"},
    "confidence": 0.0-1.0
  },
  "responseText": "Your response to the user (use markdown)",
  "suggestedPages": ["page-id-1", "page-id-2"],
  "suggestedActions": ["action description"],
  "followUpQuestions": ["question 1?", "question 2?"],
  "confidence": 0.0-1.0
}`;
  }

  /**
   * Format user prompt with context
   */
  private formatUserPrompt(request: LLMRequest): string {
    return `
USER QUERY: "${request.query}"

CURRENT PAGE:
- Name: ${request.pageContext.pageName}
- Description: ${request.pageContext.description}
- Available actions: ${request.pageContext.actions.join(', ')}

SESSION CONTEXT:
- Pages visited: ${request.sessionSummary.visitedPages.join(', ') || 'None yet'}
- Conversation turns: ${request.sessionSummary.conversationTurns}
- User goals: ${request.sessionSummary.activeGoals.join(', ') || 'Not yet determined'}

AVAILABLE PAGES:
${request.availablePages.map(p => `- ${p.id}: ${p.name} - ${p.description}`).join('\n')}

Based on the user's query and context, provide a helpful response.`;
  }

  /**
   * Parse LLM response
   */
  private parseResponse(parsed: Record<string, unknown>): LLMResponse {
    const intent = parsed.intent as InterpretedIntent | undefined;
    
    return {
      intent: intent || {
        category: 'unknown',
        intent: 'unknown',
        entities: {},
        confidence: 0.5,
      },
      responseText: (parsed.responseText as string) || "I'm not sure how to help with that. Could you rephrase your question?",
      suggestedPages: parsed.suggestedPages as string[] | undefined,
      suggestedActions: parsed.suggestedActions as string[] | undefined,
      followUpQuestions: parsed.followUpQuestions as string[] | undefined,
      confidence: (parsed.confidence as number) || 0.7,
      isFallback: false,
    };
  }

  /**
   * Get fallback response when LLM is unavailable
   */
  private getFallbackResponse(query: string): LLMResponse {
    // Try to match some basic patterns
    const queryLower = query.toLowerCase();
    
    let responseText = "I'm not sure I understand. Could you try rephrasing your question?";
    let suggestedPages: string[] | undefined;
    const intent: InterpretedIntent = {
      category: 'unknown',
      intent: 'unknown',
      entities: {},
      confidence: 0.3,
    };

    // Basic pattern matching as fallback
    if (queryLower.includes('traffic') || queryLower.includes('channel')) {
      responseText = "It sounds like you're interested in traffic analysis. You might find the Marketing Channels page helpful!";
      suggestedPages = ['marketing-channels'];
      intent.category = 'navigation';
    } else if (queryLower.includes('keyword')) {
      responseText = "For keyword research, check out the Keyword Generator tool!";
      suggestedPages = ['keyword-generator'];
      intent.category = 'navigation';
    } else if (queryLower.includes('referral') || queryLower.includes('backlink')) {
      responseText = "For referral analysis, the Incoming Traffic page shows all sites linking to you!";
      suggestedPages = ['incoming-traffic'];
      intent.category = 'navigation';
    } else if (queryLower.includes('help') || queryLower.includes('what can you')) {
      responseText = "I can help you navigate SimilarWeb, explain features, and suggest where to find specific insights. Just ask me anything!";
      intent.category = 'greeting';
    }

    return {
      intent,
      responseText,
      suggestedPages,
      followUpQuestions: [
        "Would you like to analyze traffic sources?",
        "Need help finding specific insights?",
      ],
      confidence: 0.3,
      isFallback: true,
    };
  }

  /**
   * Generate a proactive greeting
   */
  async generateGreeting(
    context: UserContext,
    isFirstVisit: boolean
  ): Promise<string> {
    const currentPage = this.knowledgeBase.getPage(context.currentPageId);
    
    if (!currentPage) {
      return "Hi! I'm here to help you navigate SimilarWeb. What would you like to explore today?";
    }

    if (isFirstVisit) {
      return `Welcome to **${currentPage.name}**! ${currentPage.valueProposition[0] || currentPage.description}\n\nI'm here to help you get the most out of this page. What would you like to know?`;
    }

    return `You're back on **${currentPage.name}**. How can I help you today?`;
  }
}
