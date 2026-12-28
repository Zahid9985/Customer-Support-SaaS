import { useEffect, useState } from 'react';
import { LogOut, MessageSquarePlus, MessagesSquare } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { conversationApi } from '../../services/api';
import ChatWidget from '../../components/chat/ChatWidget';

export default function AdminChatPage() {
  const { user, organization, logout } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    if (!activeConversationId) {
      setMessages([]);
      return;
    }
    conversationApi
      .listMessages(activeConversationId)
      .then((data) => setMessages(data.items || []))
      .catch((err) => setError(err.message));
  }, [activeConversationId]);

  async function loadConversations() {
    try {
      const data = await conversationApi.list();
      const items = data.items || [];
      setConversations(items);
      if (items.length > 0 && !activeConversationId) {
        setActiveConversationId(items[0].id);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleNewConversation() {
    setError('');
    try {
      const data = await conversationApi.create({
        customer_name: 'Test Customer',
        channel: 'web_widget',
      });
      const conv = data.conversation;
      setConversations((prev) => [conv, ...prev]);
      setActiveConversationId(conv.id);
      setMessages([]);
      return conv.id;
    } catch (err) {
      setError(err.message);
      return null;
    }
  }

  async function handleSendMessage(text) {
    setError('');
    setSending(true);

    try {
      let convId = activeConversationId;
      if (!convId) {
        convId = await handleNewConversation();
        if (!convId) return;
      }

      const optimisticUserMsg = {
        id: `temp-${Date.now()}`,
        senderType: 'CUSTOMER',
        content: text,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, optimisticUserMsg]);

      const res = await conversationApi.sendMessage(convId, {
        content: text,
        client_message_id: crypto.randomUUID(),
      });

      setMessages((prev) => {
        const withoutTemp = prev.filter((m) => m.id !== optimisticUserMsg.id);
        const next = [...withoutTemp];
        if (res.user_message) next.push(res.user_message);
        if (res.message) next.push(res.message);
        return next;
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div style={styles.page}>
      <header style={styles.topbar}>
        <div>
          <span style={styles.brand}>IntelliSupport AI</span>
          <span style={styles.orgBadge}>
            {organization?.name} ({organization?.slug})
          </span>
        </div>

        <div style={styles.userArea}>
          <span style={styles.userInfo}>
            {user?.email} • {user?.role}
          </span>
          <button onClick={logout} style={styles.logoutBtn}>
            <LogOut size={15} />
            Logout
          </button>
        </div>
      </header>

      <main style={styles.main}>
        <aside style={styles.sidebar}>
          <button onClick={handleNewConversation} style={styles.newChatBtn}>
            <MessageSquarePlus size={16} />
            New Test Chat
          </button>

          <div style={styles.listHeader}>Conversations ({conversations.length})</div>

          <div style={styles.convList}>
            {conversations.length === 0 && (
              <div style={styles.emptyList}>No conversations yet. Click "New Test Chat" or send a message.</div>
            )}
            {conversations.map((conv) => {
              const active = conv.id === activeConversationId;
              return (
                <button
                  key={conv.id}
                  onClick={() => setActiveConversationId(conv.id)}
                  style={{
                    ...styles.convItem,
                    ...(active ? styles.convItemActive : {}),
                  }}
                >
                  <MessagesSquare size={15} />
                  <div style={styles.convMeta}>
                    <div style={styles.convTitle}>{conv.customer?.name || 'Customer Session'}</div>
                    <div style={styles.convSub}>
                      {conv.status} • {new Date(conv.updatedAt).toLocaleDateString()}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        <section style={styles.chatArea}>
          <ChatWidget
            messages={messages}
            sending={sending}
            error={error}
            onSendMessage={handleSendMessage}
          />
        </section>
      </main>
    </div>
  );
}

const styles = {
  page: { minHeight: '100vh', display: 'flex', flexDirection: 'column' },
  topbar: {
    height: '60px',
    padding: '0 24px',
    background: 'var(--surface)',
    borderBottom: '1px solid var(--border)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: { fontWeight: 700, fontSize: '17px', marginRight: '12px' },
  orgBadge: {
    fontSize: '12px',
    padding: '4px 10px',
    borderRadius: '999px',
    background: '#eff6ff',
    color: 'var(--primary)',
    fontWeight: 500,
  },
  userArea: { display: 'flex', alignItems: 'center', gap: '14px' },
  userInfo: { fontSize: '13px', color: 'var(--text-muted)' },
  logoutBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    padding: '7px 12px',
    borderRadius: '8px',
    border: '1px solid var(--border)',
    background: '#fff',
    fontSize: '13px',
  },
  main: {
    flex: 1,
    display: 'grid',
    gridTemplateColumns: '280px 1fr',
    gap: '20px',
    padding: '20px 24px',
    maxWidth: '1200px',
    width: '100%',
    margin: '0 auto',
  },
  sidebar: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: '12px',
    padding: '14px',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  newChatBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    padding: '10px',
    borderRadius: '8px',
    border: 'none',
    background: 'var(--primary)',
    color: '#fff',
    fontWeight: 600,
    fontSize: '13px',
  },
  listHeader: {
    fontSize: '12px',
    fontWeight: 600,
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  },
  convList: { display: 'flex', flexDirection: 'column', gap: '6px', overflowY: 'auto' },
  emptyList: { fontSize: '13px', color: 'var(--text-muted)', padding: '8px 0' },
  convItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '10px',
    borderRadius: '8px',
    border: '1px solid transparent',
    background: 'transparent',
    textAlign: 'left',
  },
  convItemActive: {
    background: '#eff6ff',
    borderColor: '#bfdbfe',
  },
  convMeta: { overflow: 'hidden' },
  convTitle: { fontSize: '13px', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  convSub: { fontSize: '11px', color: 'var(--text-muted)' },
  chatArea: { display: 'flex', flexDirection: 'column' },
};
