import { useEffect, useRef, useState } from 'react';
import { Bot, Send, User } from 'lucide-react';

export default function ChatWidget({
  assistantName = 'Support Assistant',
  greetingMessage = 'Hi! How can I help you today?',
  messages,
  sending,
  error,
  onSendMessage,
}) {
  const [input, setInput] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending) return;
    setInput('');
    await onSendMessage(trimmed);
  }

  return (
    <div style={styles.widget}>
      <div style={styles.header}>
        <div style={styles.headerIcon}>
          <Bot size={18} color="#fff" />
        </div>
        <div>
          <div style={styles.headerTitle}>{assistantName}</div>
          <div style={styles.headerStatus}>Online • Powered by IntelliSupport AI</div>
        </div>
      </div>

      <div style={styles.messages}>
        {messages.length === 0 && (
          <div style={{ ...styles.row, justifyContent: 'flex-start' }}>
            <div style={styles.avatarBot}>
              <Bot size={14} color="#2563eb" />
            </div>
            <div style={{ ...styles.bubble, ...styles.bubbleBot }}>{greetingMessage}</div>
          </div>
        )}

        {messages.map((msg) => {
          const isCustomer = msg.senderType === 'CUSTOMER';
          return (
            <div
              key={msg.id}
              style={{
                ...styles.row,
                justifyContent: isCustomer ? 'flex-end' : 'flex-start',
              }}
            >
              {!isCustomer && (
                <div style={styles.avatarBot}>
                  <Bot size={14} color="#2563eb" />
                </div>
              )}

              <div
                style={{
                  ...styles.bubble,
                  ...(isCustomer ? styles.bubbleUser : styles.bubbleBot),
                }}
              >
                <div style={styles.content}>{msg.content}</div>
                {!isCustomer && Array.isArray(msg.metadata?.sources) && msg.metadata.sources.length > 0 && (
                  <div style={styles.sourcesWrap}>
                    <span style={styles.sourcesLabel}>Sources:</span>
                    {msg.metadata.sources.map((src, idx) => (
                      <span key={`${src.document_id}-${src.page || idx}`} style={styles.sourcePill}>
                        {src.title}
                        {src.page ? ` (p. ${src.page})` : ''}
                      </span>
                    ))}
                  </div>
                )}
                <div style={styles.meta}>
                  {new Date(msg.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                  {msg.metadata?.model ? ` • ${msg.metadata.model}` : ''}
                </div>
              </div>

              {isCustomer && (
                <div style={styles.avatarUser}>
                  <User size={14} color="#fff" />
                </div>
              )}
            </div>
          );
        })}

        {sending && (
          <div style={{ ...styles.row, justifyContent: 'flex-start' }}>
            <div style={styles.avatarBot}>
              <Bot size={14} color="#2563eb" />
            </div>
            <div style={{ ...styles.bubble, ...styles.bubbleBot, color: 'var(--text-muted)' }}>
              Thinking...
            </div>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {error && <div style={styles.error}>{error}</div>}

      <form onSubmit={handleSubmit} style={styles.inputBar}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type your message..."
          disabled={sending}
          style={styles.input}
        />
        <button type="submit" disabled={sending || !input.trim()} style={styles.sendBtn}>
          <Send size={16} />
        </button>
      </form>
    </div>
  );
}

const styles = {
  widget: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    minHeight: '520px',
    maxHeight: '680px',
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: '14px',
    overflow: 'hidden',
    boxShadow: '0 8px 24px rgba(15, 23, 42, 0.06)',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '14px 18px',
    background: '#0f172a',
    color: '#fff',
  },
  headerIcon: {
    width: '34px',
    height: '34px',
    borderRadius: '50%',
    background: 'var(--primary)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: '15px', fontWeight: 600 },
  headerStatus: { fontSize: '12px', color: '#94a3b8' },
  messages: {
    flex: 1,
    overflowY: 'auto',
    padding: '18px',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    background: '#f8fafc',
  },
  row: { display: 'flex', alignItems: 'flex-end', gap: '8px' },
  avatarBot: {
    width: '26px',
    height: '26px',
    borderRadius: '50%',
    background: '#dbeafe',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarUser: {
    width: '26px',
    height: '26px',
    borderRadius: '50%',
    background: 'var(--primary)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  bubble: {
    maxWidth: '75%',
    padding: '10px 14px',
    borderRadius: '12px',
    fontSize: '14px',
    lineHeight: 1.45,
    whiteSpace: 'pre-wrap',
  },
  bubbleBot: {
    background: '#ffffff',
    border: '1px solid var(--border)',
    color: 'var(--text)',
    borderBottomLeftRadius: '4px',
  },
  bubbleUser: {
    background: 'var(--primary)',
    color: '#ffffff',
    borderBottomRightRadius: '4px',
  },
  content: { wordBreak: 'break-word' },
  sourcesWrap: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '6px',
    marginTop: '8px',
    paddingTop: '8px',
    borderTop: '1px solid var(--border)',
  },
  sourcesLabel: { fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)' },
  sourcePill: {
    fontSize: '11px',
    padding: '2px 8px',
    borderRadius: '999px',
    background: '#eff6ff',
    color: 'var(--primary)',
    border: '1px solid #bfdbfe',
  },
  meta: { fontSize: '11px', opacity: 0.72, marginTop: '4px' },
  error: {
    padding: '8px 14px',
    background: '#fef2f2',
    color: 'var(--danger)',
    fontSize: '13px',
    borderTop: '1px solid #fecaca',
  },
  inputBar: {
    display: 'flex',
    gap: '8px',
    padding: '12px 14px',
    borderTop: '1px solid var(--border)',
    background: '#fff',
  },
  input: {
    flex: 1,
    padding: '10px 12px',
    borderRadius: '8px',
    border: '1px solid var(--border)',
    fontSize: '14px',
    outline: 'none',
  },
  sendBtn: {
    padding: '0 14px',
    borderRadius: '8px',
    border: 'none',
    background: 'var(--primary)',
    color: '#fff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
};
