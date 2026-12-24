import { useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useSocket } from '../../context/SocketContext';
import { useNotifications } from '../../context/NotificationContext';
import Avatar from '../common/Avatar';
import NotificationPanel from '../notifications/NotificationPanel';
import {
  IconBell,
  IconChat,
  IconFile,
  IconLogout,
  IconMoon,
  IconSettings,
  IconShield,
  IconSun,
  IconUser,
  IconUsers,
} from '../common/Icons';

export default function AppShell({ children }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { connected } = useSocket();
  const { unreadCount } = useNotifications();
  const [notifOpen, setNotifOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="hc-shell">
      <header className="hc-topbar">
        <Link to="/" className="hc-brand">
          <span className="hc-brand-badge">
            <IconChat size={18} />
          </span>
          <span>HostelConnect</span>
        </Link>

        <nav className="hc-nav" aria-label="Main navigation">
          <NavLink to="/" end className="hc-nav-link"><IconChat size={16} />Chats</NavLink>
          <NavLink to="/directory" className="hc-nav-link"><IconUsers size={16} />Directory</NavLink>
          <NavLink to="/files" className="hc-nav-link"><IconFile size={16} />Files</NavLink>
          {user?.role === 'admin' && (
            <NavLink to="/admin" className="hc-nav-link"><IconShield size={16} />Admin</NavLink>
          )}
          <NavLink to="/profile" className="hc-nav-link"><IconUser size={16} />Profile</NavLink>
          <NavLink to="/settings" className="hc-nav-link"><IconSettings size={16} />Settings</NavLink>
        </nav>

        <div className="d-flex align-items-center gap-1">
          <span
            title={connected ? 'Connected to local server' : 'Reconnecting...'}
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: connected ? 'var(--online)' : 'var(--warning)',
              marginRight: 4,
            }}
          />
          <button
            type="button"
            className="hc-btn-icon"
            onClick={() => setNotifOpen((o) => !o)}
            aria-label="Notifications"
          >
            <IconBell size={18} />
            {unreadCount > 0 && <span className="hc-badge-dot">{unreadCount > 99 ? '99+' : unreadCount}</span>}
          </button>
          <button
            type="button"
            className="hc-btn-icon"
            onClick={toggleTheme}
            aria-label="Toggle light or dark mode"
          >
            {theme === 'dark' ? <IconSun size={18} /> : <IconMoon size={18} />}
          </button>
          <Link to="/profile" className="d-none d-sm-inline-flex mx-1" title={user?.full_name}>
            <Avatar user={user} size={32} />
          </Link>
          <button type="button" className="hc-btn-icon" onClick={handleLogout} aria-label="Logout" title="Logout">
            <IconLogout size={18} />
          </button>
        </div>
      </header>

      <main className="hc-main">{children}</main>

      <nav className="hc-mobile-nav" aria-label="Mobile navigation">
        <NavLink to="/" end className="hc-nav-link p-2"><IconChat size={20} /></NavLink>
        <NavLink to="/directory" className="hc-nav-link p-2"><IconUsers size={20} /></NavLink>
        <NavLink to="/files" className="hc-nav-link p-2"><IconFile size={20} /></NavLink>
        {user?.role === 'admin' && (
          <NavLink to="/admin" className="hc-nav-link p-2"><IconShield size={20} /></NavLink>
        )}
        <NavLink to="/settings" className="hc-nav-link p-2"><IconSettings size={20} /></NavLink>
      </nav>

      {notifOpen && <NotificationPanel onClose={() => setNotifOpen(false)} />}
    </div>
  );
}
