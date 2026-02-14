/**
 * Quiz Flow Types
 * Defines the structure for the onboarding quiz that personalizes user experience
 */

/**
 * Primary focus areas users can select
 */
export type PrimaryFocus =
  | 'analyze-competitors-market'
  | 'improve-seo-ppc'
  | 'genai-visibility'
  | 'app-mobile-analysis'
  | 'sales-leads'
  | 'amazon-marketplace';

/**
 * Sub-focus options for "Analyze competitors and market trends"
 */
export type CompetitorMarketSubFocus =
  | 'traffic-sources'
  | 'market-share-shifts'
  | 'benchmark-industry'
  | 'understand-audience'
  | 'consumer-trends';

/**
 * Sub-focus options for "Improve SEO and PPC"
 */
export type SeoPpcSubFocus =
  | 'keyword-research-gap'
  | 'track-search-position'
  | 'technical-seo-audit'
  | 'backlink-research'
  | 'competitor-ads'
  | 'genai-visibility-traffic';

/**
 * Sub-focus options for "GenAI Visibility"
 */
export type GenAiSubFocus =
  | 'track-ai-mentions'
  | 'optimize-ai-presence'
  | 'monitor-competitors-ai';

/**
 * Sub-focus options for "App & Mobile Analysis"
 */
export type AppMobileSubFocus =
  | 'app-downloads-engagement'
  | 'competitor-app-analysis'
  | 'app-store-optimization'
  | 'mobile-market-trends';

/**
 * Sub-focus options for "Sales Leads"
 */
export type SalesLeadsSubFocus =
  | 'find-prospects'
  | 'enrich-contacts'
  | 'identify-buyers';

/**
 * Sub-focus options for "Amazon Marketplace"
 */
export type AmazonSubFocus =
  | 'product-demand'
  | 'competitor-products'
  | 'keyword-trends'
  | 'brand-performance';

/**
 * Combined sub-focus type
 */
export type SubFocus =
  | CompetitorMarketSubFocus
  | SeoPpcSubFocus
  | GenAiSubFocus
  | AppMobileSubFocus
  | SalesLeadsSubFocus
  | AmazonSubFocus;

/**
 * Quiz question definition
 */
export interface QuizQuestion {
  id: string;
  step?: number;
  title: string;
  subtitle?: string;
  type: 'single' | 'multi';
  options: QuizOption[];
  /** If this question depends on a previous answer */
  dependsOn?: {
    questionId: string;
    values: string[];
  };
}

/**
 * Quiz option definition
 */
export interface QuizOption {
  id: string;
  label: string;
  description?: string;
  icon?: string;
  /** Pages to recommend based on this selection */
  recommendedPages?: string[];
  /** Features to highlight based on this selection */
  features?: string[];
}

/**
 * User's quiz response
 */
export interface QuizResponse {
  sessionId: string;
  completedAt: Date;
  primaryFocus: PrimaryFocus;
  subFocuses: SubFocus[];
  /** Raw answers by question ID */
  answers: Record<string, string[]>;
}

/**
 * Quiz state during completion
 */
export interface QuizState {
  currentStep: number;
  totalSteps: number;
  answers: Record<string, string[]>;
  isComplete: boolean;
}

/**
 * Recommended landing page based on quiz
 */
export interface QuizRecommendation {
  /** Primary page to land on */
  landingPage: string;
  /** Additional pages to explore */
  suggestedPages: string[];
  /** Personalized welcome message */
  welcomeMessage: string;
  /** Features to highlight */
  highlightedFeatures: string[];
}

/**
 * Primary focus option with metadata
 */
export interface PrimaryFocusOption {
  id: PrimaryFocus;
  label: string;
  description: string;
  icon: string;
  subQuestionId: string;
}

/**
 * Quiz configuration
 */
export const QUIZ_CONFIG = {
  primaryFocusOptions: [
    {
      id: 'analyze-competitors-market' as PrimaryFocus,
      label: 'Analyze competitors and market trends',
      description: 'Understand your competitive landscape and market dynamics',
      icon: '📊',
      subQuestionId: 'competitor-market-tasks',
    },
    {
      id: 'improve-seo-ppc' as PrimaryFocus,
      label: 'Improve SEO and PPC',
      description: 'Optimize your search presence and paid campaigns',
      icon: '🔍',
      subQuestionId: 'seo-ppc-tasks',
    },
    {
      id: 'genai-visibility' as PrimaryFocus,
      label: 'Improve brand visibility in Gen AI tools',
      description: 'Track and optimize your presence in AI-powered search',
      icon: '🤖',
      subQuestionId: 'genai-tasks',
    },
    {
      id: 'app-mobile-analysis' as PrimaryFocus,
      label: 'Analyze app competitors and mobile trends',
      description: 'Monitor app performance and mobile market trends',
      icon: '📱',
      subQuestionId: 'app-mobile-tasks',
    },
    {
      id: 'sales-leads' as PrimaryFocus,
      label: 'Find sales leads and personalize outreach',
      description: 'Discover and enrich prospect data for sales',
      icon: '💼',
      subQuestionId: 'sales-tasks',
    },
    {
      id: 'amazon-marketplace' as PrimaryFocus,
      label: "Explore Amazon's marketplace demand",
      description: 'Analyze product demand and competition on Amazon',
      icon: '🛒',
      subQuestionId: 'amazon-tasks',
    },
  ] as PrimaryFocusOption[],

  subQuestions: {
    'competitor-market-tasks': {
      id: 'competitor-market-tasks',
      title: 'What would you like to focus on?',
      subtitle: 'Select all that apply',
      type: 'multi' as const,
      options: [
        {
          id: 'traffic-sources',
          label: "Analyze competitors' traffic sources",
          recommendedPages: ['marketing-channels', 'incoming-traffic', 'website-performance'],
          features: ['traffic-comparison', 'channel-breakdown'],
        },
        {
          id: 'market-share-shifts',
          label: 'Track market share shifts and new players',
          recommendedPages: ['market-overview', 'market-players', 'website-rankings'],
          features: ['market-trends', 'competitor-tracking'],
        },
        {
          id: 'benchmark-industry',
          label: 'Benchmark industry players',
          recommendedPages: ['website-performance', 'marketing-channels', 'similar-sites'],
          features: ['benchmarking', 'comparison'],
        },
        {
          id: 'understand-audience',
          label: 'Understand and expand my audience',
          recommendedPages: ['demographics', 'audience-interests', 'geography'],
          features: ['audience-insights', 'demographic-analysis'],
        },
        {
          id: 'consumer-trends',
          label: 'Spot consumer and market trends',
          recommendedPages: ['market-overview', 'demand-analysis', 'keyword-generator'],
          features: ['trend-analysis', 'market-research'],
        },
      ],
    },
    'seo-ppc-tasks': {
      id: 'seo-ppc-tasks',
      title: 'What SEO/PPC tasks do you want to accomplish?',
      subtitle: 'Select all that apply',
      type: 'multi' as const,
      options: [
        {
          id: 'keyword-research-gap',
          label: 'Run keyword research & gap analysis',
          recommendedPages: ['keyword-generator', 'search-overview'],
          features: ['keyword-discovery', 'gap-analysis'],
        },
        {
          id: 'track-search-position',
          label: 'Track position on search',
          recommendedPages: ['rank-tracker', 'search-overview'],
          features: ['rank-tracking', 'serp-monitoring'],
        },
        {
          id: 'technical-seo-audit',
          label: 'Audit technical SEO issues',
          recommendedPages: ['website-content', 'backlinks-overview'],
          features: ['site-audit', 'technical-seo'],
        },
        {
          id: 'backlink-research',
          label: 'Research backlink profile',
          recommendedPages: ['backlinks-overview', 'incoming-traffic'],
          features: ['backlink-analysis', 'link-building'],
        },
        {
          id: 'competitor-ads',
          label: "Analyze competitors' ads strategies",
          recommendedPages: ['ad-intelligence', 'marketing-channels'],
          features: ['ad-research', 'ppc-analysis'],
        },
        {
          id: 'genai-visibility-traffic',
          label: 'Track GenAI visibility and traffic',
          recommendedPages: ['gen-ai-intelligence'],
          features: ['ai-tracking', 'llm-visibility'],
        },
      ],
    },
    'genai-tasks': {
      id: 'genai-tasks',
      title: 'What Gen AI visibility goals do you have?',
      subtitle: 'Select all that apply',
      type: 'multi' as const,
      options: [
        {
          id: 'track-ai-mentions',
          label: 'Track brand mentions in AI responses',
          recommendedPages: ['gen-ai-intelligence'],
          features: ['ai-mentions', 'brand-tracking'],
        },
        {
          id: 'optimize-ai-presence',
          label: 'Optimize content for AI visibility',
          recommendedPages: ['gen-ai-intelligence', 'search-overview'],
          features: ['ai-optimization', 'content-strategy'],
        },
        {
          id: 'monitor-competitors-ai',
          label: 'Monitor competitor AI presence',
          recommendedPages: ['gen-ai-intelligence'],
          features: ['competitor-ai-tracking'],
        },
      ],
    },
    'app-mobile-tasks': {
      id: 'app-mobile-tasks',
      title: 'What app analysis do you need?',
      subtitle: 'Select all that apply',
      type: 'multi' as const,
      options: [
        {
          id: 'app-downloads-engagement',
          label: 'Track app downloads and engagement',
          recommendedPages: ['market-overview'],
          features: ['app-analytics', 'engagement-tracking'],
        },
        {
          id: 'competitor-app-analysis',
          label: 'Analyze competitor apps',
          recommendedPages: ['market-overview'],
          features: ['app-comparison', 'competitor-apps'],
        },
        {
          id: 'app-store-optimization',
          label: 'Optimize app store presence',
          recommendedPages: ['market-overview'],
          features: ['aso', 'app-keywords'],
        },
        {
          id: 'mobile-market-trends',
          label: 'Research mobile market trends',
          recommendedPages: ['market-overview'],
          features: ['mobile-trends', 'market-research'],
        },
      ],
    },
    'sales-tasks': {
      id: 'sales-tasks',
      title: 'What sales goals do you have?',
      subtitle: 'Select all that apply',
      type: 'multi' as const,
      options: [
        {
          id: 'find-prospects',
          label: 'Find new prospects and companies',
          recommendedPages: ['market-players', 'website-rankings'],
          features: ['lead-generation', 'company-discovery'],
        },
        {
          id: 'enrich-contacts',
          label: 'Enrich contact information',
          recommendedPages: ['market-players'],
          features: ['contact-enrichment', 'data-quality'],
        },
        {
          id: 'identify-buyers',
          label: 'Identify buying signals',
          recommendedPages: ['website-performance', 'market-players'],
          features: ['buyer-intent', 'signal-tracking'],
        },
      ],
    },
    'amazon-tasks': {
      id: 'amazon-tasks',
      title: 'What Amazon insights do you need?',
      subtitle: 'Select all that apply',
      type: 'multi' as const,
      options: [
        {
          id: 'product-demand',
          label: 'Analyze product demand',
          recommendedPages: ['demand-analysis'],
          features: ['demand-forecasting', 'product-research'],
        },
        {
          id: 'competitor-products',
          label: 'Research competitor products',
          recommendedPages: ['demand-analysis'],
          features: ['competitor-products', 'market-share'],
        },
        {
          id: 'keyword-trends',
          label: 'Track keyword trends',
          recommendedPages: ['demand-analysis', 'keyword-generator'],
          features: ['amazon-keywords', 'search-trends'],
        },
        {
          id: 'brand-performance',
          label: 'Monitor brand performance',
          recommendedPages: ['demand-analysis'],
          features: ['brand-analytics', 'performance-tracking'],
        },
      ],
    },
  } as Record<string, QuizQuestion>,
};
