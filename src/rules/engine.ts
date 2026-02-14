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
        guidance: {
          userGoal: 'Understand traffic acquisition mix',
          agentGoal: 'Show the strategic value of marketing channel breakdown',
          keyPoints: [
            'Six main channels: Direct, Organic Search, Paid Search, Referrals, Social, Display',
            'Compare channel performance vs competitors',
            'Identify growth opportunities in underutilized channels',
          ],
          tone: 'educational',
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
        guidance: {
          userGoal: 'Find keyword opportunities for SEO/PPC',
          agentGoal: 'Guide user to discover high-value keywords using generator',
          keyPoints: [
            'Start with a seed keyword',
            'Explore phrase-match, related, trending, and question keywords',
            'Filter by volume, difficulty, CPC',
            'Export keywords for campaigns',
          ],
          tone: 'helpful',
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
      {
        id: 'analyze-competitors',
        name: 'Analyze Competitors',
        patterns: [
          'analyz.*competitor',
          'competitor.*analysis',
          'competitive.*analysis',
          'competitor.*intel',
          'spy.*on.*competitor',
          'want.*analyz.*competitor',
          'i.*want.*to.*analyz.*compet',
          'need.*analyz.*competitor',
          'how.*analyz.*competitor',
          'compet.*landscape',
          'compet.*research',
        ],
        action: 'suggest',
        response: {
          message: "Great choice! SimilarWeb is perfect for competitive analysis. Here's what you can do:\n\n• **Website Performance** - Compare traffic & engagement metrics\n• **Marketing Channels** - See how competitors acquire traffic\n• **Similar Sites** - Find competitors you might not know about\n• **Search Overview** - Compare organic & paid keyword strategies\n\nStart by entering a competitor's domain in the search bar!",
          pageLinks: ['website-performance', 'marketing-channels', 'similar-sites'],
          quickActions: [
            { label: 'Website Performance', type: 'link', target: 'website-performance' },
            { label: 'Find Similar Sites', type: 'link', target: 'similar-sites' },
          ],
          followUpQuestions: [
            "Which competitor would you like to analyze?",
            "Want to compare marketing channels?",
            "Find similar sites to benchmark against?",
          ],
        },
        guidance: {
          userGoal: 'Understand and analyze competitors',
          agentGoal: 'Guide user to competitive analysis tools and help them compare websites',
          keyPoints: [
            'Can compare up to 5 websites side by side',
            'Website Performance shows traffic and engagement',
            'Marketing Channels reveals acquisition strategies',
            'Similar Sites helps discover unknown competitors',
          ],
          tone: 'enthusiastic',
          proactiveSuggestions: true,
        },
        priority: 85,
        enabled: true,
        tags: ['comparison', 'competitive'],
      },

      // =========================================================================
      // Audience & Demographics Rules
      // =========================================================================
      {
        id: 'nav-demographics',
        name: 'Navigate to Demographics',
        patterns: [
          'demograph',
          'age.*gender',
          'gender.*age',
          'who.*visit',
          'visitor.*profile',
          'audience.*profile',
          'user.*demograph',
        ],
        action: 'navigate',
        response: {
          message: "The **Demographics** page shows you the age and gender breakdown of website visitors. Great for understanding your audience composition!",
          pageLink: 'demographics',
          quickActions: [
            { label: 'Go to Demographics', type: 'link', target: 'demographics' },
          ],
        },
        priority: 80,
        enabled: true,
        tags: ['navigation', 'audience'],
      },
      {
        id: 'nav-audience-interests',
        name: 'Navigate to Audience Interests',
        patterns: [
          'audience.*interest',
          'interest.*audience',
          'what.*interest',
          'cross.*visit',
          'also.*visit',
          'affinity',
        ],
        action: 'navigate',
        response: {
          message: "The **Audience Interests** page reveals what else your visitors are interested in - showing other sites and categories they engage with!",
          pageLink: 'audience-interests',
          quickActions: [
            { label: 'Go to Audience Interests', type: 'link', target: 'audience-interests' },
          ],
        },
        priority: 80,
        enabled: true,
        tags: ['navigation', 'audience'],
      },

      // =========================================================================
      // Market Analysis Rules
      // =========================================================================
      {
        id: 'nav-market-overview',
        name: 'Navigate to Market Overview',
        patterns: [
          'market.*overview',
          'industry.*overview',
          'market.*size',
          'market.*trend',
          'industry.*trend',
          'market.*analysis',
          'industry.*analysis',
        ],
        action: 'navigate',
        response: {
          message: "The **Market Overview** page gives you insights into any industry - including market size, growth trends, and key players!",
          pageLink: 'market-overview',
          quickActions: [
            { label: 'Go to Market Overview', type: 'link', target: 'market-overview' },
          ],
        },
        priority: 80,
        enabled: true,
        tags: ['navigation', 'market'],
      },
      {
        id: 'nav-market-players',
        name: 'Navigate to Market Players',
        patterns: [
          'market.*player',
          'industry.*leader',
          'top.*site.*in',
          'market.*leader',
          'who.*lead.*market',
          'biggest.*player',
        ],
        action: 'navigate',
        response: {
          message: "The **Market Players** page shows you the top websites in any industry, ranked by traffic share and growth!",
          pageLink: 'market-players',
          quickActions: [
            { label: 'Go to Market Players', type: 'link', target: 'market-players' },
          ],
        },
        priority: 80,
        enabled: true,
        tags: ['navigation', 'market'],
      },

      // =========================================================================
      // Similar Sites Rules
      // =========================================================================
      {
        id: 'nav-similar-sites',
        name: 'Navigate to Similar Sites',
        patterns: [
          'similar.*site',
          'find.*competitor',
          'discover.*competitor',
          'who.*competitor',
          'alternative.*site',
          'related.*site',
          'sites.*like',
        ],
        action: 'navigate',
        response: {
          message: "The **Similar Sites** page helps you discover websites with overlapping audiences - great for finding competitors and potential partners!",
          pageLink: 'similar-sites',
          quickActions: [
            { label: 'Go to Similar Sites', type: 'link', target: 'similar-sites' },
          ],
        },
        priority: 80,
        enabled: true,
        tags: ['navigation', 'discovery'],
      },

      // =========================================================================
      // Website Performance Rules
      // =========================================================================
      {
        id: 'nav-website-performance',
        name: 'Navigate to Website Performance',
        patterns: [
          'website.*performance',
          'traffic.*overview',
          'engagement.*metric',
          'visits.*metric',
          'how.*much.*traffic',
          'total.*visit',
          'unique.*visitor',
          'website.*analysis',
          'site.*performance',
          'overview',
        ],
        action: 'navigate',
        response: {
          message: "The **Website Performance** page gives you an at-a-glance view of any website's traffic and engagement - perfect for quick competitive analysis!",
          pageLink: 'website-performance',
          quickActions: [
            { label: 'Go to Website Performance', type: 'link', target: 'website-performance' },
          ],
        },
        priority: 78,
        enabled: true,
        tags: ['navigation', 'traffic'],
      },

      // =========================================================================
      // Search & SEO Rules
      // =========================================================================
      {
        id: 'nav-search-overview',
        name: 'Navigate to Search Overview',
        patterns: [
          'search.*overview',
          'organic.*keyword',
          'paid.*keyword',
          'seo.*overview',
          'search.*traffic',
          'google.*traffic',
        ],
        action: 'navigate',
        response: {
          message: "The **Search Overview** page shows you all organic and paid keywords driving traffic to any website!",
          pageLink: 'search-overview',
          quickActions: [
            { label: 'Go to Search Overview', type: 'link', target: 'search-overview' },
          ],
        },
        priority: 80,
        enabled: true,
        tags: ['navigation', 'search'],
      },
      {
        id: 'nav-rank-tracker',
        name: 'Navigate to Rank Tracker',
        patterns: [
          'rank.*track',
          'track.*rank',
          'ranking.*position',
          'monitor.*rank',
          'serp.*track',
          'daily.*rank',
        ],
        action: 'navigate',
        response: {
          message: "The **Rank Tracker** lets you monitor daily keyword ranking positions for any domain - great for tracking SEO performance over time!",
          pageLink: 'rank-tracker',
          quickActions: [
            { label: 'Go to Rank Tracker', type: 'link', target: 'rank-tracker' },
          ],
        },
        priority: 80,
        enabled: true,
        tags: ['navigation', 'search'],
      },

      // =========================================================================
      // Social Media Rules
      // =========================================================================
      {
        id: 'nav-social',
        name: 'Navigate to Social',
        patterns: [
          'social.*media',
          'social.*traffic',
          'facebook.*traffic',
          'twitter.*traffic',
          'linkedin.*traffic',
          'youtube.*traffic',
          'instagram',
          'tiktok',
        ],
        action: 'navigate',
        response: {
          message: "The **Social Overview** page shows you traffic from social networks - see which platforms drive the most visits!",
          pageLink: 'social-overview',
          quickActions: [
            { label: 'Go to Social Overview', type: 'link', target: 'social-overview' },
          ],
        },
        priority: 80,
        enabled: true,
        tags: ['navigation', 'social'],
      },

      // =========================================================================
      // Geography Rules
      // =========================================================================
      {
        id: 'nav-geography',
        name: 'Navigate to Geography',
        patterns: [
          'geograph',
          'countr',
          'region',
          'where.*visitor.*from',
          'where.*traffic.*from.*geograph',
          'international.*traffic',
          'global.*traffic',
        ],
        action: 'navigate',
        response: {
          message: "The **Geography** page shows traffic distribution by country - understand where your visitors come from globally!",
          pageLink: 'geography',
          quickActions: [
            { label: 'Go to Geography', type: 'link', target: 'geography' },
          ],
        },
        priority: 80,
        enabled: true,
        tags: ['navigation', 'geography'],
      },

      // =========================================================================
      // Outgoing Traffic Rules
      // =========================================================================
      {
        id: 'nav-outgoing-traffic',
        name: 'Navigate to Outgoing Traffic',
        patterns: [
          'outgoing.*traffic',
          'exit.*traffic',
          'where.*visitor.*go',
          'where.*go.*after',
          'leave.*site',
        ],
        action: 'navigate',
        response: {
          message: "The **Outgoing Traffic** page shows where visitors go after leaving a website - great for understanding customer journeys!",
          pageLink: 'outgoing-traffic',
          quickActions: [
            { label: 'Go to Outgoing Traffic', type: 'link', target: 'outgoing-traffic' },
          ],
        },
        priority: 80,
        enabled: true,
        tags: ['navigation', 'referral'],
      },

      // =========================================================================
      // AI & GenAI Rules
      // =========================================================================
      {
        id: 'nav-genai',
        name: 'Navigate to Gen AI',
        patterns: [
          'gen.*ai',
          'generative.*ai',
          'chatgpt.*traffic',
          'ai.*traffic',
          'gemini.*traffic',
          'llm.*traffic',
          'ai.*chatbot',
        ],
        action: 'navigate',
        response: {
          message: "The **Gen AI Intelligence** page tracks traffic from AI platforms like ChatGPT, Gemini, and Perplexity - a growing traffic source!",
          pageLink: 'gen-ai-intelligence',
          quickActions: [
            { label: 'Go to Gen AI Intelligence', type: 'link', target: 'gen-ai-intelligence' },
          ],
        },
        priority: 80,
        enabled: true,
        tags: ['navigation', 'genai'],
      },

      // =========================================================================
      // Ad Intelligence Rules
      // =========================================================================
      {
        id: 'nav-ad-intelligence',
        name: 'Navigate to Ad Intelligence',
        patterns: [
          'ad.*intelligen',
          'display.*ad',
          'banner.*ad',
          'ad.*creative',
          'competitor.*ad',
          'advertising.*strateg',
          'paid.*marketing',
          'paid.*ad',
          'paid.*campaign',
          'paid.*activity',
          'marketing.*activity',
          'competitor.*paid',
          'advertising.*campaign',
          'where.*find.*ad',
          'see.*competitor.*ad',
          'competitor.*advertising',
          'paid.*media',
        ],
        action: 'navigate',
        response: {
          message: "Great question! To analyze competitor **paid marketing activity**, check out:\n\n• **Ad Intelligence** - See their display ad creatives, campaigns, and publishers\n• **Marketing Channels** - View their paid search, paid social, and display traffic share\n• **Search Overview** - Analyze their paid keywords and PPC spend\n\nStart with **Ad Intelligence** to see actual ad creatives!",
          pageLink: 'ad-intelligence',
          quickActions: [
            { label: 'Go to Ad Intelligence', type: 'link', target: 'ad-intelligence' },
            { label: 'Go to Marketing Channels', type: 'link', target: 'marketing-channels' },
          ],
        },
        priority: 80,
        enabled: true,
        tags: ['navigation', 'advertising'],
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

      // =========================================================================
      // Getting Started Rules
      // =========================================================================
      {
        id: 'getting-started',
        name: 'Getting Started',
        patterns: [
          'get.*started',
          'how.*start',
          'where.*start',
          'new.*here',
          'first.*time',
          'beginner',
          'how.*use.*platform',
          'tutorial',
          'show.*around',
        ],
        action: 'suggest',
        response: {
          message: "Welcome to SimilarWeb! Here's how to get started:\n\n1. **Search for any website** - Enter a domain in the search bar\n2. **Website Performance** - Get an overview of traffic & engagement\n3. **Marketing Channels** - See where traffic comes from\n4. **Add competitors** - Click +Compare to benchmark\n\nWhat would you like to explore first?",
          pageLinks: ['website-performance', 'marketing-channels'],
          followUpQuestions: [
            "I want to analyze my competitors",
            "Show me traffic sources",
            "How do I find keywords?",
          ],
        },
        guidance: {
          userGoal: 'Learn how to use SimilarWeb platform',
          agentGoal: 'Onboard user with a clear path to value - start with Website Performance',
          keyPoints: [
            'Start by searching for a website domain',
            'Website Performance is the best starting point',
            'Can compare up to 5 competitors',
            'Multiple analysis types available',
          ],
          tone: 'helpful',
          proactiveSuggestions: true,
        },
        priority: 85,
        enabled: true,
        tags: ['getting-started', 'onboarding'],
      },
      {
        id: 'what-can-i-do',
        name: 'What Can I Do',
        patterns: [
          'what.*can.*i.*do',
          'what.*do.*here',
          'what.*this.*page',
          'what.*feature',
          'what.*available',
          'what.*option',
          'show.*me.*feature',
        ],
        action: 'suggest',
        response: {
          message: "SimilarWeb helps you with digital market intelligence! You can:\n\n• **Analyze any website** - Traffic, engagement, and audience data\n• **Research competitors** - Compare up to 5 sites side by side\n• **Find keywords** - Discover SEO and PPC opportunities\n• **Understand markets** - Industry trends and top players\n• **Track performance** - Monitor rankings and traffic over time\n\nWhat interests you most?",
          followUpQuestions: [
            "I want to analyze competitors",
            "Help me find keywords",
            "Show me market analysis",
          ],
        },
        priority: 85,
        enabled: true,
        tags: ['capabilities'],
      },

      // =========================================================================
      // Intent-based General Rules
      // =========================================================================
      {
        id: 'want-to-analyze',
        name: 'Want to Analyze',
        patterns: [
          'i.*want.*to.*analyz',
          'i.*need.*to.*analyz',
          'i.*d.*like.*to.*analyz',
          'can.*you.*analyz',
          'help.*me.*analyz',
          'how.*can.*i.*analyz',
        ],
        action: 'suggest',
        response: {
          message: "I can help you analyze! SimilarWeb offers several types of analysis:\n\n• **Website Analysis** - Traffic, audience, and engagement for any site\n• **Competitive Analysis** - Compare your site against competitors\n• **Market Analysis** - Industry trends and top players\n• **Keyword Analysis** - SEO and PPC keyword research\n\nWhat would you like to focus on?",
          pageLinks: ['website-performance', 'marketing-channels', 'keyword-generator'],
          followUpQuestions: [
            "I want competitive analysis",
            "Show me keyword research",
            "Analyze market trends",
          ],
        },
        priority: 82,
        enabled: true,
        tags: ['intent', 'analysis'],
      },
      {
        id: 'want-to-find',
        name: 'Want to Find',
        patterns: [
          'i.*want.*to.*find',
          'i.*need.*to.*find',
          'where.*can.*i.*find',
          'how.*do.*i.*find',
          'help.*me.*find',
          'i.*m.*looking.*for',
          'show.*me.*where',
        ],
        action: 'suggest',
        response: {
          message: "I can help you find what you're looking for! What are you trying to discover?\n\n• **Traffic data** - Website Performance page\n• **Competitors** - Similar Sites page\n• **Keywords** - Keyword Generator\n• **Traffic sources** - Marketing Channels\n• **Audience info** - Demographics & Interests\n\nTell me more about what you need!",
          followUpQuestions: [
            "Find my competitors",
            "Find keyword opportunities",
            "Find traffic sources",
          ],
        },
        priority: 75,
        enabled: true,
        tags: ['intent', 'discovery'],
      },
      {
        id: 'understand-data',
        name: 'Understand Data',
        patterns: [
          'understand.*data',
          'what.*does.*mean',
          'explain.*data',
          'interpret.*data',
          'read.*data',
          'make.*sense.*of',
        ],
        action: 'explain',
        response: {
          message: "I can help you understand SimilarWeb data! Ask me about any metric or feature. Common questions include:\n\n• What is bounce rate?\n• What is referral traffic?\n• How is traffic calculated?\n• What do the engagement metrics mean?\n\nWhat would you like me to explain?",
          followUpQuestions: [
            "What is bounce rate?",
            "Explain referral traffic",
            "How accurate is the data?",
          ],
        },
        priority: 70,
        enabled: true,
        tags: ['explanation'],
      },

      // =========================================================================
      // Specific Questions Rules
      // =========================================================================
      {
        id: 'how-accurate',
        name: 'Data Accuracy',
        patterns: [
          'how.*accurate',
          'data.*accurate',
          'can.*i.*trust',
          'reliable.*data',
          'where.*data.*come.*from',
          'data.*source',
        ],
        action: 'explain',
        response: {
          message: "SimilarWeb's data comes from multiple sources:\n\n• **Behavioral data** - From a panel of millions of monitored devices\n• **Direct measurement** - From partnered websites\n• **Public data** - Search rankings, app stores, etc.\n\nThe data is most accurate for high-traffic sites and provides directional insights for smaller sites. It's great for competitive benchmarking and trend analysis!",
        },
        priority: 75,
        enabled: true,
        tags: ['explanation', 'data'],
      },
      {
        id: 'how-to-compare',
        name: 'How to Compare',
        patterns: [
          'how.*add.*competitor',
          'how.*compare',
          'add.*website.*to.*compare',
          'compare.*multiple',
          'benchmark.*multiple',
        ],
        action: 'tip',
        response: {
          message: "To compare websites:\n\n1. Navigate to any analysis page (like Website Performance or Marketing Channels)\n2. Click the **+Compare** button at the top\n3. Enter up to 4 competitor domains\n4. View side-by-side comparison data\n\nYou can compare traffic, channels, keywords, and more!",
          quickActions: [
            { label: 'Go to Website Performance', type: 'link', target: 'website-performance' },
          ],
        },
        priority: 70,
        enabled: true,
        tags: ['how-to', 'comparison'],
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
