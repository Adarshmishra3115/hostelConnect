import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as userService from '../api/userService';
import * as chatService from '../api/chatService';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import Avatar from '../components/common/Avatar';
import { formatLastSeen } from '../utils/format';

export default function DirectoryPage() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    userService
      .listUsers(query)
      .then((d) => {
        if (active) setUsers((d.users || []).filter((u) => Number(u.id) !== Number(user?.id)));
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [query, user?.id]);

  useEffect(() => {
    if (!socket) return;
    const onOnline = ({ user_id }) =>
      setUsers((prev) => prev.map((u) => (Number(u.id) === Number(user_id) ? { ...u, is_online: true } : u)));
    const onOffline = ({ user_id, last_seen_at }) =>
      setUsers((prev) =>
        prev.map((u) => (Number(u.id) === Number(user_id) ? { ...u, is_online: false, last_seen_at } : u))
      );
    socket.on('user_online', onOnline);
    socket.on('user_offline', onOffline);
    return () => {
      socket.off('user_online', onOnline);
      socket.off('user_offline', onOffline);
    };
  }, [socket]);

  const startChat = async (targetId) => {
    setError('');
    try {
      const data = await chatService.openPrivateChat(targetId);
      navigate(`/?chat=${data.conversation.id}`);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="hc-page-scroll">
      <div className="container-fluid" style={{ maxWidth: 960 }}>
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <h4 className="m-0 fw-bold">Student Directory</h4>
          <input
            className="hc-input"
            style={{ maxWidth: 320 }}
            placeholder="Search by name, username, block, room..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        {error && <div className="alert alert-danger py-2 small">{error}</div>}

        <div className="row g-3">
          {users.map((u) => (
            <div key={u.id} className="col-12 col-sm-6 col-lg-4">
              <div className="hc-card h-100 d-flex align-items-center justify-content-between gap-2">
                <div className="d-flex align-items-center gap-2" style={{ minWidth: 0 }}>
                  <Avatar user={u} size={44} showPresence isOnline={u.is_online} />
                  <div style={{ minWidth: 0 }}>
                    <div className="fw-semibold text-truncate">{u.full_name}</div>
                    <div className="small text-truncate" style={{ color: 'var(--text-secondary)' }}>
                      @{u.username} · Block {u.hostel_block}, {u.room_number}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: u.is_online ? 'var(--online)' : 'var(--text-muted)' }}>
                      {formatLastSeen(u.last_seen_at, u.is_online)}
                    </div>
                  </div>
                </div>
                <button type="button" className="hc-btn-primary py-1 px-3 flex-shrink-0" onClick={() => startChat(u.id)}>
                  Chat
                </button>
              </div>
            </div>
          ))}
          {users.length === 0 && (
            <div className="col-12 text-center py-5 small" style={{ color: 'var(--text-muted)' }}>
              No students match your search.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
