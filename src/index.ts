/**
 * SimilarWeb Onboarding Agent
 * 
 * Main entry point for the agent service.
 */

// Load environment variables from .env file
import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import path from 'path';
import apiRoutes from './api/routes';
import { getOrchestrator } from './orchestrator';

// =============================================================================
// Configuration
// =============================================================================

const PORT = process.env.PORT || 3001;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

// =============================================================================
// Express App Setup
// =============================================================================

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Request logging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
  next();
});

// API Routes
app.use('/api', apiRoutes);

// Serve static files from public folder
app.use(express.static(path.join(__dirname, '../public')));

// Root endpoint - serve the test UI
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

// API info endpoint
app.get('/api-info', (req, res) => {
  res.json({
    name: 'SimilarWeb Onboarding Agent',
    version: '1.0.0',
    status: 'running',
    endpoints: {
      health: 'GET /api/health',
      startSession: 'POST /api/session/start',
      pageChange: 'POST /api/session/page-change',
      getSession: 'GET /api/session/:sessionId',
      sendMessage: 'POST /api/message',
      search: 'GET /api/search?q=query',
      getPage: 'GET /api/page/:pageId',
    },
  });
});

// Error handling
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal server error',
    message: err.message,
  });
});

// =============================================================================
// Server Startup
// =============================================================================

async function start() {
  try {
    // Initialize orchestrator (loads knowledge base)
    console.log('Initializing orchestrator...');
    await getOrchestrator(OPENAI_API_KEY);
    console.log('Orchestrator initialized');

    // Start server
    app.listen(PORT, () => {
      console.log(`
╔═══════════════════════════════════════════════════════════════╗
║                                                               ║
║   SimilarWeb Onboarding Agent                                ║
║   Server running on http://localhost:${PORT}                   ║
║                                                               ║
║   Test UI: http://localhost:${PORT}                            ║
║   API:     http://localhost:${PORT}/api                        ║
║                                                               ║
║   LLM: ${OPENAI_API_KEY ? 'Enabled (OpenAI)' : 'Disabled (rule-based only)'}                           ║
║                                                               ║
╚═══════════════════════════════════════════════════════════════╝
      `);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

start();
