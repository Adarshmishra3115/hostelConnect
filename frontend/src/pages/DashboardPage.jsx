import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import * as chatService from '../api/chatService';
import * as notificationService from '../api/notificationService';
import { useSocket } from '../context/SocketContext';
import Avatar from '../components/common/Avatar';
import ChatWindow from '../components/chat/ChatWindow';
import GroupCreateModal from '../components/groups/GroupCreateModal';
import { formatTime } from '../utils/format';
import { IconPlus } from '../components/common/Icons';

export default function DashboardPage() {
  const { socket } = useSocket();
  const [searchParams, setSearchParams] = useSearchParams();
  const [conversations, setConversations] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [search, setSearch] = useState('');
  const [activeId, setActiveId] = useState(() => Number(searchParams.get('chat')) || null);
  const [showGroupModal, setShowGroupModal] = useState(false);

  const loadConversations = useCallback(async () => {
    try {
      const data = await chatService.listConversations();
      setConversations(data.conversations || []);
    } catch {}
  }, []);

  useEffect(() => {
    loadConversations();
    notificationService
      .listAnnouncements()
      .then((d) => setAnnouncements((d.announcements || []).slice(0, 1)))
      .catch(() => {});
  }, [loadConversations]);

  useEffect(() => {
    const paramId = Number(searchParams.get('chat'));
    if (paramId) setActiveId(paramId);
  }, [searchParams]);

  useEffect(() => {
    if (!socket) return;
    const refresh = () => loadConversations();
    const onPresence = ({ user_id }, online) => {
      setConversations((prev) =>
        prev.map((c) =>
          c.peer && Number(c.peer.id) === Number(user_id)
            ? { ...c, peer: { ...c.peer, is_online: online } }
            : c
        )
      );
    };
    const onOnline = (p) => onPresence(p, true);
    const onOffline = (p) => onPresence(p, false);
    const onAnn = (ann) => setAnnouncements([ann]);

    socket.on('conversation_updated', refresh);
    socket.on('user_online', onOnline);
    socket.on('user_offline', onOffline);
    socket.on('announcement_new', onAnn);

    return () => {
      socket.off('conversation_updated', refresh);
      socket.off('user_online', onOnline);
      socket.off('user_offline', onOffline);
      socket.off('announcement_new', onAnn);
    };
  }, [socket, loadConversations]);

  const activeConv = conversations.find((c) => Number(c.id) === Number(activeId)) || null;
  const filtered = conversations.filter((c) =>
    (c.conversation_name || '').toLowerCase().includes(search.trim().toLowerCase())
  );

  const openConv = (id) => {
    setActiveId(id);
    setSearchParams(id ? { chat: String(id) } : {});
  };

  return (
    <div className={`hc-chat-layout ${activeId ? 'has-active' : ''}`}>
      <aside className="hc-sidebar">
        <div className="hc-sidebar-head">
          <div className="d-flex align-items-center justify-content-between">
            <h6 className="m-0 fw-bold">Chats</h6>
            <button
              type="button"
              className="hc-btn-ghost py-1 px-2 d-inline-flex align-items-center gap-1"
              style={{ fontSize: '0.78rem' }}
              onClick={() => setShowGroupModal(true)}
            >
              <IconPlus size={14} /> New Group
            </button>
          </div>
          <input
            className="hc-input py-1"
            placeholder="Search conversations..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {announcements[0] && (
            <div className="p-2 rounded small" style={{ background: 'var(--accent-soft)', color: 'var(--text-primary)' }}>
              <strong>Notice:</strong> {announcements[0].title}
            </div>
          )}
        </div>

        <div className="hc-conv-list">
          {filtered.length === 0 ? (
            <div className="p-4 text-center small" style={{ color: 'var(--text-muted)' }}>
              No conversations yet. Visit Directory to message a student.
            </div>
          ) : (
            filtered.map((c) => {
              const isGroup = c.conversation_type === 'group';
              const preview = c.last_message
                ? c.last_message.is_deleted
                  ? 'Message deleted'
                  : c.last_message.message_content || `[${c.last_message.message_type}]`
                : isGroup
                  ? `${c.member_count} members`
                  : 'No messages yet';
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`hc-conv-item ${Number(c.id) === Number(activeId) ? 'active' : ''}`}
                  onClick={() => openConv(c.id)}
                >
                  <Avatar
                    user={c.peer}
                    name={c.conversation_name}
                    size={42}
                    showPresence={!isGroup}
                    isOnline={c.peer?.is_online}
                  />
                  <div className="hc-conv-meta">
                    <div className="hc-conv-title">
                      <span className="text-truncate">{c.conversation_name}</span>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 400 }}>
                        {formatTime(c.last_message?.created_at || c.updated_at)}
                      </span>
                    </div>
                    <div className="d-flex align-items-center justify-content-between gap-2">
                      <span className="hc-conv-preview">{preview}</span>
                      {c.unread_count > 0 && <span className="hc-badge">{c.unread_count}</span>}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      <ChatWindow
        conversation={activeConv}
        onBack={() => openConv(null)}
        onConversationsChange={loadConversations}
      />

      {showGroupModal && (
        <GroupCreateModal
          onClose={() => setShowGroupModal(false)}
          onCreated={async (group) => {
            setShowGroupModal(false);
            await loadConversations();
            openConv(group.id);
          }}
        />
      )}
    </div>
  );
}
