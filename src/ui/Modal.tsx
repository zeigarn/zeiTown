import { useEffect, useRef, type ReactNode } from "react";

/** A native modal dialog: focus is trapped, Escape closes it, the page behind is inert. */
export function Modal({ open, onClose, label, children, wide }: { open: boolean; onClose: () => void; label: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={`modal${wide ? " is-wide" : ""}`}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      {open && children}
    </dialog>
  );
}

export function Confirm({ open, text, yes, no, onYes, onNo }: { open: boolean; text: string; yes: string; no: string; onYes: () => void; onNo: () => void }) {
  return (
    <Modal open={open} onClose={onNo} label={text}>
      <p className="modal-text">{text}</p>
      <div className="actions">
        <button type="button" className="btn primary" onClick={onYes}>
          {yes}
        </button>
        <button type="button" className="btn" onClick={onNo} autoFocus>
          {no}
        </button>
      </div>
    </Modal>
  );
}
