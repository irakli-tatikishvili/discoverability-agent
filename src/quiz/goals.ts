/**
 * Onboarding Goals Configuration
 * 
 * Goals are actionable tasks that guide users through the platform
 * based on their quiz selections (use cases).
 * 
 * Structure:
 * - Each primary focus has default goals
 * - Each sub-focus can have more specific goals that override/extend defaults
 */

import { PrimaryFocus, SubFocus } from './types';

// =============================================================================
// Goal Types
// =============================================================================

export interface Goal {
  id: string;
  title: string;
  description: string;
  /** Page where this goal should be completed */
  page: string;
  /** Step-by-step instructions */
  steps: string[];
  /** Estimated time to complete (optional) */
  estimatedMinutes?: number;
  /** Priority level (1 = highest) */
  priority: number;
}

export interface GoalSet {
  /** Goals for this use case */
  goals: Goal[];
  /** Suggested order to complete goals */
  suggestedOrder?: string[];
}

// =============================================================================
// Goals for "Analyze websites and market trends"
// =============================================================================

const COMPETITOR_MARKET_GOALS: Record<string, GoalSet> = {
  // Default goals for this primary focus
  'default': {
    goals: [
      {
        id: 'cm-domain-overview',
        title: 'Analyze a competitor\'s digital performance',
        description: 'Get a comprehensive overview of any competitor\'s website traffic and engagement.',
        page: 'website-performance',
        steps: [
          'Enter a competitor\'s domain into the search bar',
          'Review Total Visits to understand their traffic volume',
          'Check Avg. Visit Duration and Bounce Rate to assess traffic quality',
          'Compare metrics month-over-month to spot trends',
        ],
        priority: 1,
      },
      {
        id: 'cm-channel-analysis',
        title: 'Identify top traffic sources',
        description: 'Understand which marketing channels drive the most traffic to your competitors.',
        page: 'marketing-channels',
        steps: [
          'Review the channel distribution chart (Direct, Referral, Social, Search)',
          'Identify which channels the competitor relies on most',
          'Compare paid vs organic search traffic split',
          'Look for opportunities where competitors are weak',
        ],
        priority: 2,
      },
      {
        id: 'cm-benchmark',
        title: 'Benchmark against competitors',
        description: 'Compare your performance against multiple competitors side-by-side.',
        page: 'similar-sites',
        steps: [
          'Add your domain and 2-3 competitor domains',
          'Compare key metrics across all sites',
          'Identify gaps and opportunities',
          'Export data for further analysis',
        ],
        priority: 3,
      },
    ],
    suggestedOrder: ['cm-domain-overview', 'cm-channel-analysis', 'cm-benchmark'],
  },

  // Sub-focus specific goals
  'traffic-sources': {
    goals: [
      {
        id: 'ts-channel-deep-dive',
        title: 'Deep dive into traffic channels',
        description: 'Analyze the specific sources driving traffic to competitors.',
        page: 'marketing-channels',
        steps: [
          'Enter a competitor domain',
          'Review the channel overview graph showing Direct, Referral, Social, Search, and Display',
          'Click on each channel to see detailed breakdown',
          'Identify the top referring sites and social platforms',
        ],
        priority: 1,
      },
      {
        id: 'ts-referral-analysis',
        title: 'Analyze referral traffic sources',
        description: 'Discover which websites are sending traffic to your competitors.',
        page: 'incoming-traffic',
        steps: [
          'Review the top referring domains list',
          'Check traffic share percentage for each referrer',
          'Identify potential partnership or advertising opportunities',
          'Look for industry publications or review sites',
        ],
        priority: 2,
      },
    ],
  },

  'market-share-shifts': {
    goals: [
      {
        id: 'ms-market-overview',
        title: 'Track market share trends',
        description: 'Monitor how market share is shifting between players in your industry.',
        page: 'market-overview',
        steps: [
          'Select your industry category',
          'Review the market share distribution chart',
          'Track changes over the past 6-12 months',
          'Identify rising and declining players',
        ],
        priority: 1,
      },
      {
        id: 'ms-new-players',
        title: 'Identify emerging competitors',
        description: 'Spot new players entering your market.',
        page: 'market-players',
        steps: [
          'Sort by growth rate to find fast-growing sites',
          'Review new entrants in your category',
          'Analyze their traffic sources and strategies',
          'Set up alerts for significant changes',
        ],
        priority: 2,
      },
    ],
  },

  'benchmark-industry': {
    goals: [
      {
        id: 'bi-similar-sites',
        title: 'Find and benchmark similar sites',
        description: 'Discover sites similar to yours and compare performance.',
        page: 'similar-sites',
        steps: [
          'Enter your domain to find similar websites',
          'Review the similarity score and overlap metrics',
          'Add top competitors to your benchmark group',
          'Compare key performance indicators',
        ],
        priority: 1,
      },
    ],
  },

  'understand-audience': {
    goals: [
      {
        id: 'ua-demographics',
        title: 'Understand competitor audience demographics',
        description: 'Learn about the age, gender, and interests of competitor visitors.',
        page: 'demographics',
        steps: [
          'Enter a competitor domain',
          'Review age and gender distribution',
          'Compare with your own audience data',
          'Identify underserved demographic segments',
        ],
        priority: 1,
      },
      {
        id: 'ua-interests',
        title: 'Analyze audience interests',
        description: 'Discover what other topics and sites interest your target audience.',
        page: 'audience-interests',
        steps: [
          'Review the affinity categories for visitor interests',
          'Identify cross-interest opportunities',
          'Find potential partnership or advertising targets',
        ],
        priority: 2,
      },
    ],
  },

  'consumer-trends': {
    goals: [
      {
        id: 'ct-search-trends',
        title: 'Track search and consumer trends',
        description: 'Monitor trending topics and search behavior in your market.',
        page: 'keyword-generator',
        steps: [
          'Enter seed keywords related to your industry',
          'Review trending keywords and search volume changes',
          'Identify seasonal patterns and emerging topics',
          'Compare keyword trends across competitors',
        ],
        priority: 1,
      },
    ],
  },
};

// =============================================================================
// Goals for "Improve SEO and PPC"
// =============================================================================

const SEO_PPC_GOALS: Record<string, GoalSet> = {
  'default': {
    goals: [
      {
        id: 'seo-search-overview',
        title: 'Analyze your search performance',
        description: 'Get a complete picture of your organic and paid search visibility.',
        page: 'search-overview',
        steps: [
          'Enter your domain to see search traffic overview',
          'Review organic vs paid traffic split',
          'Check branded vs non-branded keyword distribution',
          'Identify your top performing keywords',
        ],
        priority: 1,
      },
      {
        id: 'seo-keyword-gap',
        title: 'Find keyword opportunities',
        description: 'Discover keywords your competitors rank for that you don\'t.',
        page: 'keyword-generator',
        steps: [
          'Enter your domain and competitor domains',
          'Use the keyword gap analysis feature',
          'Filter for high-volume, low-competition keywords',
          'Export opportunities for your SEO team',
        ],
        priority: 2,
      },
    ],
  },

  'keyword-research-gap': {
    goals: [
      {
        id: 'kr-competitor-keywords',
        title: 'Steal competitor keywords',
        description: 'Find the exact keywords driving traffic to competitors.',
        page: 'keyword-generator',
        steps: [
          'Enter a competitor domain',
          'Review their top organic keywords by traffic',
          'Filter for keywords where you don\'t rank',
          'Prioritize by search volume and difficulty',
        ],
        priority: 1,
      },
      {
        id: 'kr-generate-ideas',
        title: 'Generate new keyword ideas',
        description: 'Expand your keyword list with related terms.',
        page: 'keyword-generator',
        steps: [
          'Enter seed keywords from your industry',
          'Review suggested related keywords',
          'Check search volume and trends',
          'Build keyword clusters for content planning',
        ],
        priority: 2,
      },
    ],
  },

  'track-search-position': {
    goals: [
      {
        id: 'sp-rank-tracking',
        title: 'Set up rank tracking',
        description: 'Monitor your search rankings over time.',
        page: 'rank-tracker',
        steps: [
          'Add your target keywords to track',
          'Set your target country and device',
          'Review current rankings and changes',
          'Set up alerts for ranking drops',
        ],
        priority: 1,
      },
    ],
  },

  'backlink-research': {
    goals: [
      {
        id: 'bl-profile-analysis',
        title: 'Analyze your backlink profile',
        description: 'Understand your site\'s authority and link quality.',
        page: 'backlinks-overview',
        steps: [
          'Enter your domain to see backlink overview',
          'Review total backlinks and referring domains',
          'Check domain authority score',
          'Identify your strongest backlinks',
        ],
        priority: 1,
      },
      {
        id: 'bl-competitor-links',
        title: 'Find competitor backlink opportunities',
        description: 'Discover where competitors get their links.',
        page: 'backlinks-overview',
        steps: [
          'Enter a competitor domain',
          'Review their top referring domains',
          'Find links you could also acquire',
          'Export opportunities for outreach',
        ],
        priority: 2,
      },
    ],
  },

  'competitor-ads': {
    goals: [
      {
        id: 'ca-ad-analysis',
        title: 'Analyze competitor ad strategies',
        description: 'See what ads competitors are running and where.',
        page: 'ad-intelligence',
        steps: [
          'Enter a competitor domain',
          'Review their display and search ads',
          'Check ad creatives and messaging',
          'Identify their top ad networks and publishers',
        ],
        priority: 1,
      },
    ],
  },

  'genai-visibility-traffic': {
    goals: [
      {
        id: 'gai-visibility',
        title: 'Track your Gen AI visibility',
        description: 'Monitor how AI assistants reference your brand.',
        page: 'gen-ai-intelligence',
        steps: [
          'Set up tracking for your brand name',
          'Review AI mention frequency and sentiment',
          'Compare with competitor AI visibility',
          'Identify optimization opportunities',
        ],
        priority: 1,
      },
    ],
  },
};

// =============================================================================
// Goals for Other Primary Focuses (placeholders - expand as needed)
// =============================================================================

const GENAI_VISIBILITY_GOALS: Record<string, GoalSet> = {
  'default': {
    goals: [
      {
        id: 'gai-track-mentions',
        title: 'Track your AI visibility',
        description: 'Monitor how AI assistants mention your brand.',
        page: 'gen-ai-intelligence',
        steps: [
          'Enter your brand name',
          'Review AI citations and mentions',
          'Track sentiment and context',
          'Compare with competitors',
        ],
        priority: 1,
      },
    ],
  },
};

const APP_MOBILE_GOALS: Record<string, GoalSet> = {
  'default': {
    goals: [
      {
        id: 'app-market-overview',
        title: 'Analyze app market landscape',
        description: 'Understand the competitive landscape in your app category.',
        page: 'market-overview',
        steps: [
          'Select your app category',
          'Review top apps by downloads and engagement',
          'Identify market leaders and challengers',
          'Track market trends over time',
        ],
        priority: 1,
      },
    ],
  },
};

const SALES_LEADS_GOALS: Record<string, GoalSet> = {
  'default': {
    goals: [
      {
        id: 'sl-find-prospects',
        title: 'Find new prospects',
        description: 'Discover companies that match your ideal customer profile.',
        page: 'market-players',
        steps: [
          'Define your target industry and size',
          'Filter companies by growth metrics',
          'Review company details and technologies',
          'Export leads for outreach',
        ],
        priority: 1,
      },
    ],
  },
};

const AMAZON_MARKETPLACE_GOALS: Record<string, GoalSet> = {
  'default': {
    goals: [
      {
        id: 'amz-demand-analysis',
        title: 'Analyze product demand',
        description: 'Understand demand trends in your Amazon category.',
        page: 'demand-analysis',
        steps: [
          'Select your product category',
          'Review search volume and trends',
          'Identify high-demand, low-competition products',
          'Track seasonal patterns',
        ],
        priority: 1,
      },
    ],
  },
};

// =============================================================================
// Goal Lookup Functions
// =============================================================================

/**
 * Get all goal sets organized by primary focus
 */
const ALL_GOALS: Record<PrimaryFocus, Record<string, GoalSet>> = {
  'analyze-competitors-market': COMPETITOR_MARKET_GOALS,
  'improve-seo-ppc': SEO_PPC_GOALS,
  'genai-visibility': GENAI_VISIBILITY_GOALS,
  'app-mobile-analysis': APP_MOBILE_GOALS,
  'sales-leads': SALES_LEADS_GOALS,
  'amazon-marketplace': AMAZON_MARKETPLACE_GOALS,
};

/**
 * Get goals for a user based on their quiz selections
 */
export function getGoalsForUser(
  primaryFocus: PrimaryFocus,
  subFocuses: SubFocus[]
): Goal[] {
  const focusGoals = ALL_GOALS[primaryFocus];
  if (!focusGoals) return [];

  const goals: Goal[] = [];
  const addedIds = new Set<string>();

  // Add sub-focus specific goals first (higher priority)
  for (const subFocus of subFocuses) {
    const subGoalSet = focusGoals[subFocus];
    if (subGoalSet) {
      for (const goal of subGoalSet.goals) {
        if (!addedIds.has(goal.id)) {
          goals.push(goal);
          addedIds.add(goal.id);
        }
      }
    }
  }

  // Add default goals for this primary focus
  const defaultGoals = focusGoals['default'];
  if (defaultGoals) {
    for (const goal of defaultGoals.goals) {
      if (!addedIds.has(goal.id)) {
        goals.push(goal);
        addedIds.add(goal.id);
      }
    }
  }

  // Sort by priority
  return goals.sort((a, b) => a.priority - b.priority);
}

/**
 * Get goals relevant to a specific page
 */
export function getGoalsForPage(
  primaryFocus: PrimaryFocus,
  subFocuses: SubFocus[],
  pageId: string
): Goal[] {
  const allGoals = getGoalsForUser(primaryFocus, subFocuses);
  return allGoals.filter(goal => goal.page === pageId);
}

/**
 * Get the next recommended goal based on completed goals
 */
export function getNextGoal(
  primaryFocus: PrimaryFocus,
  subFocuses: SubFocus[],
  completedGoalIds: string[]
): Goal | null {
  const allGoals = getGoalsForUser(primaryFocus, subFocuses);
  const completedSet = new Set(completedGoalIds);
  
  return allGoals.find(goal => !completedSet.has(goal.id)) || null;
}

/**
 * Format goal steps for chat display
 */
export function formatGoalForChat(goal: Goal): string {
  const parts: string[] = [];
  
  parts.push(`**🎯 Goal: ${goal.title}**`);
  parts.push('');
  parts.push(goal.description);
  parts.push('');
  parts.push('**Steps:**');
  goal.steps.forEach((step, index) => {
    parts.push(`${index + 1}. ${step}`);
  });
  
  return parts.join('\n');
}

// Export the goal collections for direct access if needed
export { ALL_GOALS, COMPETITOR_MARKET_GOALS, SEO_PPC_GOALS };
