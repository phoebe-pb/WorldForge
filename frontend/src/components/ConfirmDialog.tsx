import { AlertTriangle, X } from "lucide-react";

type ConfirmDialogProps = {
  cancelLabel?: string;
  confirmLabel: string;
  isSubmitting?: boolean;
  message: string;
  title: string;
  tone?: "danger" | "neutral";
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmDialog({
  cancelLabel = "Cancel",
  confirmLabel,
  isSubmitting = false,
  message,
  title,
  tone = "neutral",
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <div className="modal-backdrop confirm-dialog-backdrop" role="presentation" onMouseDown={onCancel}>
      <section
        className={`modal confirm-dialog ${tone}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-message"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="confirm-dialog-heading">
          <div className="confirm-dialog-icon" aria-hidden="true">
            <AlertTriangle size={22} />
          </div>
          <button type="button" className="icon-button" onClick={onCancel} aria-label="Close confirmation">
            <X size={18} />
          </button>
        </div>
        <h2 id="confirm-dialog-title">{title}</h2>
        <p id="confirm-dialog-message">{message}</p>
        <div className="modal-actions confirm-dialog-actions">
          <button type="button" className="secondary-action" disabled={isSubmitting} onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={tone === "danger" ? "danger-button" : undefined}
            disabled={isSubmitting}
            onClick={onConfirm}
          >
            {isSubmitting ? "Working..." : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
