import { useEffect, useRef, useState } from 'react';
import { Bot, Copy, Expand, LogOut, Paperclip, Send, Smile, User } from 'lucide-react';

export default function ChatWidget({
  assistantName = 'Support Assistant',
  greetingMessage = 'Hi! How can I help you today?',
  messages,
  sending,
  error,
  onSendMessage,
  onEndChat,
  conversationStatus = 'OPEN',
}) {
  const [input, setInput] = useState('');
  const messagesRef = useRef(null);
  const isReadOnly = conversationStatus === 'CLOSED';

  useEffect(() => {
    const container = messagesRef.current;
    if (!container) return;
    container.scrollTo({
      top: container.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, sending]);

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending || isReadOnly) return;
    setInput('');
    await onSendMessage(trimmed);
  }

  async function handleCopy() {
    const transcript = messages
      .map((message) => `${message.senderType === 'CUSTOMER' ? 'Customer' : assistantName}: ${message.content}`)
      .join('\n');
    if (transcript) await navigator.clipboard?.writeText(transcript);
  }

  function handleFullscreen() {
    if (!document.fullscreenElement) {
      document.querySelector('.chat-panel')?.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  }

  return (
    <div className="chat-widget">
      <div className="chat-header">
        <div className="assistant-heading">
          <div className="assistant-avatar"><Bot size={23} /></div>
          <div>
            <h2>{assistantName}</h2>
            <p><span /> Online • Powered by IntelliSupport AI</p>
          </div>
        </div>
        <div className="chat-actions">
          <button type="button" onClick={handleCopy} title="Copy conversation" aria-label="Copy conversation">
            <Copy size={18} />
          </button>
          <button type="button" onClick={handleFullscreen} title="Toggle fullscreen" aria-label="Toggle fullscreen">
            <Expand size={18} />
          </button>
          <button
            type="button"
            className="end-chat-button"
            onClick={onEndChat}
            disabled={conversationStatus === 'CLOSED'}
          >
            <LogOut size={16} />
            {conversationStatus === 'CLOSED' ? 'Chat Ended' : 'End Chat'}
          </button>
        </div>
      </div>

      <div ref={messagesRef} className="chat-messages">
        {messages.length === 0 && (
          <div className="message-row assistant-row">
            <div className="message-avatar assistant"><Bot size={17} /></div>
            <div className="message-stack">
              <div className="message-bubble assistant-bubble">{greetingMessage}</div>
              <time>Just now</time>
            </div>
          </div>
        )}

        {messages.map((msg) => {
          const isCustomer = msg.senderType === 'CUSTOMER';
          return (
            <div key={msg.id} className={`message-row ${isCustomer ? 'customer-row' : 'assistant-row'}`}>
              {!isCustomer && (
                <div className="message-avatar assistant"><Bot size={17} /></div>
              )}

              <div className="message-stack">
                <div className={`message-bubble ${isCustomer ? 'customer-bubble' : 'assistant-bubble'}`}>
                  {msg.content}
                </div>
                {!isCustomer && Array.isArray(msg.metadata?.sources) && msg.metadata.sources.length > 0 && (
                  <div className="message-sources">
                    <span>Sources:</span>
                    {msg.metadata.sources.map((src, idx) => (
                      <span key={`${src.document_id}-${src.page || idx}`}>
                        {src.title}
                        {src.page ? ` (p. ${src.page})` : ''}
                      </span>
                    ))}
                  </div>
                )}
                <time className={isCustomer ? 'customer-time' : ''}>
                  {new Date(msg.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                  {msg.metadata?.model ? ` • ${msg.metadata.model}` : ''}
                  {isCustomer ? '  ✓✓' : ''}
                </time>
              </div>

              {isCustomer && (
                <div className="message-avatar customer">
                  <User size={17} />
                </div>
              )}
            </div>
          );
        })}

        {sending && (
          <div className="message-row assistant-row">
            <div className="message-avatar assistant"><Bot size={17} /></div>
            <div className="message-stack">
              <div className="typing-bubble"><i /><i /><i /></div>
            </div>
          </div>
        )}

      </div>

      {error && <div className="chat-error">{error}</div>}

      <form onSubmit={handleSubmit} className="chat-input-bar">
        <button type="button" className="input-tool" title="Attach file" aria-label="Attach file" disabled={isReadOnly}>
          <Paperclip size={20} />
        </button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={isReadOnly ? 'This chat has ended. Read-only access.' : 'Type your message...'}
          disabled={sending || isReadOnly}
        />
        <button type="button" className="input-tool emoji-tool" title="Emoji" aria-label="Emoji" disabled={isReadOnly}>
          <Smile size={20} />
        </button>
        <button type="submit" className="send-button" disabled={sending || isReadOnly || !input.trim()} aria-label="Send message">
          <Send size={20} />
        </button>
      </form>
    </div>
  );
}
