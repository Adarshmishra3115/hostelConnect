import { useEffect, useState } from 'react';
import * as fileService from '../api/fileService';
import * as chatService from '../api/chatService';
import { useAuth } from '../context/AuthContext';
import { formatBytes, formatDateTime } from '../utils/format';
import { IconDownload, IconFile } from '../components/common/Icons';

export default function FilesPage() {
  const { user } = useAuth();
  const [files, setFiles] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [query, setQuery] = useState('');
  const [convId, setConvId] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');

  const loadFiles = (q = query) =>
    fileService
      .listFiles(q)
      .then((d) => setFiles(d.files || []))
      .catch((err) => setError(err.message));

  useEffect(() => {
    loadFiles('');
    chatService
      .listConversations()
      .then((d) => {
        const list = d.conversations || [];
        setConversations(list);
        if (list[0]) setConvId(String(list[0].id));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const t = setTimeout(() => loadFiles(query), 200);
    return () => clearTimeout(t);
  }, [query]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!convId || !selectedFile) return;
    setError('');
    setProgress(0);
    try {
      await fileService.uploadFile(Number(convId), selectedFile, '', setProgress);
      setSelectedFile(null);
      await loadFiles(query);
    } catch (err) {
      setError(err.message);
    } finally {
      setProgress(null);
    }
  };

  const handleDelete = async (id) => {
    try {
      await fileService.deleteFile(id);
      setFiles((prev) => prev.filter((f) => f.id !== id));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="hc-page-scroll">
      <div className="container-fluid" style={{ maxWidth: 1000 }}>
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <h4 className="m-0 fw-bold">Shared Files</h4>
          <input
            className="hc-input"
            style={{ maxWidth: 280 }}
            placeholder="Search filenames..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        {error && <div className="alert alert-danger py-2 small">{error}</div>}

        <form onSubmit={handleUpload} className="hc-card mb-3">
          <div className="row g-2 align-items-end">
            <div className="col-12 col-md-4">
              <label className="form-label small fw-semibold mb-1">Share in conversation</label>
              <select className="hc-select" value={convId} onChange={(e) => setConvId(e.target.value)} required>
                <option value="">Select chat...</option>
                {conversations.map((c) => (
                  <option key={c.id} value={c.id}>{c.conversation_name}</option>
                ))}
              </select>
            </div>
            <div className="col-12 col-md-5">
              <label className="form-label small fw-semibold mb-1">Choose file</label>
              <input
                type="file"
                className="hc-input"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                required
              />
            </div>
            <div className="col-12 col-md-3">
              <button type="submit" className="hc-btn-primary w-100" disabled={progress !== null || !selectedFile || !convId}>
                {progress !== null ? `Uploading ${progress}%` : 'Upload & Share'}
              </button>
            </div>
          </div>
          {progress !== null && (
            <div className="progress mt-2" style={{ height: 6 }}>
              <div className="progress-bar" style={{ width: `${progress}%`, background: 'var(--accent)' }} />
            </div>
          )}
        </form>

        <div className="hc-card p-0" style={{ overflowX: 'auto' }}>
          <table className="hc-table mb-0">
            <thead>
              <tr>
                <th>File</th>
                <th>Shared In</th>
                <th>Uploader</th>
                <th>Size</th>
                <th>Uploaded</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {files.map((f) => (
                <tr key={f.id}>
                  <td>
                    <span className="d-inline-flex align-items-center gap-2">
                      <IconFile size={16} />
                      <span className="fw-semibold">{f.original_filename}</span>
                    </span>
                  </td>
                  <td>{f.message?.conversation?.conversation_name || 'Private Chat'}</td>
                  <td>{f.uploader?.full_name || 'Unknown'}</td>
                  <td>{formatBytes(f.file_size)}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(f.created_at)}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <a
                      href={fileService.downloadUrl(f.id)}
                      className="hc-btn-ghost py-1 px-2 me-1 text-decoration-none d-inline-flex align-items-center gap-1"
                      style={{ fontSize: '0.78rem' }}
                    >
                      <IconDownload size={13} /> Download
                    </a>
                    {(user?.role === 'admin' || Number(f.uploaded_by) === Number(user?.id)) && (
                      <button
                        type="button"
                        className="hc-btn-ghost py-1 px-2"
                        style={{ fontSize: '0.78rem', color: 'var(--danger)' }}
                        onClick={() => handleDelete(f.id)}
                      >
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {files.length === 0 && (
                <tr>
                  <td colSpan="6" className="text-center py-4 small" style={{ color: 'var(--text-muted)' }}>
                    No shared files yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
