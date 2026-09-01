'use client';

import { X } from 'lucide-react';

export function ConfirmModal({
  title,
  message,
  confirmLabel = 'Delete',
  danger = true,
  onCancel,
  onConfirm,
  busy,
}: {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  busy?: boolean;
}) {
  return (
    <div className="overlay" role="dialog" aria-modal>
      <div className="modal">
        <header>
          <h2>{title}</h2>
          <button className="btn btn-icon btn-ghost" type="button" onClick={onCancel} aria-label="Close">
            <X size={16} />
          </button>
        </header>
        <div className="body">
          <p>{message}</p>
          {danger ? <p className="error">This action cannot be undone.</p> : null}
        </div>
        <footer>
          <button className="btn" type="button" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button
            className={danger ? 'btn btn-danger' : 'btn btn-primary'}
            type="button"
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? 'Working…' : confirmLabel}
          </button>
        </footer>
      </div>
    </div>
  );
}

export function FormModal({
  title,
  children,
  onCancel,
  onSubmit,
  submitLabel = 'Save',
  busy,
  wide,
}: {
  title: string;
  children: React.ReactNode;
  onCancel: () => void;
  onSubmit: () => void;
  submitLabel?: string;
  busy?: boolean;
  wide?: boolean;
}) {
  return (
    <div className="overlay" role="dialog" aria-modal>
      <form
        className={`modal ${wide ? 'modal-lg' : ''}`}
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <header>
          <h2>{title}</h2>
          <button className="btn btn-icon btn-ghost" type="button" onClick={onCancel} aria-label="Close">
            <X size={16} />
          </button>
        </header>
        <div className="body">{children}</div>
        <footer>
          <button className="btn" type="button" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button className="btn btn-primary" type="submit" disabled={busy}>
            {busy ? 'Saving…' : submitLabel}
          </button>
        </footer>
      </form>
    </div>
  );
}

export function EditorModal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="overlay" role="dialog" aria-modal>
      <div className="modal modal-xl">
        <header>
          <h2>{title}</h2>
          <button className="btn btn-icon btn-ghost" type="button" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </header>
        <div className="body">{children}</div>
      </div>
    </div>
  );
}

export function ViewDrawer({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <>
      <div className="drawer-overlay" onClick={onClose} />
      <aside className="drawer">
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2>{title}</h2>
          <button className="btn btn-icon btn-ghost" type="button" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </header>
        <div className="body" style={{ overflow: 'auto' }}>
          {children}
        </div>
      </aside>
    </>
  );
}
