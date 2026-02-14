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
  RuleGuidanceContext,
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
    const queryLower = query.toLowerCase();
    
    // Try to find relevant pages from knowledge base
    const searchResults = this.knowledgeBase.searchByUseCase(query);
    
    // Define comprehensive pattern matching
    const patterns: Array<{
      keywords: string[];
      response: string;
      pages: string[];
      intent: IntentCategory;
      followUp?: string[];
    }> = [
      // Competitor Analysis
      {
        keywords: ['competitor', 'competition', 'competing', 'rival', 'vs', 'versus', 'compare', 'benchmark'],
        response: "Great choice! SimilarWeb offers powerful competitive analysis tools. Here's what you can do:\n\n• **Website Performance** - Compare traffic & engagement metrics\n• **Marketing Channels** - See how competitors acquire traffic\n• **Similar Sites** - Find competitors you might not know about\n\nYou can compare up to 5 websites on most pages using the +Compare button.",
        pages: ['website-performance', 'marketing-channels', 'similar-sites'],
        intent: 'comparison',
        followUp: ['Which competitor would you like to analyze?', 'Want to compare marketing channels?'],
      },
      // Traffic Analysis
      {
        keywords: ['traffic', 'visits', 'visitors', 'how much traffic', 'traffic volume'],
        response: "For traffic analysis, I recommend checking out:\n\n• **Website Performance** - Get total visits, unique visitors, and engagement metrics\n• **Marketing Channels** - See traffic breakdown by source (organic, paid, social, etc.)\n• **Geography** - Understand where your traffic comes from by country",
        pages: ['website-performance', 'marketing-channels', 'geography'],
        intent: 'navigation',
        followUp: ['Want to see traffic by marketing channel?', 'Interested in geographic breakdown?'],
      },
      // Marketing Channels
      {
        keywords: ['channel', 'marketing channel', 'acquisition', 'source', 'organic', 'paid', 'social media traffic', 'direct traffic'],
        response: "The **Marketing Channels** page shows a complete breakdown of traffic sources:\n\n• Organic Search\n• Paid Search\n• Direct\n• Referrals\n• Social\n• Display Ads\n• Email\n\nYou can compare your channel mix against competitors!",
        pages: ['marketing-channels'],
        intent: 'navigation',
        followUp: ['Want to analyze a specific channel?', 'Need to compare against competitors?'],
      },
      // Keywords & SEO
      {
        keywords: ['keyword', 'seo', 'search term', 'organic search', 'ranking', 'serp'],
        response: "For keyword and SEO analysis, try these tools:\n\n• **Keyword Generator** - Discover new keyword ideas from a seed term\n• **Search Overview** - See top organic & paid keywords driving traffic\n• **Rank Tracker** - Monitor keyword ranking positions daily",
        pages: ['keyword-generator', 'search-overview', 'rank-tracker'],
        intent: 'navigation',
        followUp: ['Want to discover new keyword opportunities?', 'Need to track your rankings?'],
      },
      // Audience & Demographics
      {
        keywords: ['audience', 'demographic', 'age', 'gender', 'who visits', 'visitor profile', 'user profile'],
        response: "To understand your audience better:\n\n• **Demographics** - See age and gender distribution of visitors\n• **Audience Interests** - Discover what else your audience is interested in\n• **Geography** - Understand geographic distribution",
        pages: ['demographics', 'audience-interests', 'geography'],
        intent: 'navigation',
        followUp: ['Want to see demographic breakdown?', 'Interested in audience interests?'],
      },
      // Referrals & Partnerships
      {
        keywords: ['referral', 'referring', 'backlink', 'link', 'partnership', 'affiliate', 'who links'],
        response: "For referral and partnership analysis:\n\n• **Incoming Traffic** - See all sites sending traffic to you\n• **Outgoing Traffic** - See where visitors go when they leave\n• **Backlinks Overview** - Analyze your backlink profile",
        pages: ['incoming-traffic', 'outgoing-traffic', 'backlinks-overview'],
        intent: 'navigation',
        followUp: ['Want to find new partnership opportunities?', 'Need to analyze outgoing traffic?'],
      },
      // Market Analysis
      {
        keywords: ['market', 'industry', 'sector', 'market size', 'market share', 'market leader'],
        response: "For market and industry analysis:\n\n• **Market Overview** - Understand market size and trends\n• **Market Players** - See top companies in any industry\n• **Custom Industry** - Create your own market definition",
        pages: ['market-overview', 'market-players', 'custom-industry'],
        intent: 'navigation',
        followUp: ['Which industry would you like to analyze?', 'Want to see market leaders?'],
      },
      // Social Media
      {
        keywords: ['social', 'facebook', 'twitter', 'linkedin', 'youtube', 'instagram', 'tiktok', 'social network'],
        response: "For social media analysis:\n\n• **Social Overview** - See traffic from social networks\n• **Marketing Channels** - Compare social vs other channels\n\nYou can see which social platforms drive the most traffic and engagement!",
        pages: ['social-overview', 'marketing-channels'],
        intent: 'navigation',
        followUp: ['Want to see which social networks perform best?', 'Compare social traffic to other channels?'],
      },
      // Similar Sites
      {
        keywords: ['similar', 'like this', 'alternatives', 'related sites', 'similar websites'],
        response: "The **Similar Sites** page helps you discover:\n\n• Websites with similar audience\n• Potential competitors you might not know about\n• Sites ranked by similarity score",
        pages: ['similar-sites'],
        intent: 'navigation',
        followUp: ['Want to discover your closest competitors?', 'Need to find alternative sites?'],
      },
      // Content Analysis
      {
        keywords: ['content', 'page', 'popular page', 'landing page', 'blog', 'article'],
        response: "For content analysis:\n\n• **Website Content** - See most popular pages and subdomains\n• **Popular Pages** - Find top-performing content\n\nThis helps identify what content drives engagement!",
        pages: ['website-content'],
        intent: 'navigation',
        followUp: ['Want to see top performing pages?', 'Interested in content strategy?'],
      },
      // Advertising
      {
        keywords: ['ad', 'advertising', 'display', 'banner', 'ppc', 'paid search', 'ad network', 'creative'],
        response: "For advertising intelligence:\n\n• **Ad Intelligence** - See display ad creatives and campaigns\n• **Search Overview** - Analyze paid search keywords\n• **Marketing Channels** - Compare paid vs organic",
        pages: ['ad-intelligence', 'search-overview', 'marketing-channels'],
        intent: 'navigation',
        followUp: ['Want to see competitor ad creatives?', 'Analyze paid search strategy?'],
      },
      // AI / GenAI
      {
        keywords: ['ai', 'chatgpt', 'gemini', 'artificial intelligence', 'genai', 'llm', 'ai traffic'],
        response: "The **Gen AI Intelligence** page tracks:\n\n• Traffic from AI platforms (ChatGPT, Gemini, etc.)\n• Brand mentions in AI responses\n• AI-driven visibility trends\n\nThis is a new and growing traffic source!",
        pages: ['gen-ai-intelligence'],
        intent: 'navigation',
        followUp: ['Want to track AI-driven traffic?', 'See how AI mentions your brand?'],
      },
      // Conversion
      {
        keywords: ['conversion', 'convert', 'funnel', 'purchase', 'checkout', 'goal'],
        response: "For conversion analysis:\n\n• **Conversion Analysis** - Understand conversion funnel metrics\n• **Website Performance** - Track engagement that leads to conversion\n\nCompare conversion rates across competitors!",
        pages: ['conversion-analysis', 'website-performance'],
        intent: 'navigation',
        followUp: ['Want to analyze conversion funnels?', 'Compare conversion rates?'],
      },
      // Getting Started / New User
      {
        keywords: ['start', 'begin', 'new', 'first time', 'getting started', 'how to use', 'tutorial', 'learn'],
        response: "Welcome to SimilarWeb! Here's how to get started:\n\n1. **Search for a website** - Enter any domain in the search bar\n2. **Website Performance** - Start with an overview of traffic & engagement\n3. **Marketing Channels** - Understand where traffic comes from\n4. **Compare** - Add competitors using the +Compare button\n\nI'm here to help you along the way!",
        pages: ['website-performance', 'marketing-channels'],
        intent: 'navigation',
        followUp: ['Ready to analyze your first website?', 'Want me to explain any feature?'],
      },
      // Help & Capabilities
      {
        keywords: ['help', 'what can you', 'capabilities', 'features', 'what do you', 'how can you help'],
        response: "I'm your SimilarWeb assistant! I can help you:\n\n• **Navigate** - Find the right page for your analysis\n• **Explain** - Clarify metrics, features, and data\n• **Suggest** - Recommend next steps based on your goals\n• **Compare** - Help you benchmark against competitors\n\nJust tell me what you're trying to accomplish!",
        pages: [],
        intent: 'greeting',
        followUp: ['What would you like to analyze?', 'Need help with a specific feature?'],
      },
      // Segments
      {
        keywords: ['segment', 'portion', 'section', 'part of site', 'subdomain', 'folder'],
        response: "**Website Segments** let you analyze specific portions of a website:\n\n• Analyze specific subdomains or folders\n• Track performance of product categories\n• Compare segments across competitors\n\nGreat for detailed competitive analysis!",
        pages: ['website-segments'],
        intent: 'navigation',
        followUp: ['Want to create a segment?', 'Need to analyze a specific section?'],
      },
    ];

    // Find best matching pattern
    let bestMatch: typeof patterns[0] | null = null;
    let bestScore = 0;

    for (const pattern of patterns) {
      let score = 0;
      for (const keyword of pattern.keywords) {
        if (queryLower.includes(keyword)) {
          score += keyword.length; // Longer keyword matches score higher
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestMatch = pattern;
      }
    }

    // If we found a pattern match
    if (bestMatch && bestScore > 0) {
      return {
        intent: {
          category: bestMatch.intent,
          intent: bestMatch.intent,
          entities: {},
          confidence: Math.min(0.5 + bestScore / 20, 0.9),
        },
        responseText: bestMatch.response,
        suggestedPages: bestMatch.pages.length > 0 ? bestMatch.pages : undefined,
        followUpQuestions: bestMatch.followUp,
        confidence: Math.min(0.5 + bestScore / 20, 0.9),
        isFallback: true,
      };
    }

    // If search results found relevant pages
    if (searchResults.length > 0) {
      const topResults = searchResults.slice(0, 3);
      const pageNames = topResults.map(r => `• **${r.page.name}** - ${r.page.valueProposition?.[0] || r.page.description}`).join('\n');
      
      return {
        intent: {
          category: 'navigation',
          intent: 'search_result',
          entities: {},
          confidence: Math.min(0.4 + topResults[0].score / 10, 0.8),
        },
        responseText: `Based on your question, these pages might help:\n\n${pageNames}\n\nWould you like to know more about any of these?`,
        suggestedPages: topResults.map(r => r.page.id),
        followUpQuestions: [
          `Tell me more about ${topResults[0].page.name}`,
          "What else can I analyze?",
        ],
        confidence: Math.min(0.4 + topResults[0].score / 10, 0.8),
        isFallback: true,
      };
    }

    // Final fallback with helpful suggestions
    return {
      intent: {
        category: 'unknown',
        intent: 'unclear',
        entities: {},
        confidence: 0.2,
      },
      responseText: "I'd love to help! Could you tell me more about what you're trying to accomplish? For example:\n\n• **Analyze competitors** - Compare your site against others\n• **Understand traffic** - See where visitors come from\n• **Find keywords** - Discover SEO opportunities\n• **Research markets** - Analyze industry trends",
      suggestedPages: ['website-performance', 'marketing-channels', 'keyword-generator'],
      followUpQuestions: [
        "I want to analyze my competitors",
        "Show me traffic sources",
        "Help me find keywords",
      ],
      confidence: 0.2,
      isFallback: true,
    };
  }

  /**
   * Interpret a query with rule-based guidance
   * This method combines rule strategy with LLM natural language generation
   */
  async interpretWithGuidance(
    query: string,
    context: UserContext,
    sessionSummary: SessionSummary | null,
    ruleGuidance?: RuleGuidanceContext
  ): Promise<LLMResponse> {
    // If no LLM available, use fallback
    if (!this.openai) {
      // If we have rule guidance, use its fallback message
      if (ruleGuidance) {
        return {
          intent: {
            category: 'navigation',
            intent: ruleGuidance.userGoal,
            entities: {},
            confidence: 0.8,
          },
          responseText: ruleGuidance.fallbackMessage,
          suggestedPages: ruleGuidance.suggestedPages,
          followUpQuestions: [],
          confidence: 0.8,
          isFallback: true,
        };
      }
      return this.getFallbackResponse(query);
    }

    try {
      // Build the request with guidance
      const request = this.buildRequest(query, context, sessionSummary);
      request.ruleGuidance = ruleGuidance;
      
      // Call LLM with guidance-aware prompt
      const systemPrompt = ruleGuidance 
        ? this.getGuidedSystemPrompt(ruleGuidance)
        : this.getSystemPrompt();

      const completion = await this.openai.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: this.formatGuidedUserPrompt(request, ruleGuidance) },
        ],
        temperature: 0.7,
        max_tokens: 600,
        response_format: { type: 'json_object' },
      });

      const responseContent = completion.choices[0]?.message?.content;
      if (!responseContent) {
        return ruleGuidance 
          ? { ...this.getFallbackResponse(query), responseText: ruleGuidance.fallbackMessage, suggestedPages: ruleGuidance.suggestedPages }
          : this.getFallbackResponse(query);
      }

      // Parse response
      const parsed = JSON.parse(responseContent);
      const response = this.parseResponse(parsed);
      
      // Ensure rule-suggested pages are included
      if (ruleGuidance && ruleGuidance.suggestedPages.length > 0) {
        const existingPages = new Set(response.suggestedPages || []);
        const combinedPages = [...(response.suggestedPages || [])];
        for (const pageId of ruleGuidance.suggestedPages) {
          if (!existingPages.has(pageId)) {
            combinedPages.push(pageId);
          }
        }
        response.suggestedPages = combinedPages;
      }
      
      return response;
      
    } catch (error) {
      console.error('LLM error:', error);
      if (ruleGuidance) {
        return {
          intent: {
            category: 'navigation',
            intent: ruleGuidance.userGoal,
            entities: {},
            confidence: 0.7,
          },
          responseText: ruleGuidance.fallbackMessage,
          suggestedPages: ruleGuidance.suggestedPages,
          followUpQuestions: [],
          confidence: 0.7,
          isFallback: true,
        };
      }
      return this.getFallbackResponse(query);
    }
  }

  /**
   * Get system prompt with rule guidance
   */
  private getGuidedSystemPrompt(guidance: RuleGuidanceContext): string {
    return `You are a helpful SimilarWeb platform assistant. Your role is to help users navigate the platform and find the insights they need.

CURRENT GUIDANCE:
- User's Goal: ${guidance.userGoal}
- Your Goal: ${guidance.agentGoal}
- Key Points to Communicate: ${guidance.keyPoints.join(', ') || 'None specified'}
- Tone: ${guidance.tone}
- Suggested Pages: ${guidance.suggestedPages.join(', ')}

IMPORTANT GUIDELINES:
1. Be ${guidance.tone} in your response
2. Focus on helping the user achieve: ${guidance.userGoal}
3. Guide them towards the suggested pages when relevant
4. Use markdown formatting for emphasis
5. Be concise but informative
6. Include specific page recommendations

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
   * Format user prompt with guidance context
   */
  private formatGuidedUserPrompt(request: LLMRequest, guidance?: RuleGuidanceContext): string {
    let prompt = `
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
${request.availablePages.map(p => `- ${p.id}: ${p.name} - ${p.description}`).join('\n')}`;

    if (guidance) {
      prompt += `

GUIDANCE FOR THIS QUERY:
- The user appears to want: ${guidance.userGoal}
- You should help them by: ${guidance.agentGoal}
- Recommend these pages: ${guidance.suggestedPages.join(', ')}
${guidance.keyPoints.length > 0 ? `- Key points to mention: ${guidance.keyPoints.join(', ')}` : ''}`;
    }

    prompt += `

Based on the user's query, context, and guidance, provide a helpful response.`;

    return prompt;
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
