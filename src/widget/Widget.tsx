/**
 * Onboarding Agent Widget
 * 
 * Embeddable React component for the chat interface.
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { WidgetState, WidgetConfig, ChatMessage, PageContext } from './types';
import { getContextBridge } from './contextBridge';

// =============================================================================
// Default Configuration
// =============================================================================

const DEFAULT_CONFIG: WidgetConfig = {
  apiUrl: 'http://localhost:3001/api',
  position: 'bottom-right',
  theme: 'light',
  greetingDelay: 1000,
  enableProactive: true,
  zIndex: 9999,
};

// =============================================================================
// Widget Component
// =============================================================================

interface WidgetProps {
  config?: Partial<WidgetConfig>;
  claims?: string[];
}

export const OnboardingWidget: React.FC<WidgetProps> = ({ config: userConfig, claims = [] }) => {
  const config = { ...DEFAULT_CONFIG, ...userConfig };
  const [state, setState] = useState<WidgetState>({
    isOpen: false,
    isLoading: false,
    sessionId: null,
    messages: [],
    inputValue: '',
    hasUnread: false,
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const contextBridge = useRef(getContextBridge(claims));

  // ===========================================================================
  // Session Management
  // ===========================================================================

  const startSession = useCallback(async () => {
    try {
      const context = contextBridge.current.getContext();
      
      const response = await fetch(`${config.apiUrl}/session/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          context: {
            path: context.path,
            pageId: context.pageId,
            domain: context.domain,
            filters: context.filters,
            claims: context.claims,
          },
        }),
      });

      const data = await response.json();
      
      setState(prev => ({
        ...prev,
        sessionId: data.sessionId,
        messages: [{
          id: data.greeting.messageId,
          role: 'assistant',
          content: data.greeting.message,
          timestamp: new Date(),
          suggestions: data.greeting.suggestions,
          quickActions: data.greeting.quickActions,
          followUpQuestions: data.greeting.followUpQuestions,
          isProactive: true,
        }],
        hasUnread: !prev.isOpen,
      }));
    } catch (error) {
      console.error('Failed to start session:', error);
    }
  }, [config.apiUrl]);

  // ===========================================================================
  // Message Handling
  // ===========================================================================

  const sendMessage = useCallback(async (message: string) => {
    if (!state.sessionId || !message.trim()) return;

    const context = contextBridge.current.getContext();

    // Add user message
    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: message,
      timestamp: new Date(),
    };

    setState(prev => ({
      ...prev,
      messages: [...prev.messages, userMessage],
      inputValue: '',
      isLoading: true,
    }));

    try {
      const response = await fetch(`${config.apiUrl}/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: state.sessionId,
          message,
          context: {
            path: context.path,
            pageId: context.pageId,
            domain: context.domain,
            filters: context.filters,
            claims: context.claims,
          },
        }),
      });

      const data = await response.json();

      const assistantMessage: ChatMessage = {
        id: data.messageId,
        role: 'assistant',
        content: data.message,
        timestamp: new Date(),
        suggestions: data.suggestions,
        quickActions: data.quickActions,
        followUpQuestions: data.followUpQuestions,
      };

      setState(prev => ({
        ...prev,
        messages: [...prev.messages, assistantMessage],
        isLoading: false,
      }));
    } catch (error) {
      console.error('Failed to send message:', error);
      setState(prev => ({ ...prev, isLoading: false }));
    }
  }, [state.sessionId, config.apiUrl]);

  // ===========================================================================
  // Page Change Handling
  // ===========================================================================

  useEffect(() => {
    const handleContextChange = async (context: PageContext) => {
      if (!state.sessionId) return;

      try {
        const response = await fetch(`${config.apiUrl}/session/page-change`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId: state.sessionId,
            context: {
              path: context.path,
              pageId: context.pageId,
              domain: context.domain,
              filters: context.filters,
              claims: context.claims,
            },
            source: 'navigation',
          }),
        });

        const data = await response.json();

        if (data.hasMessage && config.enableProactive) {
          const proactiveMessage: ChatMessage = {
            id: data.response.messageId,
            role: 'assistant',
            content: data.response.message,
            timestamp: new Date(),
            suggestions: data.response.suggestions,
            isProactive: true,
          };

          setState(prev => ({
            ...prev,
            messages: [...prev.messages, proactiveMessage],
            hasUnread: !prev.isOpen,
          }));
        }
      } catch (error) {
        console.error('Failed to handle page change:', error);
      }
    };

    const unsubscribe = contextBridge.current.onContextChange(handleContextChange);
    return unsubscribe;
  }, [state.sessionId, config.apiUrl, config.enableProactive]);

  // ===========================================================================
  // Effects
  // ===========================================================================

  // Start session on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      startSession();
    }, config.greetingDelay);

    return () => clearTimeout(timer);
  }, [startSession, config.greetingDelay]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [state.messages]);

  // Focus input when widget opens
  useEffect(() => {
    if (state.isOpen) {
      inputRef.current?.focus();
      setState(prev => ({ ...prev, hasUnread: false }));
    }
  }, [state.isOpen]);

  // ===========================================================================
  // Event Handlers
  // ===========================================================================

  const handleToggle = () => {
    setState(prev => ({ ...prev, isOpen: !prev.isOpen }));
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setState(prev => ({ ...prev, inputValue: e.target.value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(state.inputValue);
  };

  const handleSuggestionClick = (suggestion: ChatMessage['suggestions'][0]) => {
    if (suggestion.type === 'page' && suggestion.link) {
      contextBridge.current.navigateTo(suggestion.link);
    }
  };

  const handleFollowUpClick = (question: string) => {
    sendMessage(question);
  };

  // ===========================================================================
  // Render
  // ===========================================================================

  const positionStyles = config.position === 'bottom-right'
    ? { right: '20px', bottom: '20px' }
    : { left: '20px', bottom: '20px' };

  return (
    <div style={{ position: 'fixed', zIndex: config.zIndex, ...positionStyles }}>
      {/* Chat Window */}
      {state.isOpen && (
        <div style={styles.chatWindow}>
          {/* Header */}
          <div style={styles.header}>
            <span style={styles.headerTitle}>SimilarWeb Assistant</span>
            <button onClick={handleToggle} style={styles.closeButton}>×</button>
          </div>

          {/* Messages */}
          <div style={styles.messages}>
            {state.messages.map(msg => (
              <div
                key={msg.id}
                style={{
                  ...styles.message,
                  ...(msg.role === 'user' ? styles.userMessage : styles.assistantMessage),
                }}
              >
                <div style={styles.messageContent}>
                  {msg.content}
                </div>

                {/* Suggestions */}
                {msg.suggestions && msg.suggestions.length > 0 && (
                  <div style={styles.suggestions}>
                    {msg.suggestions.map(s => (
                      <button
                        key={s.id}
                        onClick={() => handleSuggestionClick(s)}
                        style={styles.suggestionButton}
                      >
                        {s.title}
                      </button>
                    ))}
                  </div>
                )}

                {/* Follow-up Questions */}
                {msg.followUpQuestions && msg.followUpQuestions.length > 0 && (
                  <div style={styles.followUps}>
                    {msg.followUpQuestions.map((q, i) => (
                      <button
                        key={i}
                        onClick={() => handleFollowUpClick(q)}
                        style={styles.followUpButton}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {state.isLoading && (
              <div style={{ ...styles.message, ...styles.assistantMessage }}>
                <div style={styles.typing}>Thinking...</div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <form onSubmit={handleSubmit} style={styles.inputForm}>
            <input
              ref={inputRef}
              type="text"
              value={state.inputValue}
              onChange={handleInputChange}
              placeholder="Ask me anything..."
              style={styles.input}
              disabled={state.isLoading}
            />
            <button
              type="submit"
              style={styles.sendButton}
              disabled={!state.inputValue.trim() || state.isLoading}
            >
              Send
            </button>
          </form>
        </div>
      )}

      {/* Toggle Button */}
      <button onClick={handleToggle} style={styles.toggleButton}>
        {state.isOpen ? '×' : '💬'}
        {state.hasUnread && !state.isOpen && <span style={styles.unreadDot} />}
      </button>
    </div>
  );
};

// =============================================================================
// Styles
// =============================================================================

const styles: Record<string, React.CSSProperties> = {
  chatWindow: {
    width: '380px',
    height: '500px',
    backgroundColor: '#fff',
    borderRadius: '12px',
    boxShadow: '0 4px 20px rgba(0, 0, 0, 0.15)',
    display: 'flex',
    flexDirection: 'column',
    marginBottom: '10px',
    overflow: 'hidden',
  },
  header: {
    padding: '16px',
    backgroundColor: '#1a73e8',
    color: '#fff',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontWeight: 600,
    fontSize: '16px',
  },
  closeButton: {
    background: 'none',
    border: 'none',
    color: '#fff',
    fontSize: '24px',
    cursor: 'pointer',
    lineHeight: 1,
  },
  messages: {
    flex: 1,
    padding: '16px',
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  message: {
    maxWidth: '85%',
    padding: '12px 16px',
    borderRadius: '12px',
    fontSize: '14px',
    lineHeight: 1.5,
  },
  userMessage: {
    alignSelf: 'flex-end',
    backgroundColor: '#1a73e8',
    color: '#fff',
    borderBottomRightRadius: '4px',
  },
  assistantMessage: {
    alignSelf: 'flex-start',
    backgroundColor: '#f1f3f4',
    color: '#202124',
    borderBottomLeftRadius: '4px',
  },
  messageContent: {
    whiteSpace: 'pre-wrap',
  },
  suggestions: {
    marginTop: '8px',
    display: 'flex',
    flexWrap: 'wrap',
    gap: '6px',
  },
  suggestionButton: {
    padding: '6px 12px',
    fontSize: '12px',
    backgroundColor: '#e8f0fe',
    color: '#1a73e8',
    border: '1px solid #1a73e8',
    borderRadius: '16px',
    cursor: 'pointer',
  },
  followUps: {
    marginTop: '8px',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  followUpButton: {
    padding: '6px 12px',
    fontSize: '12px',
    backgroundColor: 'transparent',
    color: '#1a73e8',
    border: 'none',
    textAlign: 'left',
    cursor: 'pointer',
    textDecoration: 'underline',
  },
  typing: {
    fontStyle: 'italic',
    color: '#5f6368',
  },
  inputForm: {
    padding: '12px 16px',
    borderTop: '1px solid #e0e0e0',
    display: 'flex',
    gap: '8px',
  },
  input: {
    flex: 1,
    padding: '10px 14px',
    fontSize: '14px',
    border: '1px solid #dadce0',
    borderRadius: '24px',
    outline: 'none',
  },
  sendButton: {
    padding: '10px 20px',
    fontSize: '14px',
    backgroundColor: '#1a73e8',
    color: '#fff',
    border: 'none',
    borderRadius: '24px',
    cursor: 'pointer',
  },
  toggleButton: {
    width: '56px',
    height: '56px',
    borderRadius: '50%',
    backgroundColor: '#1a73e8',
    color: '#fff',
    border: 'none',
    fontSize: '24px',
    cursor: 'pointer',
    boxShadow: '0 2px 10px rgba(0, 0, 0, 0.2)',
    position: 'relative',
  },
  unreadDot: {
    position: 'absolute',
    top: '8px',
    right: '8px',
    width: '12px',
    height: '12px',
    backgroundColor: '#ea4335',
    borderRadius: '50%',
    border: '2px solid #fff',
  },
};

export default OnboardingWidget;
