import { UserPlus, X } from "lucide-react";

type Props = {
  action: string;
  onClose: () => void;
  onRegister: () => void;
};

export function RegistrationPrompt({ action, onClose, onRegister }: Props) {
  return (
    <div className="registration-prompt-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="registration-prompt"
        role="dialog"
        aria-modal="true"
        aria-labelledby="registration-prompt-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button type="button" className="registration-prompt-close" onClick={onClose} aria-label="Close registration prompt">
          <X size={20} />
        </button>
        <div className="registration-prompt-icon"><UserPlus size={34} /></div>
        <h2 id="registration-prompt-title">Register an account to continue</h2>
        <p>You need a registered account to {action}. Registration only takes a moment.</p>
        <div className="registration-prompt-actions">
          <button type="button" className="secondary-action" onClick={onClose}>Keep exploring</button>
          <button type="button" className="registration-prompt-primary" onClick={onRegister}>Go to Register</button>
        </div>
      </section>
    </div>
  );
}
