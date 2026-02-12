/**
 * Context Bridge
 * 
 * Detects page context from the host application and provides
 * a bridge for the widget to communicate with the platform.
 */

import { PageContext, ContextBridge } from './types';

// =============================================================================
// Page Detection Patterns
// =============================================================================

const PAGE_PATTERNS: Array<{ pattern: RegExp; pageId: string }> = [
  { pattern: /\/marketing-channels/, pageId: 'marketing-channels' },
  { pattern: /\/referral\/incoming/, pageId: 'incoming-traffic' },
  { pattern: /\/referral\/outgoing/, pageId: 'outgoing-traffic' },
  { pattern: /\/keyword-generator/, pageId: 'keyword-generator' },
  { pattern: /\/keyword\/overview/, pageId: 'keyword-overview' },
  { pattern: /\/traffic-overview/, pageId: 'traffic-overview' },
  { pattern: /\/geography/, pageId: 'geography' },
  { pattern: /\/demographics/, pageId: 'demographics' },
  { pattern: /\/competitors/, pageId: 'competitors-overview' },
  { pattern: /\/popular-pages/, pageId: 'popular-pages' },
];

// =============================================================================
// Context Bridge Implementation
// =============================================================================

export class SimilarWebContextBridge implements ContextBridge {
  private listeners: Set<(context: PageContext) => void> = new Set();
  private lastContext: PageContext | null = null;
  private userClaims: string[] = [];

  constructor(claims: string[] = []) {
    this.userClaims = claims;
    this.setupListeners();
  }

  /**
   * Set user claims
   */
  setClaims(claims: string[]): void {
    this.userClaims = claims;
  }

  /**
   * Get current page context
   */
  getContext(): PageContext {
    const path = window.location.pathname;
    const pageId = this.detectPageId(path);
    const domain = this.extractDomain(path);
    const filters = this.extractFilters();

    return {
      path,
      pageId,
      domain,
      filters,
      claims: this.userClaims,
    };
  }

  /**
   * Listen for context changes
   */
  onContextChange(callback: (context: PageContext) => void): () => void {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  /**
   * Navigate to a page
   */
  navigateTo(path: string): void {
    // If path has {domain} placeholder, replace with current domain
    const context = this.getContext();
    let finalPath = path;
    
    if (context.domain) {
      finalPath = path.replace('{domain}', context.domain);
    }

    // Try to use SPA navigation if available
    if (typeof window !== 'undefined') {
      // Check for common SPA router patterns
      const pushState = window.history.pushState;
      if (pushState) {
        window.history.pushState({}, '', finalPath);
        window.dispatchEvent(new PopStateEvent('popstate'));
      } else {
        window.location.href = finalPath;
      }
    }
  }

  /**
   * Apply a filter
   */
  applyFilter(filter: string, value: unknown): void {
    // This would need to integrate with the host application's filter system
    // For now, we'll dispatch a custom event that the host can listen to
    const event = new CustomEvent('similarweb:applyFilter', {
      detail: { filter, value },
    });
    window.dispatchEvent(event);
  }

  // ===========================================================================
  // Private Methods
  // ===========================================================================

  /**
   * Setup URL change listeners
   */
  private setupListeners(): void {
    // Listen for popstate (back/forward navigation)
    window.addEventListener('popstate', () => this.checkContextChange());

    // Listen for pushState/replaceState
    const originalPushState = history.pushState;
    const originalReplaceState = history.replaceState;

    history.pushState = (...args) => {
      originalPushState.apply(history, args);
      this.checkContextChange();
    };

    history.replaceState = (...args) => {
      originalReplaceState.apply(history, args);
      this.checkContextChange();
    };

    // Also listen for hash changes
    window.addEventListener('hashchange', () => this.checkContextChange());

    // Check initial context
    this.lastContext = this.getContext();
  }

  /**
   * Check if context has changed and notify listeners
   */
  private checkContextChange(): void {
    const newContext = this.getContext();
    
    if (this.hasContextChanged(newContext)) {
      this.lastContext = newContext;
      this.listeners.forEach(callback => callback(newContext));
    }
  }

  /**
   * Check if context has changed
   */
  private hasContextChanged(newContext: PageContext): boolean {
    if (!this.lastContext) return true;
    
    return (
      this.lastContext.path !== newContext.path ||
      this.lastContext.pageId !== newContext.pageId ||
      this.lastContext.domain !== newContext.domain
    );
  }

  /**
   * Detect page ID from path
   */
  private detectPageId(path: string): string | undefined {
    for (const { pattern, pageId } of PAGE_PATTERNS) {
      if (pattern.test(path)) {
        return pageId;
      }
    }
    return undefined;
  }

  /**
   * Extract domain from path
   */
  private extractDomain(path: string): string | undefined {
    // Pattern: /website/domain.com/...
    const match = path.match(/\/website\/([^/]+)/);
    if (match) {
      return match[1];
    }
    return undefined;
  }

  /**
   * Extract filters from URL and DOM
   */
  private extractFilters(): Record<string, unknown> {
    const filters: Record<string, unknown> = {};
    
    // Extract from URL params
    const params = new URLSearchParams(window.location.search);
    
    if (params.has('country')) {
      filters.country = params.get('country');
    }
    if (params.has('webSource')) {
      filters.webSource = params.get('webSource');
    }
    if (params.has('startDate')) {
      filters.timeframe = {
        start: params.get('startDate'),
        end: params.get('endDate'),
      };
    }

    // Try to extract from DOM if available
    // This would be customized for the actual SimilarWeb UI
    try {
      const countrySelector = document.querySelector('[data-filter="country"]');
      if (countrySelector) {
        filters.country = countrySelector.getAttribute('data-value');
      }
    } catch {
      // Ignore DOM errors
    }

    return filters;
  }
}

// =============================================================================
// Factory Function
// =============================================================================

let bridgeInstance: SimilarWebContextBridge | null = null;

export function getContextBridge(claims: string[] = []): SimilarWebContextBridge {
  if (!bridgeInstance) {
    bridgeInstance = new SimilarWebContextBridge(claims);
  } else if (claims.length > 0) {
    bridgeInstance.setClaims(claims);
  }
  return bridgeInstance;
}
