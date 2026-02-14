/**
 * Quiz-Based Landing Page Routing Configuration
 * 
 * This file defines which pages users land on based on their quiz selections.
 * Edit this file to change landing page routing logic.
 */

import { PrimaryFocus, SubFocus } from './types';

// =============================================================================
// Landing Page Routing
// =============================================================================

/**
 * Primary focus → Default landing page mapping
 * Users land on these pages based on their primary goal selection
 */
export const PRIMARY_LANDING_PAGES: Record<PrimaryFocus, string> = {
  // "Analyze websites and market trends" → Website Performance
  'analyze-competitors-market': 'website-performance',
  
  // "Improve SEO and PPC" → Search Overview
  'improve-seo-ppc': 'search-overview',
  
  // "Track GenAI visibility" → Gen AI Intelligence
  'genai-visibility': 'gen-ai-intelligence',
  
  // "Analyze apps and mobile markets" → Market Overview
  'app-mobile-analysis': 'market-overview',
  
  // "Find sales leads" → Market Players
  'sales-leads': 'market-players',
  
  // "Analyze Amazon marketplace" → Demand Analysis
  'amazon-marketplace': 'demand-analysis',
};

/**
 * Sub-focus → Specific landing page overrides
 * If a user selects specific sub-focuses, these override the primary landing page
 * This allows more precise routing based on detailed user intent
 */
export const SUBFOCUS_LANDING_OVERRIDES: Partial<Record<SubFocus, string>> = {
  // Analyze competitors sub-focuses (CompetitorMarketSubFocus)
  'traffic-sources': 'marketing-channels',
  'market-share-shifts': 'market-overview',
  'benchmark-industry': 'similar-sites',
  'understand-audience': 'demographics',
  'consumer-trends': 'website-performance',
  
  // SEO/PPC sub-focuses (SeoPpcSubFocus)
  'keyword-research-gap': 'keyword-generator',
  'track-search-position': 'rank-tracker',
  'technical-seo-audit': 'backlinks-overview',
  'backlink-research': 'backlinks-overview',
  'competitor-ads': 'ad-intelligence',
  'genai-visibility-traffic': 'gen-ai-intelligence',
  
  // GenAI sub-focuses (GenAiSubFocus)
  'track-ai-mentions': 'gen-ai-intelligence',
  'optimize-ai-presence': 'gen-ai-intelligence',
  'monitor-competitors-ai': 'gen-ai-intelligence',
  
  // App/Mobile sub-focuses (AppMobileSubFocus)
  'app-downloads-engagement': 'market-overview',
  'competitor-app-analysis': 'market-overview',
  'app-store-optimization': 'market-overview',
  'mobile-market-trends': 'market-overview',
  
  // Sales sub-focuses (SalesLeadsSubFocus)
  'find-prospects': 'market-players',
  'enrich-contacts': 'market-players',
  'identify-buyers': 'market-players',
  
  // Amazon sub-focuses (AmazonSubFocus)
  'product-demand': 'demand-analysis',
  'competitor-products': 'demand-analysis',
  'keyword-trends': 'demand-analysis',
  'brand-performance': 'demand-analysis',
};

// =============================================================================
// Recommended Pages by Focus
// =============================================================================

/**
 * Pages to recommend for each primary focus
 * These appear as quick navigation options
 */
export const RECOMMENDED_PAGES_BY_FOCUS: Record<PrimaryFocus, string[]> = {
  'analyze-competitors-market': [
    'website-performance',
    'marketing-channels',
    'similar-sites',
    'demographics',
    'market-overview',
  ],
  
  'improve-seo-ppc': [
    'search-overview',
    'keyword-generator',
    'backlinks-overview',
    'rank-tracker',
    'ad-intelligence',
  ],
  
  'genai-visibility': [
    'gen-ai-intelligence',
    'search-overview',
    'website-content',
  ],
  
  'app-mobile-analysis': [
    'market-overview',
    'market-players',
    'demand-analysis',
  ],
  
  'sales-leads': [
    'market-players',
    'similar-sites',
    'website-technologies',
  ],
  
  'amazon-marketplace': [
    'demand-analysis',
    'market-overview',
    'conversion-analysis',
  ],
};

// =============================================================================
// Routing Logic
// =============================================================================

/**
 * Determine the landing page for a user based on their quiz selections
 * 
 * Priority:
 * 1. Primary focus landing page (always used as the initial landing)
 * 2. Sub-focus overrides are available for future use but not used for initial landing
 * 
 * This ensures:
 * - "Analyze websites and market trends" → Website Performance
 * - "Improve SEO and PPC" → Search Overview
 */
export function determineLandingPage(
  primaryFocus: PrimaryFocus,
  _subFocuses: SubFocus[]  // Reserved for future use
): string {
  // Always use the primary focus landing page for initial landing
  return PRIMARY_LANDING_PAGES[primaryFocus] || 'website-performance';
}

/**
 * Get recommended pages for a user based on their quiz selections
 */
export function getRecommendedPages(
  primaryFocus: PrimaryFocus,
  subFocuses: SubFocus[]
): string[] {
  const pages = new Set<string>();
  
  // Add pages from primary focus
  const primaryPages = RECOMMENDED_PAGES_BY_FOCUS[primaryFocus] || [];
  primaryPages.forEach(p => pages.add(p));
  
  // Add any sub-focus specific pages at the beginning
  for (const subFocus of subFocuses) {
    const override = SUBFOCUS_LANDING_OVERRIDES[subFocus];
    if (override && !pages.has(override)) {
      // Re-create set with override first
      const newPages = new Set<string>([override, ...pages]);
      return Array.from(newPages).slice(0, 5);
    }
  }
  
  return Array.from(pages).slice(0, 5);
}

// =============================================================================
// Welcome Messages
// =============================================================================

/**
 * Welcome messages by primary focus
 */
export const WELCOME_MESSAGES: Record<PrimaryFocus, string> = {
  'analyze-competitors-market':
    "I'll help you understand your market landscape and track competitor strategies.",
  'improve-seo-ppc':
    "I'll guide you through SEO and PPC tools to boost your search visibility.",
  'genai-visibility':
    "Let's explore how your brand appears in AI-powered search.",
  'app-mobile-analysis':
    "I'll show you how to analyze app performance and mobile market trends.",
  'sales-leads':
    "I'll help you discover high-quality leads and enrich your prospect data.",
  'amazon-marketplace':
    "I'll guide you through Amazon marketplace insights to understand demand.",
};
