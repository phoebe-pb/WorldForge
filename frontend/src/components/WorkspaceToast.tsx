import { X } from "lucide-react";

type Props = {
  message: string;
  type: "success" | "error";
  onDismiss: () => void;
};

export function WorkspaceToast({ message, type, onDismiss }: Props) {
  return <div className={`toast ${type}`} role="status" aria-live="polite">
    <p>{message}</p>
    <button type="button" className="toast-close" onClick={onDismiss} aria-label="Dismiss message"><X size={16}/></button>
  </div>;
}
