import { useEffect, useState } from 'react';
import Modal from '../common/Modal';
import * as userService from '../../api/userService';
import * as groupService from '../../api/groupService';
import { useAuth } from '../../context/AuthContext';

export default function GroupCreateModal({ onClose, onCreated }) {
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [users, setUsers] = useState([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(new Set());
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    userService
      .listUsers(query)
      .then((d) => setUsers((d.users || []).filter((u) => u.id !== user?.id)))
      .catch(() => {});
  }, [query, user?.id]);

  const toggle = (id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError('Group name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      const data = await groupService.createGroup({
        name: name.trim(),
        member_ids: Array.from(selected),
      });
      onCreated(data.group);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title="Create Group" onClose={onClose}>
      <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
        {error && <div className="alert alert-danger py-2 mb-0">{error}</div>}
        <div>
          <label className="form-label fw-semibold small">Group name</label>
          <input
            className="hc-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Block B Study Group"
            required
          />
        </div>
        <div>
          <label className="form-label fw-semibold small">Add members ({selected.size} selected)</label>
          <input
            className="hc-input mb-2"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search students..."
          />
          <div style={{ maxHeight: 220, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 8 }}>
            {users.map((u) => (
              <label
                key={u.id}
                className="d-flex align-items-center justify-content-between px-3 py-2 m-0"
                style={{ borderBottom: '1px solid var(--border)', cursor: 'pointer' }}
              >
                <span>
                  <span className="fw-semibold">{u.full_name}</span>{' '}
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    ({u.hostel_block}-{u.room_number})
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={selected.has(u.id)}
                  onChange={() => toggle(u.id)}
                />
              </label>
            ))}
            {users.length === 0 && (
              <div className="p-3 text-center small" style={{ color: 'var(--text-muted)' }}>
                No students found.
              </div>
            )}
          </div>
        </div>
        <div className="d-flex justify-content-end gap-2">
          <button type="button" className="hc-btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="hc-btn-primary" disabled={saving}>
            {saving ? 'Creating...' : 'Create Group'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
