import { useState } from 'react';
import { useTheme } from '../context/ThemeContext';
import { useNotifications } from '../context/NotificationContext';

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { soundEnabled, setSoundEnabled, browserNotifs, setBrowserNotifs } = useNotifications();
  const [notice, setNotice] = useState('');

  const handleBrowserToggle = async (checked) => {
    setNotice('');
    if (!checked) {
      setBrowserNotifs(false);
      return;
    }
    if (typeof Notification === 'undefined') {
      setNotice('Browser notifications are not supported on this device.');
      return;
    }
    const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (perm === 'granted') {
      setBrowserNotifs(true);
    } else {
      setBrowserNotifs(false);
      setNotice('Notification permission was denied by the browser.');
    }
  };

  return (
    <div className="hc-page-scroll">
      <div className="container" style={{ maxWidth: 600 }}>
        <h4 className="fw-bold mb-3">Settings</h4>
        <div className="hc-card d-flex flex-column gap-3">
          <div>
            <div className="fw-semibold mb-2">Appearance</div>
            <div className="d-flex gap-2">
              <button
                type="button"
                className={theme === 'light' ? 'hc-btn-primary' : 'hc-btn-ghost'}
                onClick={() => setTheme('light')}
              >
                Light Mode
              </button>
              <button
                type="button"
                className={theme === 'dark' ? 'hc-btn-primary' : 'hc-btn-ghost'}
                onClick={() => setTheme('dark')}
              >
                Dark Mode
              </button>
            </div>
          </div>

          <hr className="my-1" style={{ borderColor: 'var(--border)' }} />

          <label className="d-flex align-items-center justify-content-between m-0" style={{ cursor: 'pointer' }}>
            <span>
              <span className="fw-semibold d-block">Notification sound</span>
              <span className="small" style={{ color: 'var(--text-muted)' }}>
                Play a local chime when a message or announcement arrives
              </span>
            </span>
            <input
              type="checkbox"
              className="form-check-input"
              checked={soundEnabled}
              onChange={(e) => setSoundEnabled(e.target.checked)}
            />
          </label>

          <label className="d-flex align-items-center justify-content-between m-0" style={{ cursor: 'pointer' }}>
            <span>
              <span className="fw-semibold d-block">Browser notifications</span>
              <span className="small" style={{ color: 'var(--text-muted)' }}>
                Show local desktop/mobile alerts when the tab is in the background
              </span>
            </span>
            <input
              type="checkbox"
              className="form-check-input"
              checked={browserNotifs}
              onChange={(e) => handleBrowserToggle(e.target.checked)}
            />
          </label>

          {notice && <div className="small" style={{ color: 'var(--warning)' }}>{notice}</div>}
        </div>
      </div>
    </div>
  );
}
