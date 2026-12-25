'use client';

import { useEffect } from 'react';

type Props = {
  open: boolean;
  title?: string;
  message: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/** Hộp thoại xác nhận dùng chung (Esc = huỷ, bấm nền = huỷ). */
export default function ConfirmDialog({ open, title = 'Xác nhận', message, confirmText = 'Đồng ý', cancelText = 'Huỷ', danger, busy, onConfirm, onCancel }: Props) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onCancel]);
  if (!open) return null;
  return (
    <div className="cd-back" onMouseDown={onCancel} role="presentation">
      <div className="cd-box glass" role="alertdialog" aria-modal="true" aria-labelledby="cd-t" onMouseDown={(e) => e.stopPropagation()}>
        <h3 id="cd-t">{title}</h3>
        <p>{message}</p>
        <div className="cd-act">
          <button type="button" className="cd-no" onClick={onCancel} disabled={busy}>{cancelText}</button>
          <button type="button" className={`cd-yes${danger ? ' danger' : ''}`} onClick={onConfirm} disabled={busy} autoFocus>{busy ? 'Đang xử lý…' : confirmText}</button>
        </div>
      </div>
    </div>
  );
}
