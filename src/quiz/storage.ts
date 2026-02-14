/**
 * Quiz Storage Service
 * Stores and retrieves quiz responses for personalized onboarding
 */

import { QuizResponse, QuizRecommendation, PrimaryFocus, SubFocus, QUIZ_CONFIG } from './types';
import { determineLandingPage, getRecommendedPages, WELCOME_MESSAGES } from './routing';

/**
 * In-memory storage for quiz responses
 * In production, this would be replaced with a proper database
 */
class QuizStorage {
  private responses: Map<string, QuizResponse> = new Map();

  /**
   * Save a quiz response
   */
  saveResponse(response: QuizResponse): void {
    this.responses.set(response.sessionId, response);
    console.log(`Quiz response saved for session ${response.sessionId}:`, {
      primaryFocus: response.primaryFocus,
      subFocuses: response.subFocuses,
    });
  }

  /**
   * Get a quiz response by session ID
   */
  getResponse(sessionId: string): QuizResponse | undefined {
    return this.responses.get(sessionId);
  }

  /**
   * Check if a session has completed the quiz
   */
  hasCompletedQuiz(sessionId: string): boolean {
    return this.responses.has(sessionId);
  }

  /**
   * Generate personalized recommendations based on quiz response
   */
  getRecommendations(sessionId: string): QuizRecommendation | null {
    const response = this.responses.get(sessionId);
    if (!response) return null;

    const recommendedPages = this.calculateRecommendedPages(response);
    const landingPage = this.determineLandingPage(response);
    const welcomeMessage = this.generateWelcomeMessage(response);
    const highlightedFeatures = this.getHighlightedFeatures(response);

    return {
      landingPage,
      suggestedPages: recommendedPages.slice(0, 5),
      welcomeMessage,
      highlightedFeatures,
    };
  }

  /**
   * Calculate recommended pages based on quiz selections
   */
  private calculateRecommendedPages(response: QuizResponse): string[] {
    const pageScores: Record<string, number> = {};
    const primaryConfig = QUIZ_CONFIG.primaryFocusOptions.find(
      (opt) => opt.id === response.primaryFocus
    );

    if (!primaryConfig) return [];

    const subQuestion = QUIZ_CONFIG.subQuestions[primaryConfig.subQuestionId];
    if (!subQuestion) return [];

    // Score pages based on selected sub-focuses
    for (const subFocus of response.subFocuses) {
      const option = subQuestion.options.find((opt) => opt.id === subFocus);
      if (option?.recommendedPages) {
        for (const page of option.recommendedPages) {
          pageScores[page] = (pageScores[page] || 0) + 1;
        }
      }
    }

    // Sort by score descending
    return Object.entries(pageScores)
      .sort((a, b) => b[1] - a[1])
      .map(([page]) => page);
  }

  /**
   * Determine the best landing page based on quiz
   * Uses centralized routing configuration from routing.ts
   */
  private determineLandingPage(response: QuizResponse): string {
    const landingPage = determineLandingPage(response.primaryFocus, response.subFocuses);
    console.log(`[Routing] Primary: ${response.primaryFocus}, SubFocuses: ${response.subFocuses.join(', ')} => Landing: ${landingPage}`);
    return landingPage;
  }

  /**
   * Generate a personalized welcome message
   * Uses centralized messages from routing.ts
   */
  private generateWelcomeMessage(response: QuizResponse): string {
    return WELCOME_MESSAGES[response.primaryFocus] || 'Welcome! Let me help you get started.';
  }

  /**
   * Get features to highlight based on quiz
   */
  private getHighlightedFeatures(response: QuizResponse): string[] {
    const features: Set<string> = new Set();
    const primaryConfig = QUIZ_CONFIG.primaryFocusOptions.find(
      (opt) => opt.id === response.primaryFocus
    );

    if (!primaryConfig) return [];

    const subQuestion = QUIZ_CONFIG.subQuestions[primaryConfig.subQuestionId];
    if (!subQuestion) return [];

    for (const subFocus of response.subFocuses) {
      const option = subQuestion.options.find((opt) => opt.id === subFocus);
      if (option?.features) {
        option.features.forEach((f) => features.add(f));
      }
    }

    return Array.from(features);
  }

  /**
   * Get quiz context for the chat agent
   */
  getQuizContext(sessionId: string): QuizContext | null {
    const response = this.responses.get(sessionId);
    if (!response) return null;

    const primaryConfig = QUIZ_CONFIG.primaryFocusOptions.find(
      (opt) => opt.id === response.primaryFocus
    );

    const subQuestion = primaryConfig
      ? QUIZ_CONFIG.subQuestions[primaryConfig.subQuestionId]
      : null;

    const selectedSubOptions = subQuestion
      ? subQuestion.options.filter((opt) => response.subFocuses.includes(opt.id as SubFocus))
      : [];

    return {
      primaryFocus: response.primaryFocus,
      primaryFocusLabel: primaryConfig?.label || '',
      subFocuses: response.subFocuses,
      subFocusLabels: selectedSubOptions.map((opt) => opt.label),
      recommendedPages: this.calculateRecommendedPages(response),
      highlightedFeatures: this.getHighlightedFeatures(response),
      completedAt: response.completedAt,
    };
  }

  /**
   * Clear quiz data (for testing)
   */
  clear(): void {
    this.responses.clear();
  }
}

/**
 * Quiz context for chat agent
 */
export interface QuizContext {
  primaryFocus: PrimaryFocus;
  primaryFocusLabel: string;
  subFocuses: SubFocus[];
  subFocusLabels: string[];
  recommendedPages: string[];
  highlightedFeatures: string[];
  completedAt: Date;
}

// Singleton instance
export const quizStorage = new QuizStorage();
