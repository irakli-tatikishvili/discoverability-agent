/**
 * Rule Engine
 * 
 * Fast pattern matching for common user queries.
 * Provides deterministic responses without needing LLM calls.
 */

import { Rule, RuleMatchResult, ProcessedRuleResponse, QuickAction } from './types';
import { UserContext } from '../context/types';
import { SessionMemory } from '../session/types';
import { KnowledgeBase } from '../knowledge/loader';

// =============================================================================
// Rule Engine Class
// =============================================================================

export class RuleEngine {
  private rules: Rule[] = [];
  private knowledgeBase: KnowledgeBase;

  constructor(knowledgeBase: KnowledgeBase) {
    this.knowledgeBase = knowledgeBase;
    this.loadDefaultRules();
  }

  /**
   * Load default navigation and explanation rules
   */
  private loadDefaultRules(): void {
    this.rules = [
      // =========================================================================
      // Navigation Rules
      // =========================================================================
      {
        id: 'nav-referral',
        name: 'Navigate to Referral Traffic',
        patterns: [
          'referral',
          'referring',
          'backlink',
          'incoming traffic',
          'who.*linking',
          'where.*traffic.*coming.*from',
          'partnership.*opportunit',
        ],
        action: 'navigate',
        response: {
          message: "I can help you analyze referral traffic! The **Incoming Traffic** page shows all websites sending traffic to you and your competitors.",
          pageLink: 'incoming-traffic',
          quickActions: [
            { label: 'Go to Incoming Traffic', type: 'link', target: 'incoming-traffic' },
          ],
        },
        priority: 80,
        enabled: true,
        tags: ['navigation', 'referral'],
      },
      {
        id: 'nav-marketing-channels',
        name: 'Navigate to Marketing Channels',
        patterns: [
          'marketing channel',
          'traffic source',
          'where.*traffic.*from',
          'channel.*mix',
          'organic.*paid',
          'direct.*traffic',
          'seo.*sem',
          'acquisition.*channel',
        ],
        action: 'navigate',
        response: {
          message: "The **Marketing Channels** page gives you a complete breakdown of all traffic sources - organic, paid, direct, social, and more!",
          pageLink: 'marketing-channels',
          quickActions: [
            { label: 'Go to Marketing Channels', type: 'link', target: 'marketing-channels' },
          ],
        },
        priority: 80,
        enabled: true,
        tags: ['navigation', 'traffic'],
      },
      {
        id: 'nav-keyword-generator',
        name: 'Navigate to Keyword Generator',
        patterns: [
          'keyword.*idea',
          'keyword.*generat',
          'find.*keyword',
          'discover.*keyword',
          'seed.*keyword',
          'what.*keyword.*target',
          'seo.*keyword',
          'ppc.*keyword',
          'content.*idea',
        ],
        action: 'navigate',
        response: {
          message: "The **Keyword Generator** can help you discover thousands of keyword ideas! Just enter a seed keyword and explore phrase-match, related, trending, and question keywords.",
          pageLink: 'keyword-generator',
          quickActions: [
            { label: 'Go to Keyword Generator', type: 'link', target: 'keyword-generator' },
          ],
        },
        priority: 80,
        enabled: true,
        tags: ['navigation', 'keywords'],
      },

      // =========================================================================
      // Explanation Rules
      // =========================================================================
      {
        id: 'explain-referral-traffic',
        name: 'Explain Referral Traffic',
        patterns: [
          'what.*referral.*traffic',
          'what.*is.*referral',
          'define.*referral',
          'meaning.*referral',
        ],
        action: 'define',
        response: {
          message: "**Referral Traffic** is website traffic coming from other sites - including affiliates, links, content partners, direct media buying, and news coverage. Any site sending traffic to competitors but not to you represents a potential partnership opportunity!",
          term: 'Referral Traffic',
        },
        priority: 70,
        enabled: true,
        tags: ['explanation', 'definition'],
      },
      {
        id: 'explain-bounce-rate',
        name: 'Explain Bounce Rate',
        patterns: [
          'what.*bounce.*rate',
          'define.*bounce',
          'meaning.*bounce',
          'bounce.*rate.*mean',
        ],
        action: 'define',
        response: {
          message: "**Bounce Rate** is the percentage of visitors who enter a site and leave after viewing only one page. A high bounce rate may indicate that visitors aren't finding what they're looking for, or that the landing page isn't engaging enough.",
          term: 'Bounce Rate',
        },
        priority: 70,
        enabled: true,
        tags: ['explanation', 'definition'],
      },
      {
        id: 'explain-zero-click',
        name: 'Explain Zero-click',
        patterns: [
          'what.*zero.*click',
          'zero.*click.*mean',
          'define.*zero.*click',
        ],
        action: 'define',
        response: {
          message: "**Zero-click queries** are searches where users find their answer directly on the search results page (SERP) without clicking through to any website. This often happens with featured snippets, knowledge panels, or direct answers. High zero-click rates mean less organic traffic opportunity for that keyword.",
          term: 'Zero-click',
        },
        priority: 70,
        enabled: true,
        tags: ['explanation', 'definition'],
      },
      {
        id: 'explain-genai',
        name: 'Explain GenAI Traffic',
        patterns: [
          'what.*genai',
          'genai.*traffic',
          'ai.*traffic',
          'chatgpt.*traffic',
          'gemini.*traffic',
        ],
        action: 'define',
        response: {
          message: "**GenAI Traffic** is a new marketing channel that tracks visits and clicks coming from AI domains like ChatGPT, Gemini, and other generative AI platforms. This helps you understand how AI is driving traffic to websites!",
          term: 'GenAI',
        },
        priority: 70,
        enabled: true,
        tags: ['explanation', 'definition'],
      },

      // =========================================================================
      // Comparison Rules
      // =========================================================================
      {
        id: 'compare-competitors',
        name: 'Compare Competitors',
        patterns: [
          'compare.*competitor',
          'competitor.*comparison',
          'how.*compare.*to',
          'benchmark.*against',
          'vs.*competitor',
        ],
        action: 'suggest',
        response: {
          message: "You can compare up to 5 websites on most analysis pages! Click **+Compare** to add competitor domains. Here are some pages great for competitive analysis:",
          pageLinks: ['marketing-channels', 'incoming-traffic'],
          quickActions: [
            { label: 'Marketing Channels', type: 'link', target: 'marketing-channels' },
            { label: 'Incoming Traffic', type: 'link', target: 'incoming-traffic' },
          ],
        },
        priority: 75,
        enabled: true,
        tags: ['comparison', 'competitive'],
      },

      // =========================================================================
      // Action Rules
      // =========================================================================
      {
        id: 'action-export',
        name: 'Export Data',
        patterns: [
          'export.*data',
          'download.*data',
          'how.*export',
          'can.*i.*export',
          'get.*csv',
          'get.*excel',
        ],
        action: 'tip',
        response: {
          message: "Most data tables have an **Export** button in the top-right corner. You can export to CSV or Excel format. Look for the download icon or 'Export' button above any data table.",
        },
        priority: 60,
        enabled: true,
        tags: ['action', 'export'],
      },
      {
        id: 'action-filter-country',
        name: 'Filter by Country',
        patterns: [
          'filter.*country',
          'change.*country',
          'different.*country',
          'specific.*country',
          'country.*filter',
        ],
        action: 'tip',
        response: {
          message: "You can filter by country using the **Country** dropdown in the top-right filters area. This lets you focus your analysis on specific geographic markets.",
        },
        priority: 60,
        enabled: true,
        tags: ['action', 'filter'],
      },

      // =========================================================================
      // Recommendation Rules
      // =========================================================================
      {
        id: 'recommend-next',
        name: 'What Should I Do Next',
        patterns: [
          'what.*should.*do.*next',
          'what.*next',
          'where.*should.*go',
          'recommend',
          'suggest.*page',
          'what.*else.*can.*i',
        ],
        action: 'suggest',
        response: {
          message: "Based on your current analysis, here are some recommended next steps:",
          followUpQuestions: [
            "Would you like to analyze your traffic sources?",
            "Want to discover keyword opportunities?",
            "Need to compare against competitors?",
          ],
        },
        priority: 50,
        enabled: true,
        tags: ['recommendation'],
      },

      // =========================================================================
      // Greeting Rules
      // =========================================================================
      {
        id: 'greeting',
        name: 'Greeting Response',
        patterns: [
          '^hi$',
          '^hello$',
          '^hey$',
          '^hi there',
          '^hello there',
        ],
        action: 'suggest',
        response: {
          message: "Hi! I'm here to help you navigate SimilarWeb and find the insights you need. What would you like to explore today?",
          followUpQuestions: [
            "Analyze where your traffic comes from?",
            "Discover new keyword opportunities?",
            "Compare your performance to competitors?",
          ],
        },
        priority: 90,
        enabled: true,
        tags: ['greeting'],
      },
      {
        id: 'help',
        name: 'Help Request',
        patterns: [
          'help',
          'what.*can.*you.*do',
          'how.*can.*you.*help',
          'what.*are.*you',
        ],
        action: 'explain',
        response: {
          message: "I'm your SimilarWeb assistant! I can help you:\n\n• **Navigate** to the right page for your analysis\n• **Explain** metrics and features\n• **Suggest** next steps based on your goals\n• **Answer** questions about the data you're seeing\n\nJust ask me anything!",
        },
        priority: 90,
        enabled: true,
        tags: ['help'],
      },
    ];

    // Sort by priority
    this.rules.sort((a, b) => b.priority - a.priority);
  }

  /**
   * Add a custom rule
   */
  addRule(rule: Rule): void {
    this.rules.push(rule);
    this.rules.sort((a, b) => b.priority - a.priority);
  }

  /**
   * Match a query against rules
   */
  match(
    query: string,
    context: UserContext,
    session: SessionMemory
  ): RuleMatchResult | null {
    const normalizedQuery = query.toLowerCase().trim();

    for (const rule of this.rules) {
      if (!rule.enabled) continue;

      // Check context requirements
      if (!this.checkContext(rule, context, session)) {
        continue;
      }

      // Check pattern match
      const matchResult = this.matchPatterns(normalizedQuery, rule.patterns);
      if (matchResult.matched) {
        // Process response
        const processedResponse = this.processResponse(rule, context, matchResult.entities);
        
        return {
          rule,
          confidence: matchResult.confidence,
          extractedEntities: matchResult.entities,
          processedResponse,
        };
      }
    }

    return null;
  }

  /**
   * Check if context requirements are met
   */
  private checkContext(
    rule: Rule,
    context: UserContext,
    session: SessionMemory
  ): boolean {
    const req = rule.requiredContext;
    if (!req) return true;

    // Check page ID
    if (req.pageId) {
      const allowedPages = Array.isArray(req.pageId) ? req.pageId : [req.pageId];
      if (!allowedPages.includes(context.currentPageId)) {
        return false;
      }
    }

    // Check claims
    if (req.requiredClaims) {
      for (const claim of req.requiredClaims) {
        if (!context.userClaims.includes(claim)) {
          return false;
        }
      }
    }

    // Check visited pages
    if (req.visitedPages) {
      const visitedIds = session.visitedPages.map(v => v.pageId);
      for (const pageId of req.visitedPages) {
        if (!visitedIds.includes(pageId)) {
          return false;
        }
      }
    }

    // Check not visited pages
    if (req.notVisitedPages) {
      const visitedIds = session.visitedPages.map(v => v.pageId);
      for (const pageId of req.notVisitedPages) {
        if (visitedIds.includes(pageId)) {
          return false;
        }
      }
    }

    return true;
  }

  /**
   * Match patterns against query
   */
  private matchPatterns(
    query: string,
    patterns: string[]
  ): { matched: boolean; confidence: number; entities: Record<string, string> } {
    let bestConfidence = 0;
    const entities: Record<string, string> = {};

    for (const pattern of patterns) {
      try {
        const regex = new RegExp(pattern, 'i');
        const match = query.match(regex);
        
        if (match) {
          // Calculate confidence based on match coverage
          const coverage = match[0].length / query.length;
          const confidence = Math.min(0.5 + coverage * 0.5, 1);
          
          if (confidence > bestConfidence) {
            bestConfidence = confidence;
          }

          // Extract named groups if any
          if (match.groups) {
            Object.assign(entities, match.groups);
          }
        }
      } catch {
        // If pattern is not valid regex, do simple includes check
        if (query.includes(pattern.toLowerCase())) {
          const coverage = pattern.length / query.length;
          const confidence = Math.min(0.4 + coverage * 0.4, 0.8);
          
          if (confidence > bestConfidence) {
            bestConfidence = confidence;
          }
        }
      }
    }

    return {
      matched: bestConfidence > 0,
      confidence: bestConfidence,
      entities,
    };
  }

  /**
   * Process response template
   */
  private processResponse(
    rule: Rule,
    context: UserContext,
    entities: Record<string, string>
  ): ProcessedRuleResponse {
    let message = rule.response.message;

    // Replace placeholders
    message = message.replace(/\{(\w+)\}/g, (match, key) => {
      if (entities[key]) return entities[key];
      if (key === 'domain' && context.analyzedDomain) return context.analyzedDomain;
      if (key === 'currentPage') return context.currentPageId;
      return match;
    });

    const processed: ProcessedRuleResponse = {
      message,
      quickActions: rule.response.quickActions,
      followUpQuestions: rule.response.followUpQuestions,
    };

    // Resolve page links
    const pageIds = rule.response.pageLink
      ? [rule.response.pageLink]
      : rule.response.pageLinks || [];

    if (pageIds.length > 0) {
      processed.suggestedPages = pageIds
        .map(id => {
          const page = this.knowledgeBase.getPage(id);
          if (!page) return null;
          return {
            id: page.id,
            name: page.name,
            path: page.path,
            reason: page.valueProposition[0] || '',
          };
        })
        .filter(Boolean) as ProcessedRuleResponse['suggestedPages'];
    }

    return processed;
  }

  /**
   * Get all rules (for debugging/admin)
   */
  getAllRules(): Rule[] {
    return this.rules;
  }
}
