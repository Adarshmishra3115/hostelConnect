import { avatarUrl } from '../../api/userService';
import { initialsOf } from '../../utils/format';

export default function Avatar({ user, name, size = 40, showPresence = false, isOnline = false }) {
  const displayName = user?.full_name || name || '?';
  const src = avatarUrl(user?.profile_picture);

  return (
    <span className="hc-avatar-wrap" style={{ width: size, height: size }}>
      {src ? (
        <img src={src} alt={displayName} className="hc-avatar" style={{ width: size, height: size }} />
      ) : (
        <span
          className="hc-avatar"
          style={{ width: size, height: size, fontSize: Math.max(12, Math.round(size * 0.36)) }}
          aria-hidden="true"
        >
          {initialsOf(displayName)}
        </span>
      )}
      {showPresence && (
        <span
          className={`hc-presence-dot ${isOnline ? 'online' : ''}`}
          title={isOnline ? 'Online' : 'Offline'}
          aria-label={isOnline ? 'Online' : 'Offline'}
        />
      )}
    </span>
  );
}
