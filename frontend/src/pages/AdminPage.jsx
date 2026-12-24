import { useEffect, useState } from 'react';
import * as adminService from '../api/adminService';
import * as notificationService from '../api/notificationService';
import * as fileService from '../api/fileService';
import { formatBytes, formatDateTime } from '../utils/format';

export default function AdminPage() {
  const [tab, setTab] = useState('users');
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [userFilter, setUserFilter] = useState('');
  const [userQuery, setUserQuery] = useState('');
  const [announcements, setAnnouncements] = useState([]);
  const [groups, setGroups] = useState([]);
  const [messages, setMessages] = useState([]);
  const [files, setFiles] = useState([]);
  const [annForm, setAnnForm] = useState({ title: '', content: '' });
  const [groupName, setGroupName] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadStats = () => adminService.getStats().then(setOverview).catch((e) => setError(e.message));
  const loadUsers = () =>
    adminService
      .listUsers({ status: userFilter, q: userQuery })
      .then((d) => setUsers(d.users || []))
      .catch((e) => setError(e.message));

  useEffect(() => {
    loadStats();
    loadUsers();
    notificationService.listAnnouncements().then((d) => setAnnouncements(d.announcements || [])).catch(() => {});
    adminService.listGroups().then((d) => setGroups(d.groups || [])).catch(() => {});
    adminService.listMessages().then((d) => setMessages(d.messages || [])).catch(() => {});
    adminService.listFiles().then((d) => setFiles(d.files || [])).catch(() => {});
  }, []);

  useEffect(() => {
    loadUsers();
  }, [userFilter, userQuery]);

  const setStatus = async (id, status) => {
    setError('');
    try {
      await adminService.updateUserStatus(id, status);
      await Promise.all([loadUsers(), loadStats()]);
    } catch (err) {
      setError(err.message);
    }
  };

  const publishAnnouncement = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      const data = await adminService.createAnnouncement(annForm);
      setAnnouncements((prev) => [data.announcement, ...prev]);
      setAnnForm({ title: '', content: '' });
      setMsg('Announcement published to all residents.');
    } catch (err) {
      setError(err.message);
    }
  };

  const createOfficial = async (e) => {
    e.preventDefault();
    if (!groupName.trim()) return;
    setError('');
    try {
      const data = await adminService.createOfficialGroup({ name: groupName.trim(), member_ids: [] });
      setGroups((prev) => [data.group, ...prev]);
      setGroupName('');
      loadStats();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleSetting = async (key, value) => {
    setError('');
    try {
      const data = await adminService.updateSettings({ [key]: value });
      setOverview((prev) => ({ ...prev, settings: data.settings }));
    } catch (err) {
      setError(err.message);
    }
  };

  const stats = overview?.stats || {};
  const lanUrls = overview?.server?.lan_urls || [];

  return (
    <div className="hc-page-scroll">
      <div className="container-fluid" style={{ maxWidth: 1120 }}>
        <h4 className="fw-bold mb-3">Admin Dashboard</h4>

        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        {msg && <div className="alert alert-success py-2 small">{msg}</div>}

        <div className="hc-card mb-3" style={{ background: 'var(--accent-soft)' }}>
          <div className="fw-bold small text-uppercase mb-1" style={{ color: 'var(--accent)' }}>
            HostelConnect Is Running
          </div>
          {lanUrls.length > 0 ? (
            <div className="d-flex flex-wrap gap-3">
              {lanUrls.map((u) => (
                <div key={u.url}>
                  <span className="small" style={{ color: 'var(--text-secondary)' }}>{u.interface}: </span>
                  <code className="fw-bold">{u.url}</code>
                </div>
              ))}
            </div>
          ) : (
            <code>http://localhost:{overview?.server?.port || 5000}</code>
          )}
        </div>

        <div className="row g-2 mb-3">
          {[
            ['Total Students', stats.total_students ?? '-'],
            ['Online Now', stats.online_users ?? '-'],
            ['Offline', stats.offline_users ?? '-'],
            ['Pending Approvals', stats.pending_students ?? '-'],
            ['Conversations', stats.total_conversations ?? '-'],
            ['Groups', stats.total_groups ?? '-'],
            ['Messages', stats.total_messages ?? '-'],
            ['Files / Storage', `${stats.total_files ?? 0} (${formatBytes(stats.storage_usage_bytes)})`],
          ].map(([label, val]) => (
            <div key={label} className="col-6 col-md-3">
              <div className="hc-stat-card">
                <div className="hc-stat-label">{label}</div>
                <div className="hc-stat-value">{val}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="d-flex flex-wrap gap-2 mb-3">
          {[
            ['users', 'Students'],
            ['announcements', 'Announcements'],
            ['groups', 'Groups'],
            ['messages', 'Moderation'],
            ['files', 'Files'],
            ['settings', 'Settings'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={tab === id ? 'hc-btn-primary py-1 px-3' : 'hc-btn-ghost py-1 px-3'}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'users' && (
          <div className="hc-card">
            <div className="d-flex flex-wrap gap-2 mb-3">
              <input
                className="hc-input"
                style={{ maxWidth: 260 }}
                placeholder="Search students..."
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
              />
              <select
                className="hc-select"
                style={{ maxWidth: 180 }}
                value={userFilter}
                onChange={(e) => setUserFilter(e.target.value)}
              >
                <option value="">All statuses</option>
                <option value="pending">Pending</option>
                <option value="active">Active</option>
                <option value="deactivated">Deactivated</option>
              </select>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="hc-table">
                <thead>
                  <tr><th>Name</th><th>Username</th><th>Room</th><th>Role</th><th>Status</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td>{u.full_name} {u.is_online && <span className="badge bg-success ms-1">online</span>}</td>
                      <td>@{u.username}</td>
                      <td>{u.hostel_block}-{u.room_number}</td>
                      <td>{u.role}</td>
                      <td>{u.account_status}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {u.account_status !== 'active' && (
                          <button type="button" className="hc-btn-primary py-1 px-2 me-1 small" onClick={() => setStatus(u.id, 'active')}>
                            Approve / Activate
                          </button>
                        )}
                        {u.account_status !== 'deactivated' && u.role !== 'admin' && (
                          <button type="button" className="hc-btn-ghost py-1 px-2 small" style={{ color: 'var(--danger)' }} onClick={() => setStatus(u.id, 'deactivated')}>
                            Deactivate
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'announcements' && (
          <div className="hc-card">
            <form onSubmit={publishAnnouncement} className="d-flex flex-column gap-2 mb-4">
              <input
                className="hc-input"
                placeholder="Announcement title"
                value={annForm.title}
                onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                required
              />
              <textarea
                className="hc-textarea"
                rows={3}
                placeholder="Announcement content..."
                value={annForm.content}
                onChange={(e) => setAnnForm({ ...annForm, content: e.target.value })}
                required
              />
              <div>
                <button type="submit" className="hc-btn-primary">Publish Announcement</button>
              </div>
            </form>
            {announcements.map((a) => (
              <div key={a.id} className="d-flex justify-content-between align-items-start py-2" style={{ borderTop: '1px solid var(--border)' }}>
                <div>
                  <div className="fw-bold">{a.title}</div>
                  <div className="small">{a.content}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{formatDateTime(a.created_at)}</div>
                </div>
                <button
                  type="button"
                  className="hc-btn-ghost py-1 px-2 small"
                  style={{ color: 'var(--danger)' }}
                  onClick={async () => {
                    await adminService.deleteAnnouncement(a.id);
                    setAnnouncements((p) => p.filter((x) => x.id !== a.id));
                  }}
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}

        {tab === 'groups' && (
          <div className="hc-card">
            <form onSubmit={createOfficial} className="d-flex gap-2 mb-3">
              <input
                className="hc-input"
                placeholder="New official group name (e.g. Hostel Notices)"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                required
              />
              <button type="submit" className="hc-btn-primary flex-shrink-0">Create Official Group</button>
            </form>
            <table className="hc-table">
              <thead><tr><th>Name</th><th>Type</th><th>Created</th></tr></thead>
              <tbody>
                {groups.map((g) => (
                  <tr key={g.id}>
                    <td className="fw-semibold">{g.conversation_name}</td>
                    <td>{g.is_official ? 'Official' : 'Student'}</td>
                    <td>{formatDateTime(g.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'messages' && (
          <div className="hc-card" style={{ overflowX: 'auto' }}>
            <table className="hc-table">
              <thead><tr><th>Sender</th><th>Chat</th><th>Message</th><th>Time</th><th /></tr></thead>
              <tbody>
                {messages.map((m) => (
                  <tr key={m.id}>
                    <td>{m.sender?.full_name || 'Deleted'}</td>
                    <td>{m.conversation?.conversation_name || 'Private'}</td>
                    <td style={{ maxWidth: 340 }}>{m.message_content || `[${m.message_type}]`}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(m.created_at)}</td>
                    <td>
                      <button
                        type="button"
                        className="hc-btn-ghost py-1 px-2 small"
                        style={{ color: 'var(--danger)' }}
                        onClick={async () => {
                          await adminService.deleteMessage(m.id);
                          setMessages((p) => p.filter((x) => x.id !== m.id));
                          loadStats();
                        }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'files' && (
          <div className="hc-card" style={{ overflowX: 'auto' }}>
            <table className="hc-table">
              <thead><tr><th>Filename</th><th>Uploader</th><th>Size</th><th>Time</th><th /></tr></thead>
              <tbody>
                {files.map((f) => (
                  <tr key={f.id}>
                    <td><a href={fileService.downloadUrl(f.id)}>{f.original_filename}</a></td>
                    <td>{f.uploader?.full_name || 'Unknown'}</td>
                    <td>{formatBytes(f.file_size)}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(f.created_at)}</td>
                    <td>
                      <button
                        type="button"
                        className="hc-btn-ghost py-1 px-2 small"
                        style={{ color: 'var(--danger)' }}
                        onClick={async () => {
                          await fileService.deleteFile(f.id);
                          setFiles((p) => p.filter((x) => x.id !== f.id));
                          loadStats();
                        }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'settings' && overview?.settings && (
          <div className="hc-card d-flex flex-column gap-3" style={{ maxWidth: 520 }}>
            <label className="d-flex align-items-center justify-content-between m-0" style={{ cursor: 'pointer' }}>
              <span>
                <span className="fw-semibold d-block">Require admin approval for new registrations</span>
                <span className="small" style={{ color: 'var(--text-muted)' }}>New accounts start as pending until approved</span>
              </span>
              <input
                type="checkbox"
                className="form-check-input"
                checked={Boolean(overview.settings.registrationRequiresApproval)}
                onChange={(e) => toggleSetting('registrationRequiresApproval', e.target.checked)}
              />
            </label>
            <label className="d-flex align-items-center justify-content-between m-0" style={{ cursor: 'pointer' }}>
              <span>
                <span className="fw-semibold d-block">Allow students to create groups</span>
                <span className="small" style={{ color: 'var(--text-muted)' }}>Admins can always create official groups</span>
              </span>
              <input
                type="checkbox"
                className="form-check-input"
                checked={Boolean(overview.settings.allowStudentGroups)}
                onChange={(e) => toggleSetting('allowStudentGroups', e.target.checked)}
              />
            </label>
          </div>
        )}
      </div>
    </div>
  );
}
