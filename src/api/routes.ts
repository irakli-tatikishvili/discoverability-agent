/**
 * API Routes
 * 
 * Express routes for the onboarding agent API.
 */

import { Router, Request, Response } from 'express';
import { getOrchestrator } from '../orchestrator';
import {
  UserInput,
  SessionStartRequest,
  PageChangeEvent,
} from '../orchestrator/types';
import { quizStorage, QuizResponse, PrimaryFocus, SubFocus, QUIZ_CONFIG, getGoalsForUser, getGoalsForPage, Goal } from '../quiz';

const router = Router();

// =============================================================================
// Health Check
// =============================================================================

router.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// =============================================================================
// Session Management
// =============================================================================

/**
 * Start a new session
 * POST /api/session/start
 */
router.post('/session/start', async (req: Request, res: Response) => {
  console.log('Session start request body:', JSON.stringify(req.body));
  try {
    const request: SessionStartRequest = req.body;
    
    // Validate request
    if (!request.context || !request.context.path || !request.context.claims) {
      console.log('Validation failed - missing required fields');
      return res.status(400).json({
        error: 'Invalid request',
        message: 'context.path and context.claims are required',
      });
    }

    console.log('Getting orchestrator...');
    const orchestrator = await getOrchestrator(process.env.OPENAI_API_KEY);
    console.log('Starting session...');
    const response = await orchestrator.startSession(request);
    console.log('Session started:', response.sessionId);
    
    res.json(response);
  } catch (error) {
    console.error('Session start error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Handle page change
 * POST /api/session/page-change
 */
router.post('/session/page-change', async (req: Request, res: Response) => {
  try {
    const event: PageChangeEvent = req.body;
    
    // Validate request
    if (!event.sessionId || !event.context || !event.context.path) {
      return res.status(400).json({
        error: 'Invalid request',
        message: 'sessionId and context.path are required',
      });
    }

    const orchestrator = await getOrchestrator(process.env.OPENAI_API_KEY);
    const response = await orchestrator.handlePageChange(event);
    
    if (response) {
      res.json({ hasMessage: true, response });
    } else {
      res.json({ hasMessage: false });
    }
  } catch (error) {
    console.error('Page change error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get session info
 * GET /api/session/:sessionId
 */
router.get('/session/:sessionId', async (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;
    
    const orchestrator = await getOrchestrator(process.env.OPENAI_API_KEY);
    const info = orchestrator.getSessionInfo(sessionId);
    
    if (!info) {
      return res.status(404).json({
        error: 'Not found',
        message: 'Session not found',
      });
    }
    
    res.json(info);
  } catch (error) {
    console.error('Get session error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// =============================================================================
// Message Handling
// =============================================================================

/**
 * Send a message
 * POST /api/message
 */
router.post('/message', async (req: Request, res: Response) => {
  try {
    const input: UserInput = req.body;
    
    // Validate request
    if (!input.sessionId || !input.message || !input.context) {
      return res.status(400).json({
        error: 'Invalid request',
        message: 'sessionId, message, and context are required',
      });
    }

    const orchestrator = await getOrchestrator(process.env.OPENAI_API_KEY);
    const response = await orchestrator.handleMessage(input);
    
    res.json(response);
  } catch (error) {
    console.error('Message error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// =============================================================================
// Knowledge Base
// =============================================================================

/**
 * Search pages
 * GET /api/search?q=query
 */
router.get('/search', async (req: Request, res: Response) => {
  try {
    const query = req.query.q as string;
    
    if (!query) {
      return res.status(400).json({
        error: 'Invalid request',
        message: 'Query parameter q is required',
      });
    }

    const orchestrator = await getOrchestrator(process.env.OPENAI_API_KEY);
    const results = orchestrator.searchPages(query);
    
    res.json({
      query,
      results: results.slice(0, 10).map(({ page, score }) => ({
        id: page.id,
        name: page.name,
        description: page.description,
        path: page.path,
        category: page.category,
        score,
      })),
    });
  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get page details
 * GET /api/page/:pageId
 */
router.get('/page/:pageId', async (req: Request, res: Response) => {
  try {
    const { pageId } = req.params;
    
    const orchestrator = await getOrchestrator(process.env.OPENAI_API_KEY);
    const page = orchestrator.getPage(pageId);
    
    if (!page) {
      return res.status(404).json({
        error: 'Not found',
        message: 'Page not found',
      });
    }
    
    res.json(page);
  } catch (error) {
    console.error('Get page error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// =============================================================================
// Quiz Flow
// =============================================================================

/**
 * Get quiz configuration
 * GET /api/quiz/config
 */
router.get('/quiz/config', (req: Request, res: Response) => {
  res.json({
    primaryFocusOptions: QUIZ_CONFIG.primaryFocusOptions,
    subQuestions: QUIZ_CONFIG.subQuestions,
  });
});

/**
 * Submit quiz response
 * POST /api/quiz/submit
 */
router.post('/quiz/submit', async (req: Request, res: Response) => {
  try {
    const { sessionId, primaryFocus, subFocuses, answers } = req.body;

    // Validate request
    if (!sessionId || !primaryFocus || !subFocuses) {
      return res.status(400).json({
        error: 'Invalid request',
        message: 'sessionId, primaryFocus, and subFocuses are required',
      });
    }

    // Validate primaryFocus
    const validPrimaryFocuses = QUIZ_CONFIG.primaryFocusOptions.map((opt) => opt.id);
    if (!validPrimaryFocuses.includes(primaryFocus)) {
      return res.status(400).json({
        error: 'Invalid request',
        message: 'Invalid primaryFocus value',
      });
    }

    // Save quiz response
    const quizResponse: QuizResponse = {
      sessionId,
      completedAt: new Date(),
      primaryFocus: primaryFocus as PrimaryFocus,
      subFocuses: subFocuses as SubFocus[],
      answers: answers || {},
    };

    quizStorage.saveResponse(quizResponse);

    // Get recommendations
    const recommendations = quizStorage.getRecommendations(sessionId);

    res.json({
      success: true,
      recommendations,
    });
  } catch (error) {
    console.error('Quiz submit error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get quiz recommendations for a session
 * GET /api/quiz/recommendations/:sessionId
 */
router.get('/quiz/recommendations/:sessionId', (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;

    const recommendations = quizStorage.getRecommendations(sessionId);

    if (!recommendations) {
      return res.status(404).json({
        error: 'Not found',
        message: 'No quiz response found for this session',
      });
    }

    res.json(recommendations);
  } catch (error) {
    console.error('Get recommendations error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get quiz context for chat agent
 * GET /api/quiz/context/:sessionId
 */
router.get('/quiz/context/:sessionId', (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;

    const context = quizStorage.getQuizContext(sessionId);

    if (!context) {
      return res.status(404).json({
        error: 'Not found',
        message: 'No quiz response found for this session',
      });
    }

    res.json(context);
  } catch (error) {
    console.error('Get quiz context error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Check if session has completed quiz
 * GET /api/quiz/status/:sessionId
 */
router.get('/quiz/status/:sessionId', (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;
    const hasCompleted = quizStorage.hasCompletedQuiz(sessionId);
    
    res.json({ sessionId, hasCompletedQuiz: hasCompleted });
  } catch (error) {
    console.error('Get quiz status error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// =============================================================================
// Goals
// =============================================================================

/**
 * Get all goals for a session (based on quiz selections)
 * GET /api/goals/:sessionId
 */
router.get('/goals/:sessionId', (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;
    
    const quizResponse = quizStorage.getResponse(sessionId);
    if (!quizResponse) {
      return res.status(404).json({
        error: 'Not found',
        message: 'No quiz response found for this session. Complete the quiz first.',
      });
    }
    
    const goals = getGoalsForUser(quizResponse.primaryFocus, quizResponse.subFocuses);
    
    res.json({
      sessionId,
      primaryFocus: quizResponse.primaryFocus,
      subFocuses: quizResponse.subFocuses,
      goals,
      totalGoals: goals.length,
    });
  } catch (error) {
    console.error('Get goals error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get goals relevant to a specific page
 * GET /api/goals/:sessionId/page/:pageId
 */
router.get('/goals/:sessionId/page/:pageId', (req: Request, res: Response) => {
  try {
    const { sessionId, pageId } = req.params;
    
    const quizResponse = quizStorage.getResponse(sessionId);
    if (!quizResponse) {
      return res.status(404).json({
        error: 'Not found',
        message: 'No quiz response found for this session. Complete the quiz first.',
      });
    }
    
    const goals = getGoalsForPage(quizResponse.primaryFocus, quizResponse.subFocuses, pageId);
    
    res.json({
      sessionId,
      pageId,
      goals,
      totalGoals: goals.length,
    });
  } catch (error) {
    console.error('Get page goals error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;
