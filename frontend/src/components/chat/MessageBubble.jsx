import { downloadUrl, previewUrl } from '../../api/fileService';
import { formatBytes, formatTime } from '../../utils/format';
import { IconDownload, IconFile } from '../common/Icons';

export default function MessageBubble({ message, isOwn, isGroup, canDelete, onReply, onDelete, onPreviewImage }) {
  const attachments = message.attachments || [];

  return (
    <div className={`hc-msg-row ${isOwn ? 'own' : 'other'}`}>
      <div className={`hc-bubble ${isOwn ? 'own' : 'other'} ${message.is_deleted ? 'deleted' : ''}`}>
        {isGroup && !isOwn && message.sender && (
          <div className="hc-bubble-sender">{message.sender.full_name}</div>
        )}

        {message.replyTo && !message.is_deleted && (
          <div className="hc-bubble-reply">
            <div className="fw-semibold">{message.replyTo.sender?.full_name || 'Message'}</div>
            <div className="text-truncate" style={{ maxWidth: 280 }}>
              {message.replyTo.message_content || '[attachment]'}
            </div>
          </div>
        )}

        {!message.is_deleted &&
          attachments.map((att) => {
            const isImage = att.mime_type?.startsWith('image/');
            const isVideo = att.mime_type?.startsWith('video/');
            if (isImage) {
              return (
                <div key={att.id}>
                  <img
                    src={previewUrl(att.id)}
                    alt={att.original_filename}
                    className="hc-img-preview"
                    onClick={() => onPreviewImage(previewUrl(att.id), att.original_filename)}
                  />
                  <a
                    href={downloadUrl(att.id)}
                    className="small d-inline-flex align-items-center gap-1 mb-1"
                    style={{ textDecoration: 'none' }}
                  >
                    <IconDownload size={13} /> {att.original_filename} ({formatBytes(att.file_size)})
                  </a>
                </div>
              );
            }
            if (isVideo) {
              return (
                <div key={att.id} className="mb-1">
                  <video src={previewUrl(att.id)} controls style={{ maxWidth: 300, maxHeight: 220, borderRadius: 8 }} />
                  <div className="small">
                    <a href={downloadUrl(att.id)}>{att.original_filename}</a> ({formatBytes(att.file_size)})
                  </div>
                </div>
              );
            }
            return (
              <a
                key={att.id}
                href={downloadUrl(att.id)}
                className="d-flex align-items-center gap-2 p-2 rounded mb-1 text-decoration-none"
                style={{ background: 'rgba(15, 118, 110, 0.08)', color: 'var(--text-primary)' }}
              >
                <IconFile size={20} />
                <div style={{ minWidth: 0 }}>
                  <div className="small fw-semibold text-truncate" style={{ maxWidth: 230 }}>
                    {att.original_filename}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {formatBytes(att.file_size)}
                  </div>
                </div>
                <IconDownload size={16} />
              </a>
            );
          })}

        {message.message_content && (
          <div style={{ whiteSpace: 'pre-wrap', fontSize: '0.92rem' }}>{message.message_content}</div>
        )}

        <div className="hc-bubble-foot">
          <span>{formatTime(message.created_at)}</span>
        </div>
      </div>

      {!message.is_deleted && (
        <div className="hc-bubble-actions">
          <button type="button" onClick={() => onReply(message)}>Reply</button>
          {canDelete && (
            <button type="button" style={{ color: 'var(--danger)' }} onClick={() => onDelete(message.id)}>
              Delete
            </button>
          )}
        </div>
      )}
    </div>
  );
}
