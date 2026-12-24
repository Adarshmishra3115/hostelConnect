import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { IconChat } from '../components/common/Icons';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    full_name: '',
    username: '',
    hostel_block: '',
    room_number: '',
    password: '',
    confirm_password: '',
  });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (form.password !== form.confirm_password) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const data = await register(form);
      if (data.requiresApproval) {
        setNotice(data.message);
      } else {
        navigate('/');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="hc-auth-wrap">
      <div className="hc-auth-card" style={{ maxWidth: 480 }}>
        <div className="mb-3 text-center">
          <div className="hc-brand justify-content-center mb-1">
            <span className="hc-brand-badge"><IconChat size={18} /></span>
            <span>Create Student Account</span>
          </div>
          <p className="small mb-0" style={{ color: 'var(--text-secondary)' }}>
            Connect over the local hostel Wi-Fi
          </p>
        </div>

        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        {notice && (
          <div className="alert alert-success py-2 small">
            {notice} <Link to="/login" className="fw-semibold">Go to login</Link>
          </div>
        )}

        <form onSubmit={handleSubmit} className="d-flex flex-column gap-2">
          <div>
            <label className="form-label small fw-semibold mb-1">Full name</label>
            <input className="hc-input" value={form.full_name} onChange={set('full_name')} required />
          </div>
          <div>
            <label className="form-label small fw-semibold mb-1">Username</label>
            <input className="hc-input" value={form.username} onChange={set('username')} required />
          </div>
          <div className="row g-2">
            <div className="col-6">
              <label className="form-label small fw-semibold mb-1">Hostel block</label>
              <input className="hc-input" placeholder="e.g. A" value={form.hostel_block} onChange={set('hostel_block')} required />
            </div>
            <div className="col-6">
              <label className="form-label small fw-semibold mb-1">Room number</label>
              <input className="hc-input" placeholder="e.g. 204" value={form.room_number} onChange={set('room_number')} required />
            </div>
          </div>
          <div className="row g-2">
            <div className="col-6">
              <label className="form-label small fw-semibold mb-1">Password</label>
              <input type="password" className="hc-input" value={form.password} onChange={set('password')} minLength={8} required />
            </div>
            <div className="col-6">
              <label className="form-label small fw-semibold mb-1">Confirm password</label>
              <input type="password" className="hc-input" value={form.confirm_password} onChange={set('confirm_password')} minLength={8} required />
            </div>
          </div>
          <button type="submit" className="hc-btn-primary w-100 py-2 mt-2" disabled={busy}>
            {busy ? 'Creating...' : 'Register'}
          </button>
        </form>

        <div className="text-center mt-3 small" style={{ color: 'var(--text-secondary)' }}>
          Already registered? <Link to="/login" className="fw-semibold">Sign in</Link>
        </div>
      </div>
    </div>
  );
}
