import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import * as userService from '../api/userService';
import Avatar from '../components/common/Avatar';

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({
    full_name: user?.full_name || '',
    hostel_block: user?.hostel_block || '',
    room_number: user?.room_number || '',
  });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setMsg('');
    setError('');
    setBusy(true);
    try {
      const data = await userService.updateMe(form);
      setUser(data.user);
      setMsg('Profile updated.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleAvatar = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setMsg('');
    setError('');
    try {
      const data = await userService.uploadAvatar(file);
      setUser(data.user);
      setMsg('Avatar updated.');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="hc-page-scroll">
      <div className="container" style={{ maxWidth: 560 }}>
        <h4 className="fw-bold mb-3">My Profile</h4>
        <div className="hc-card">
          <div className="d-flex align-items-center gap-3 mb-4">
            <Avatar user={user} size={68} />
            <div>
              <div className="fw-bold fs-5">{user?.full_name}</div>
              <div className="small" style={{ color: 'var(--text-muted)' }}>
                @{user?.username} · {user?.role}
              </div>
              <label className="hc-btn-ghost py-1 px-2 mt-2 d-inline-block small" style={{ cursor: 'pointer' }}>
                Change photo
                <input type="file" accept="image/jpeg,image/png" hidden onChange={handleAvatar} />
              </label>
            </div>
          </div>

          {msg && <div className="alert alert-success py-2 small">{msg}</div>}
          {error && <div className="alert alert-danger py-2 small">{error}</div>}

          <form onSubmit={handleSave} className="d-flex flex-column gap-3">
            <div>
              <label className="form-label small fw-semibold mb-1">Full name</label>
              <input
                className="hc-input"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                required
              />
            </div>
            <div className="row g-2">
              <div className="col-6">
                <label className="form-label small fw-semibold mb-1">Hostel block</label>
                <input
                  className="hc-input"
                  value={form.hostel_block}
                  onChange={(e) => setForm({ ...form, hostel_block: e.target.value })}
                  required
                />
              </div>
              <div className="col-6">
                <label className="form-label small fw-semibold mb-1">Room number</label>
                <input
                  className="hc-input"
                  value={form.room_number}
                  onChange={(e) => setForm({ ...form, room_number: e.target.value })}
                  required
                />
              </div>
            </div>
            <div>
              <button type="submit" className="hc-btn-primary" disabled={busy}>
                {busy ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
