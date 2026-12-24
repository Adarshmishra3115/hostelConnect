import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { IconChat } from '../components/common/Icons';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(form);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="hc-auth-wrap">
      <div className="hc-auth-card">
        <div className="mb-4 text-center">
          <div className="hc-brand justify-content-center mb-2">
            <span className="hc-brand-badge"><IconChat size={18} /></span>
            <span>HostelConnect</span>
          </div>
          <p className="small mb-0" style={{ color: 'var(--text-secondary)' }}>
            Offline LAN messaging &amp; file sharing for hostel residents
          </p>
        </div>

        {error && <div className="alert alert-danger py-2 small">{error}</div>}

        <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
          <div>
            <label className="form-label small fw-semibold mb-1">Username</label>
            <input
              className="hc-input"
              autoComplete="username"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="form-label small fw-semibold mb-1">Password</label>
            <input
              type="password"
              className="hc-input"
              autoComplete="current-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
          </div>
          <button type="submit" className="hc-btn-primary w-100 py-2" disabled={busy}>
            {busy ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="text-center mt-3 small" style={{ color: 'var(--text-secondary)' }}>
          New to the hostel? <Link to="/register" className="fw-semibold">Create an account</Link>
        </div>
      </div>
    </div>
  );
}
