# SimilarWeb Onboarding Agent

An intelligent onboarding agent that helps users navigate the SimilarWeb platform and find value across pages.

## Features

- **Knowledge Base**: Comprehensive mapping of all platform pages with their value propositions, use cases, and relationships
- **Context Awareness**: Tracks user's current page, filters, and focus
- **Hybrid Intelligence**: Rule-based fast responses + LLM for complex queries
- **Session Memory**: Tracks visited pages to avoid repetitive suggestions
- **Access Control**: Respects user's feature claims when suggesting pages
- **Proactive Guidance**: Welcomes users to new pages with contextual tips

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Frontend Widget                           │
│  (Chat UI, Context Listener, Quick Link Renderer)           │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    Agent Service (Node.js)                   │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │ Orchestrator│◄─┤ Rule Engine │◄─┤ LLM Connector       │  │
│  │             │  │             │  │ (Complex Queries)   │  │
│  └──────┬──────┘  └─────────────┘  └─────────────────────┘  │
│         │                                                    │
│  ┌──────▼──────┐                                            │
│  │ Suggestion  │                                            │
│  │ Engine      │                                            │
│  └─────────────┘                                            │
└─────────────────────────────────────────────────────────────┘
                              │
         ┌────────────────────┼────────────────────┐
         ▼                    ▼                    ▼
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│ Knowledge Base  │  │ Session Store   │  │ User Context    │
│ (YAML files)    │  │ (In-memory)     │  │ (From frontend) │
└─────────────────┘  └─────────────────┘  └─────────────────┘
```

## Quick Start

### Prerequisites

- Node.js 18+
- npm or yarn

### Installation

```bash
# Clone the repository
git clone https://github.com/irakli-tatikishvili/irakli.git
cd irakli

# Install dependencies
npm install

# Set up environment (optional - for LLM support)
cp .env.example .env
# Edit .env and add your OPENAI_API_KEY if you want LLM-powered responses
```

### Running the Server

```bash
# Development mode (auto-reload)
npm run dev

# Or on Windows, double-click:
Start Agent.bat
```

Then open http://localhost:3001 in your browser.

### Environment Variables

Create a `.env` file (copy from `.env.example`):

```env
PORT=3001                    # Server port (default: 3001)
OPENAI_API_KEY=sk-...        # Optional: Enable LLM for complex queries
```

**Without OPENAI_API_KEY**: Agent works in rule-based mode (faster, free)
**With OPENAI_API_KEY**: Agent uses GPT-4o-mini for semantic understanding

## Features

### Quiz-Based Onboarding
Users complete a quick quiz about their goals:
- Analyze competitors and market trends
- Improve SEO and PPC
- Track Gen AI visibility
- And more...

The agent then personalizes:
- Landing page (based on quiz selection)
- Goals with step-by-step guidance
- Page suggestions

### Goals System
Goals are stored in `src/quiz/goals.ts` and provide:
- Step-by-step instructions for each use case
- Page-specific guidance
- Priority ordering

### API Endpoints for Goals
```http
GET /api/goals/:sessionId           # Get all goals for user
GET /api/goals/:sessionId/page/:id  # Get goals for specific page
```

## API Endpoints

### Session Management

#### Start Session
```http
POST /api/session/start
Content-Type: application/json

{
  "userId": "optional-user-id",
  "context": {
    "path": "/website/example.com/marketing-channels",
    "pageId": "marketing-channels",
    "domain": "example.com",
    "claims": ["marketing-channels", "referral-traffic"]
  }
}
```

#### Handle Page Change
```http
POST /api/session/page-change
Content-Type: application/json

{
  "sessionId": "uuid",
  "context": {
    "path": "/website/example.com/incoming-traffic",
    "claims": ["marketing-channels", "referral-traffic"]
  },
  "source": "navigation"
}
```

### Messaging

#### Send Message
```http
POST /api/message
Content-Type: application/json

{
  "sessionId": "uuid",
  "message": "Where can I find competitor traffic?",
  "context": {
    "path": "/website/example.com/marketing-channels",
    "claims": ["marketing-channels", "referral-traffic"]
  }
}
```

**Response:**
```json
{
  "message": "The **Marketing Channels** page shows competitor traffic breakdown...",
  "suggestions": [
    {
      "type": "page",
      "title": "Incoming Traffic",
      "description": "See referral sources for competitors",
      "link": "/website/{domain}/referral/incoming-traffic",
      "pageId": "incoming-traffic"
    }
  ],
  "quickActions": [
    { "label": "Compare Competitors", "type": "action", "target": "compare" }
  ],
  "followUpQuestions": [
    "Would you like to see specific referral sources?",
    "Want to compare traffic channels?"
  ]
}
```

### Knowledge Base

#### Search Pages
```http
GET /api/search?q=traffic%20sources
```

#### Get Page Details
```http
GET /api/page/marketing-channels
```

## Project Structure

```
src/
├── knowledge/           # Knowledge base
│   ├── types.ts        # Page definition types
│   ├── loader.ts       # YAML loader and indexer
│   ├── categories.yaml # Category hierarchy
│   └── pages/          # Page definitions
│       ├── incoming-traffic.yaml
│       ├── marketing-channels.yaml
│       └── keyword-generator.yaml
├── context/            # User context tracking
│   └── types.ts
├── session/            # Session memory
│   ├── types.ts
│   └── store.ts
├── rules/              # Rule engine
│   ├── types.ts
│   └── engine.ts
├── llm/                # LLM integration
│   ├── types.ts
│   └── connector.ts
├── suggestions/        # Suggestion engine
│   ├── types.ts
│   └── engine.ts
├── orchestrator/       # Main coordinator
│   ├── types.ts
│   └── index.ts
├── api/                # API routes
│   └── routes.ts
└── index.ts            # Entry point
```

## Adding New Pages

1. Create a new YAML file in `src/knowledge/pages/`:

```yaml
id: my-new-page
name: My New Page
path: /path/to/page
category: category-id
featureLocation: "Navigation > Path"
pageType: analysis

description: >
  Brief description of what this page does.

valueProposition:
  - "Value point 1"
  - "Value point 2"

useCases:
  - "What question does this page answer?"
  - "Another question?"

# ... see existing pages for full schema
```

2. Restart the server to reload the knowledge base.

## Widget Integration

The widget communicates with the agent via the API. See `src/widget/` for the React implementation (coming soon).

### Context Bridge

The widget listens for URL changes and sends context updates:

```typescript
// Send context on page load
const context = {
  path: window.location.pathname,
  pageId: detectPageId(),
  domain: extractDomain(),
  filters: extractFilters(),
  claims: getUserClaims(),
};

// Start session
const { sessionId, greeting } = await fetch('/api/session/start', {
  method: 'POST',
  body: JSON.stringify({ context }),
});

// Send messages
const response = await fetch('/api/message', {
  method: 'POST',
  body: JSON.stringify({
    sessionId,
    message: userInput,
    context,
  }),
});
```

## License

Proprietary - SimilarWeb
#   d i s c o v e r a b i l i t y - a g e n t  
 