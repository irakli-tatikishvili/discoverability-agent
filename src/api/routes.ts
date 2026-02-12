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

export default router;
