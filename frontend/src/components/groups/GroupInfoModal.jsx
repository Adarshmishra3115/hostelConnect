import { useEffect, useState } from 'react';
import Modal from '../common/Modal';
import Avatar from '../common/Avatar';
import * as groupService from '../../api/groupService';
import * as userService from '../../api/userService';
import { useAuth } from '../../context/AuthContext';

export default function GroupInfoModal({ groupId, onClose, onUpdated }) {
  const { user } = useAuth();
  const [group, setGroup] = useState(null);
  const [name, setName] = useState('');
  const [candidates, setCandidates] = useState([]);
  const [addId, setAddId] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const data = await groupService.getGroup(groupId);
      setGroup(data.group);
      setName(data.group.conversation_name || '');
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    load();
    userService.listUsers().then((d) => setCandidates(d.users || [])).catch(() => {});
  }, [groupId]);

  const myMember = group?.members?.find((m) => Number(m.user_id) === Number(user?.id));
  const canManage = user?.role === 'admin' || myMember?.role === 'admin';

  const handleRename = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await groupService.renameGroup(groupId, name.trim());
      await load();
      onUpdated();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAdd = async () => {
    if (!addId) return;
    setError('');
    try {
      await groupService.addMembers(groupId, [Number(addId)]);
      setAddId('');
      await load();
      onUpdated();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRemove = async (memberId) => {
    setError('');
    try {
      await groupService.removeMember(groupId, memberId);
      if (Number(memberId) === Number(user?.id)) {
        onUpdated(true);
        onClose();
      } else {
        await load();
        onUpdated();
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const existingIds = new Set((group?.members || []).map((m) => Number(m.user_id)));
  const available = candidates.filter((u) => !existingIds.has(Number(u.id)));

  return (
    <Modal title="Group Info" onClose={onClose}>
      {error && <div className="alert alert-danger py-2">{error}</div>}
      {!group ? (
        <div className="py-3 text-center small" style={{ color: 'var(--text-muted)' }}>Loading...</div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {canManage ? (
            <form onSubmit={handleRename} className="d-flex gap-2">
              <input className="hc-input" value={name} onChange={(e) => setName(e.target.value)} />
              <button type="submit" className="hc-btn-primary">Rename</button>
            </form>
          ) : (
            <div className="fw-bold fs-5">{group.conversation_name}</div>
          )}

          {canManage && available.length > 0 && (
            <div className="d-flex gap-2">
              <select className="hc-select" value={addId} onChange={(e) => setAddId(e.target.value)}>
                <option value="">Add a student...</option>
                {available.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name} ({u.hostel_block}-{u.room_number})
                  </option>
                ))}
              </select>
              <button type="button" className="hc-btn-ghost" onClick={handleAdd} disabled={!addId}>
                Add
              </button>
            </div>
          )}

          <div>
            <div className="small fw-semibold mb-2" style={{ color: 'var(--text-muted)' }}>
              Members ({group.members.length})
            </div>
            <div className="d-flex flex-column gap-2">
              {group.members.map((m) => (
                <div key={m.user_id} className="d-flex align-items-center justify-content-between p-2 rounded" style={{ background: 'var(--bg-surface-alt)' }}>
                  <div className="d-flex align-items-center gap-2">
                    <Avatar user={m.user} size={34} showPresence isOnline={m.user?.is_online} />
                    <div>
                      <div className="fw-semibold small">
                        {m.user?.full_name || 'Student'}
                        {m.role === 'admin' && (
                          <span className="ms-1 badge" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>admin</span>
                        )}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        @{m.user?.username} · {m.user?.hostel_block}-{m.user?.room_number}
                      </div>
                    </div>
                  </div>
                  {(canManage || Number(m.user_id) === Number(user?.id)) && (
                    <button
                      type="button"
                      className="hc-btn-ghost py-1 px-2"
                      style={{ fontSize: '0.75rem', color: 'var(--danger)' }}
                      onClick={() => handleRemove(m.user_id)}
                    >
                      {Number(m.user_id) === Number(user?.id) ? 'Leave' : 'Remove'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
