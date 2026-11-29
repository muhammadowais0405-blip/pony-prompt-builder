export function ConfirmModal({ title, message, confirmLabel = 'Confirm', onConfirm, onClose, children }) {
  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center modal-backdrop" onClick={onClose}>
      <div className="fade-slide-in rounded-2xl shadow-2xl w-80 overflow-hidden"
        style={{ background: '#1c2030', border: '1px solid var(--border-strong)' }}
        onClick={e => e.stopPropagation()}>
        <div className="flex items-start gap-4 p-5 pb-4">
          <div className="w-10 h-10 rounded-full flex-shrink-0 flex items-center justify-center text-lg font-bold"
            style={{ background: '#92400e', color: '#fbbf24' }}>!</div>
          <div className="flex-1 min-w-0 pt-0.5">
            <h3 className="font-bold text-sm mb-1.5" style={{ color: 'var(--text-white)' }}>{title}</h3>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{message}</p>
          </div>
        </div>
        {children && <div className="px-5 pb-3">{children}</div>}
        <div className="flex gap-2 px-5 pb-5">
          <button onClick={onClose} className="flex-1 py-2 rounded-xl text-sm font-semibold transition-fast"
            style={{ background: 'var(--bg-hover)', color: 'var(--text-primary)', border: '1px solid var(--border-default)' }}>
            Cancel
          </button>
          <button onClick={() => { onConfirm(); onClose(); }}
            className="flex-1 py-2 rounded-xl text-sm font-bold transition-fast hover:brightness-110"
            style={{ background: 'var(--accent-primary)', color: '#fff' }}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}