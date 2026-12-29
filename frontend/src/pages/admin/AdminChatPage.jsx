import { useEffect, useState } from 'react';
import {
  BarChart3,
  Bot,
  BookOpen,
  LogOut,
  MessageSquare,
  MessageSquarePlus,
  RefreshCw,
  Settings,
  Sparkles,
  MoreVertical,
} from 'lucide-react';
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

  async function handleRefresh() {
    setError('');
    await loadConversations();
  }

  async function handleEndChat() {
    if (!activeConversationId) return;
    setError('');
    try {
      const data = await conversationApi.close(activeConversationId);
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === activeConversationId ? data.conversation : conv
        )
      );
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSendMessage(text) {
    setError('');
    const activeConversation = conversations.find((conv) => conv.id === activeConversationId);
    if (activeConversation?.status === 'CLOSED') {
      setError('This chat has ended and is read-only.');
      return;
    }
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
    <div className="dashboard-shell">
      <aside className="app-rail">
        <div className="app-brand">
          <div className="brand-mark"><Sparkles size={28} /></div>
          <span>IntelliSupport AI</span>
        </div>

        <nav className="rail-nav" aria-label="Main navigation">
          <button className="rail-nav-item active" type="button">
            <MessageSquare size={19} />
            <span>Chat</span>
          </button>
          <button className="rail-nav-item" type="button">
            <BookOpen size={19} />
            <span>Knowledge Base</span>
          </button>
          <button className="rail-nav-item" type="button">
            <BarChart3 size={19} />
            <span>Analytics</span>
          </button>
          <button className="rail-nav-item" type="button">
            <Settings size={19} />
            <span>Settings</span>
          </button>
        </nav>

        <div className="rail-footer">
          <Sparkles size={18} />
          <div>
            <strong>Smarter Support.</strong>
            <span>Better Assistance.</span>
          </div>
        </div>

        <button className="rail-profile" onClick={logout} type="button" title="Logout">
          <div className="rail-avatar">{(user?.name || user?.email || 'A').charAt(0).toUpperCase()}</div>
          <div className="rail-profile-copy">
            <strong>{user?.name || 'Support Agent'}</strong>
            <span>{user?.role || 'Admin'}</span>
          </div>
          <LogOut size={16} />
        </button>
      </aside>

      <main className="dashboard-main">
        <aside className="conversation-panel">
          <div className="conversation-heading">
            <h1>Conversations</h1>
            <button type="button" onClick={handleRefresh} aria-label="Refresh conversations" title="Refresh">
              <RefreshCw size={18} />
            </button>
          </div>

          <button className="new-chat-button" type="button" onClick={handleNewConversation}>
            <MessageSquarePlus size={18} />
            New Chat
          </button>

          <div className="conversation-list">
            {conversations.length === 0 && (
              <div className="conversation-empty">
                No conversations yet.
                <span>Create a new chat to begin.</span>
              </div>
            )}
            {conversations.map((conv) => {
              const active = conv.id === activeConversationId;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setActiveConversationId(conv.id)}
                  className={`conversation-item ${active ? 'active' : ''}`}
                >
                  <span className="conversation-avatar"><Bot size={20} /></span>
                  <span className="conversation-copy">
                    <strong>{conv.customer?.name || 'Test Customer'}</strong>
                    <small>
                      <i className={conv.status === 'CLOSED' ? 'status-dot closed' : 'status-dot'} />
                      {conv.status === 'CLOSED' ? 'Closed' : 'Open'}
                      {' · '}
                      {new Date(conv.updatedAt).toLocaleDateString()}
                    </small>
                  </span>
                  <MoreVertical size={16} className="conversation-menu" />
                </button>
              );
            })}
          </div>
        </aside>

        <section className="chat-panel">
          <ChatWidget
            assistantName={organization?.ai_configuration?.assistant_name || 'Support Assistant'}
            greetingMessage={organization?.ai_configuration?.greeting_message || 'Hi! How can I help you today?'}
            messages={messages}
            sending={sending}
            error={error}
            onSendMessage={handleSendMessage}
            onEndChat={handleEndChat}
            conversationStatus={
              conversations.find((conv) => conv.id === activeConversationId)?.status || 'OPEN'
            }
          />
        </section>
      </main>
    </div>
  );
}
