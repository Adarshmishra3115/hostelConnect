import { IconX } from './Icons';

export default function Modal({ title, onClose, children }) {
  return (
    <div className="hc-modal-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="hc-modal" onClick={(e) => e.stopPropagation()}>
        <div className="d-flex align-items-center justify-content-between mb-3">
          <h5 className="m-0 fw-bold">{title}</h5>
          <button type="button" className="hc-btn-icon" onClick={onClose} aria-label="Close modal">
            <IconX />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
