import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import * as chatService from '../../api/chatService';
import * as fileService from '../../api/fileService';
import Avatar from '../common/Avatar';
import MessageBubble from './MessageBubble';
import GroupInfoModal from '../groups/GroupInfoModal';
import Modal from '../common/Modal';
import { formatLastSeen } from '../../utils/format';
import { IconBack, IconClip, IconSend, IconUsers, IconX } from '../common/Icons';

export default function ChatWindow({ conversation, onBack, onConversationsChange }) {
  const { user } = useAuth();
  const { socket } = useSocket();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState(null);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [typingUsers, setTypingUsers] = useState({});
  const [uploadProgress, setUploadProgress] = useState(null);
  const [error, setError] = useState('');
  const [groupModal, setGroupModal] = useState(false);
  const [lightbox, setLightbox] = useState(null);

  const listRef = useRef(null);
  const fileRef = useRef(null);
  const typingTimer = useRef(null);

  const convId = conversation?.id;
  const isGroup = conversation?.conversation_type === 'group';

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
    });
  }, []);

  useEffect(() => {
    if (!convId) return;
    let active = true;
    setLoading(true);
    setError('');
    setReplyTo(null);
    setTypingUsers({});

    chatService
      .getMessages(convId, { limit: 30 })
      .then((data) => {
        if (!active) return;
        setMessages(data.messages || []);
        setHasMore(Boolean(data.has_more));
        setNextCursor(data.next_cursor);
        scrollToBottom();
        chatService.markRead(convId).then(() => onConversationsChange()).catch(() => {});
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [convId]);

  useEffect(() => {
    if (!socket || !convId) return;
    socket.emit('join_conversation', convId);

    const onReceive = (msg) => {
      if (Number(msg.conversation_id) !== Number(convId)) return;
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      scrollToBottom();
      if (Number(msg.sender_id) !== Number(user?.id)) {
        socket.emit('message_read', { conversation_id: convId, message_id: msg.id });
        onConversationsChange();
      }
    };

    const onDeleted = ({ id, conversation_id }) => {
      if (Number(conversation_id) !== Number(convId)) return;
      setMessages((prev) =>
        prev.map((m) =>
          Number(m.id) === Number(id)
            ? { ...m, is_deleted: true, message_content: 'This message was deleted.', attachments: [] }
            : m
        )
      );
    };

    const onTypingStart = ({ conversation_id, user_id, full_name }) => {
      if (Number(conversation_id) !== Number(convId) || Number(user_id) === Number(user?.id)) return;
      setTypingUsers((prev) => ({ ...prev, [user_id]: full_name }));
    };

    const onTypingStop = ({ conversation_id, user_id }) => {
      if (Number(conversation_id) !== Number(convId)) return;
      setTypingUsers((prev) => {
        const next = { ...prev };
        delete next[user_id];
        return next;
      });
    };

    socket.on('receive_message', onReceive);
    socket.on('message_deleted', onDeleted);
    socket.on('typing_start', onTypingStart);
    socket.on('typing_stop', onTypingStop);

    return () => {
      socket.emit('leave_conversation', convId);
      socket.off('receive_message', onReceive);
      socket.off('message_deleted', onDeleted);
      socket.off('typing_start', onTypingStart);
      socket.off('typing_stop', onTypingStop);
    };
  }, [socket, convId, user?.id]);

  const loadOlder = async () => {
    if (!nextCursor || !convId) return;
    const prevHeight = listRef.current?.scrollHeight || 0;
    try {
      const data = await chatService.getMessages(convId, { before: nextCursor, limit: 30 });
      setMessages((prev) => [...(data.messages || []), ...prev]);
      setHasMore(Boolean(data.has_more));
      setNextCursor(data.next_cursor);
      requestAnimationFrame(() => {
        if (listRef.current) {
          listRef.current.scrollTop = listRef.current.scrollHeight - prevHeight;
        }
      });
    } catch (err) {
      setError(err.message);
    }
  };

  const emitTyping = (val) => {
    setText(val);
    if (!socket || !convId) return;
    socket.emit('typing_start', { conversation_id: convId });
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      socket.emit('typing_stop', { conversation_id: convId });
    }, 1500);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const content = text.trim();
    if (!content || !convId) return;
    setError('');
    setText('');
    const replyId = replyTo?.id || null;
    setReplyTo(null);
    if (socket) socket.emit('typing_stop', { conversation_id: convId });

    if (socket && socket.connected) {
      socket.emit(
        'send_message',
        { conversation_id: convId, message_content: content, reply_to_message_id: replyId },
        (ack) => {
          if (ack && !ack.ok) {
            setError(ack.error || 'Failed to send message.');
            setText(content);
          }
        }
      );
    } else {
      try {
        const data = await chatService.sendMessage(convId, {
          message_content: content,
          reply_to_message_id: replyId,
        });
        setMessages((prev) => (prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]));
        scrollToBottom();
        onConversationsChange();
      } catch (err) {
        setError(err.message);
        setText(content);
      }
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !convId) return;
    setError('');
    setUploadProgress(0);
    try {
      await fileService.uploadFile(convId, file, '', (pct) => setUploadProgress(pct));
      onConversationsChange();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadProgress(null);
    }
  };

  const handleDelete = async (msgId) => {
    try {
      await chatService.deleteMessage(convId, msgId);
    } catch (err) {
      setError(err.message);
    }
  };

  if (!conversation) {
    return (
      <section className="hc-chat-window d-flex align-items-center justify-content-center p-4">
        <div className="text-center" style={{ color: 'var(--text-muted)', maxWidth: 320 }}>
          <h5 className="fw-bold" style={{ color: 'var(--text-primary)' }}>Welcome to HostelConnect</h5>
          <p className="small mb-0">Select a conversation or start a new chat from the Student Directory.</p>
        </div>
      </section>
    );
  }

  const typingNames = Object.values(typingUsers);
  const canDeleteAny = user?.role === 'admin' || conversation.my_role === 'admin';

  return (
    <section className="hc-chat-window">
      <div className="hc-chat-header">
        <div className="d-flex align-items-center gap-2" style={{ minWidth: 0 }}>
          <button type="button" className="hc-btn-icon hc-back-btn" onClick={onBack} aria-label="Back to chats">
            <IconBack />
          </button>
          <Avatar
            user={conversation.peer}
            name={conversation.conversation_name}
            size={38}
            showPresence={!isGroup}
            isOnline={conversation.peer?.is_online}
          />
          <div style={{ minWidth: 0 }}>
            <div className="fw-bold text-truncate">
              {conversation.conversation_name}
              {conversation.is_official && (
                <span className="ms-2 badge" style={{ background: 'var(--accent-soft)', color: 'var(--accent)', fontSize: '0.68rem' }}>
                  Official
                </span>
              )}
            </div>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              {typingNames.length > 0
                ? `${typingNames.join(', ')} typing...`
                : isGroup
                  ? `${conversation.member_count || 0} members`
                  : formatLastSeen(conversation.peer?.last_seen_at, conversation.peer?.is_online)}
            </div>
          </div>
        </div>
        {isGroup && (
          <button type="button" className="hc-btn-ghost py-1 px-2 d-inline-flex align-items-center gap-1" onClick={() => setGroupModal(true)}>
            <IconUsers size={16} /> <span className="d-none d-sm-inline">Members</span>
          </button>
        )}
      </div>

      <div className="hc-messages" ref={listRef}>
        {hasMore && (
          <div className="text-center mb-2">
            <button type="button" className="hc-btn-ghost py-1 px-3 small" onClick={loadOlder}>
              Load earlier messages
            </button>
          </div>
        )}
        {loading && (
          <div className="text-center small py-3" style={{ color: 'var(--text-muted)' }}>
            Loading messages...
          </div>
        )}
        {!loading && messages.length === 0 && (
          <div className="text-center small py-4" style={{ color: 'var(--text-muted)' }}>
            No messages yet. Say hello!
          </div>
        )}
        {messages.map((m) => (
          <MessageBubble
            key={m.id}
            message={m}
            isOwn={Number(m.sender_id) === Number(user?.id)}
            isGroup={isGroup}
            canDelete={canDeleteAny || Number(m.sender_id) === Number(user?.id)}
            onReply={(msg) => setReplyTo(msg)}
            onDelete={handleDelete}
            onPreviewImage={(src, alt) => setLightbox({ src, alt })}
          />
        ))}
      </div>

      <form className="hc-composer" onSubmit={handleSend}>
        {error && <div className="small" style={{ color: 'var(--danger)' }}>{error}</div>}
        {uploadProgress !== null && (
          <div className="progress" style={{ height: 6 }}>
            <div
              className="progress-bar"
              style={{ width: `${uploadProgress}%`, background: 'var(--accent)' }}
              aria-valuenow={uploadProgress}
              aria-valuemin="0"
              aria-valuemax="100"
            />
          </div>
        )}
        {replyTo && (
          <div className="hc-reply-bar">
            <div className="text-truncate">
              <strong>Replying to {replyTo.sender?.full_name || 'Message'}:</strong>{' '}
              {replyTo.message_content || '[attachment]'}
            </div>
            <button type="button" className="hc-btn-icon" onClick={() => setReplyTo(null)} aria-label="Cancel reply">
              <IconX size={15} />
            </button>
          </div>
        )}
        <div className="hc-composer-row">
          <input ref={fileRef} type="file" hidden onChange={handleFileChange} />
          <button
            type="button"
            className="hc-btn-icon"
            onClick={() => fileRef.current?.click()}
            aria-label="Attach file"
            title="Share file"
            disabled={uploadProgress !== null}
          >
            <IconClip />
          </button>
          <input
            className="hc-input"
            placeholder="Type a message..."
            value={text}
            onChange={(e) => emitTyping(e.target.value)}
            maxLength={5000}
          />
          <button type="submit" className="hc-btn-primary d-inline-flex align-items-center gap-1" disabled={!text.trim()}>
            <IconSend size={16} /> <span className="d-none d-sm-inline">Send</span>
          </button>
        </div>
      </form>

      {groupModal && (
        <GroupInfoModal
          groupId={convId}
          onClose={() => setGroupModal(false)}
          onUpdated={(leftGroup) => {
            onConversationsChange();
            if (leftGroup) onBack();
          }}
        />
      )}
      {lightbox && (
        <Modal title={lightbox.alt} onClose={() => setLightbox(null)}>
          <img src={lightbox.src} alt={lightbox.alt} style={{ width: '100%', borderRadius: 8 }} />
        </Modal>
      )}
    </section>
  );
}
