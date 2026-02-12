/**
 * Knowledge Base Types
 * 
 * These types define the structure for all SimilarWeb page definitions.
 * The knowledge base is the foundation of the onboarding agent.
 */

// =============================================================================
// Core Page Definition
// =============================================================================

export type PageType = 'analysis' | 'tool' | 'dashboard' | 'report';

export interface PageDefinition {
  /** Unique identifier for the page */
  id: string;
  
  /** Display name */
  name: string;
  
  /** URL path pattern (supports {domain}, {keyword} placeholders) */
  path: string;
  
  /** Category for grouping (e.g., 'traffic-analysis', 'keyword-research') */
  category: string;
  
  /** Navigation breadcrumb location */
  featureLocation: string;
  
  /** Type of page - affects how agent interacts */
  pageType: PageType;
  
  /** Brief description of what the page does */
  description: string;
  
  /** What value does this page provide? (marketing speak) */
  valueProposition: string[];
  
  /** What questions/goals does this page answer? */
  useCases: string[];
  
  /** Required inputs for tool-type pages */
  inputs?: PageInput[];
  
  /** Multiple sections for dashboard-style pages */
  sections?: PageSection[];
  
  /** Available data sources (e.g., Google, YouTube) */
  dataSources?: DataSource[];
  
  /** Available metrics on this page */
  metrics: MetricDefinition[];
  
  /** Available filters */
  filters: FilterDefinition[];
  
  /** Actions user can perform */
  actions: string[];
  
  /** Proactive tips the agent can share */
  tips?: string[];
  
  /** Term definitions for this page */
  glossary?: GlossaryEntry[];
  
  /** Common FAQs */
  faqs?: FAQ[];
  
  /** Related pages for navigation suggestions */
  relatedPages: RelatedPage[];
  
  /** Feature access claims required */
  requiredClaims: string[];
  
  /** Keywords for rule-based matching */
  keywords: string[];
}

// =============================================================================
// Page Components
// =============================================================================

export interface PageInput {
  /** Input name */
  name: string;
  
  /** Type of input */
  type: 'domain' | 'keyword' | 'url' | 'text';
  
  /** Description of what to enter */
  description: string;
  
  /** Is this input required? */
  required: boolean;
  
  /** Can accept a list of values? */
  acceptsList?: boolean;
}

export interface PageSection {
  /** Section identifier */
  id: string;
  
  /** Display name */
  name: string;
  
  /** What this section shows */
  description: string;
  
  /** Type of visualization */
  chartType?: 'table' | 'line-graph' | 'bar-chart' | 'stacked-bar' | 'heatmap' | 'pie' | 'insights-cards';
  
  /** Key insight about this section */
  insight?: string;
  
  /** Does this section require specific device filter? */
  requiresDesktop?: boolean;
  
  /** Thresholds for when insights appear */
  thresholds?: Record<string, string | number>;
}

export interface DataSource {
  /** Source identifier */
  id: string;
  
  /** Display name */
  name: string;
  
  /** What features/types available for this source */
  keywordTypes?: string[];
  
  /** Metrics available for this source */
  metrics?: string[];
  
  /** Additional notes */
  note?: string;
}

export interface MetricDefinition {
  /** Metric name */
  name: string;
  
  /** What this metric means */
  description: string;
  
  /** Which data source provides this metric */
  source?: string;
  
  /** Format hint (percentage, number, duration) */
  format?: 'percentage' | 'number' | 'duration' | 'currency' | 'score';
}

export interface FilterDefinition {
  /** Filter name */
  name: string;
  
  /** Type of filter */
  type: 'timeframe' | 'country' | 'webSource' | 'comparison' | 'competitive' | 'industry' | 'range' | 'source' | 'tab';
  
  /** Available options */
  options?: FilterOption[] | string[];
  
  /** Default value */
  default?: string;
  
  /** Additional notes */
  note?: string;
  
  /** Description of filter purpose */
  description?: string;
}

export interface FilterOption {
  /** Option identifier */
  id: string;
  
  /** Display label */
  label: string;
  
  /** Description of what this option does */
  description?: string;
}

export interface GlossaryEntry {
  /** Term being defined */
  term: string;
  
  /** Definition */
  definition: string;
}

export interface FAQ {
  /** Question */
  question: string;
  
  /** Answer */
  answer: string;
}

export interface RelatedPage {
  /** Page ID to link to */
  id: string;
  
  /** Why this page is related */
  reason: string;
}

// =============================================================================
// Category Definition
// =============================================================================

export interface CategoryDefinition {
  /** Category identifier */
  id: string;
  
  /** Display name */
  name: string;
  
  /** Description */
  description: string;
  
  /** Parent category (for hierarchy) */
  parentId?: string;
  
  /** Icon identifier */
  icon?: string;
  
  /** Sort order */
  order: number;
}

// =============================================================================
// Keyword Types (for tool pages like Keyword Generator)
// =============================================================================

export interface KeywordTypeDefinition {
  /** Type identifier */
  id: string;
  
  /** Display name */
  name: string;
  
  /** What this type shows */
  description: string;
  
  /** Example to illustrate */
  example?: string;
  
  /** Tip for using this type */
  tip?: string;
  
  /** Is this type only for specific sources? */
  sourceRestriction?: string[];
  
  /** Does this type have a relevance score? */
  hasRelevanceScore?: boolean;
}
