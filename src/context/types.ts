/**
 * User Context Types
 * 
 * Defines the structure for tracking user's current state in the platform.
 * Context is captured from the frontend and sent with each agent interaction.
 */

// =============================================================================
// User Context
// =============================================================================

export interface UserContext {
  /** Current page ID (matches PageDefinition.id) */
  currentPageId: string;
  
  /** Actual URL path */
  currentPath: string;
  
  /** Domain being analyzed (for Website Analysis pages) */
  analyzedDomain?: string;
  
  /** Comparison domains (if in compare mode) */
  comparisonDomains?: string[];
  
  /** Active filters */
  filters: ContextFilters;
  
  /** Current focus entity */
  focus?: FocusEntity;
  
  /** User's feature access claims */
  userClaims: string[];
  
  /** Current section/tab within page (for multi-section pages) */
  activeSection?: string;
  
  /** Input values for tool pages */
  toolInputs?: Record<string, string | string[]>;
  
  /** Timestamp of context capture */
  timestamp: Date;
}

export interface ContextFilters {
  /** Selected country code */
  country?: string;
  
  /** Selected timeframe */
  timeframe?: TimeframeFilter;
  
  /** Traffic/device source */
  webSource?: 'desktop' | 'mobile_web' | 'total';
  
  /** Period comparison enabled */
  comparison?: ComparisonFilter;
  
  /** Industry/category filter */
  industry?: string;
  
  /** Competitive filter type */
  competitiveFilter?: 'opportunities' | 'wins' | 'competitive' | 'losses';
  
  /** Data source (for multi-source pages) */
  dataSource?: string;
  
  /** Active tab/keyword type */
  activeTab?: string;
}

export interface TimeframeFilter {
  /** Start date (YYYY-MM or YYYY-MM-DD) */
  start: string;
  
  /** End date (YYYY-MM or YYYY-MM-DD) */
  end: string;
  
  /** Preset name if using preset */
  preset?: 'last_month' | 'last_3_months' | 'last_6_months' | 'last_12_months' | 'custom';
}

export interface ComparisonFilter {
  /** Comparison type */
  type: 'MoM' | 'QoQ' | 'YoY' | 'custom';
  
  /** Custom comparison period (if type is custom) */
  customPeriod?: TimeframeFilter;
}

export interface FocusEntity {
  /** Type of entity being focused on */
  type: 'competitor' | 'keyword' | 'segment' | 'referrer' | 'channel';
  
  /** Entity value/identifier */
  value: string;
  
  /** Display name */
  displayName?: string;
}

// =============================================================================
// Context Change Detection
// =============================================================================

export interface ContextChange {
  /** Type of change */
  changeType: 'page_navigation' | 'filter_change' | 'focus_change' | 'section_change' | 'input_change';
  
  /** Previous value */
  previousValue: unknown;
  
  /** New value */
  newValue: unknown;
  
  /** Timestamp */
  timestamp: Date;
}

// =============================================================================
// Context Events (from frontend)
// =============================================================================

export interface ContextEvent {
  /** Event type */
  type: 'page_load' | 'filter_change' | 'action' | 'navigation' | 'expand' | 'export';
  
  /** Event payload */
  payload: Record<string, unknown>;
  
  /** Timestamp */
  timestamp: Date;
}
