import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../../context/NotificationContext';
import { formatDateTime } from '../../utils/format';
import { IconX } from '../common/Icons';

export default function NotificationPanel({ onClose }) {
  const { notifications, unreadCount, markRead, markAllRead } = useNotifications();
  const navigate = useNavigate();

  const handleOpen = async (n) => {
    if (!n.is_read) await markRead(n.id);
    if (
      n.reference_id &&
      ['private_message', 'group_message', 'file_shared', 'group_invite'].includes(n.notification_type)
    ) {
      navigate(`/?chat=${n.reference_id}`);
      onClose();
    }
  };

  return (
    <aside className="hc-drawer" aria-label="Notifications">
      <div className="d-flex align-items-center justify-content-between p-3" style={{ borderBottom: '1px solid var(--border)' }}>
        <div className="fw-bold">
          Notifications {unreadCount > 0 && <span className="hc-badge ms-1">{unreadCount}</span>}
        </div>
        <div className="d-flex align-items-center gap-2">
          {unreadCount > 0 && (
            <button type="button" className="hc-btn-ghost py-1 px-2" style={{ fontSize: '0.78rem' }} onClick={markAllRead}>
              Mark all read
            </button>
          )}
          <button type="button" className="hc-btn-icon" onClick={onClose} aria-label="Close notifications">
            <IconX />
          </button>
        </div>
      </div>
      <div style={{ flex: 1, overflowY: 'auto' }}>
        {notifications.length === 0 ? (
          <div className="p-4 text-center" style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            No notifications yet.
          </div>
        ) : (
          notifications.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => handleOpen(n)}
              className="hc-conv-item"
              style={{
                background: n.is_read ? 'transparent' : 'var(--accent-soft)',
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: '0.2rem',
              }}
            >
              <span style={{ fontSize: '0.86rem', fontWeight: n.is_read ? 400 : 600 }}>{n.message}</span>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                {formatDateTime(n.created_at)}
              </span>
            </button>
          ))
        )}
      </div>
    </aside>
  );
}
