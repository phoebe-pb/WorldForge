import { FormEvent } from "react";
import { BookOpen } from "lucide-react";

type AuthPanelProps = {
  isSubmitting: boolean;
  message: string;
  mode: "login" | "register";
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onSwitchMode: (mode: "login" | "register") => void;
  onResetLocalPassword: (form: HTMLFormElement | null) => void;
};

export function AuthPanel({
  isSubmitting,
  message,
  mode,
  onSubmit,
  onSwitchMode,
  onResetLocalPassword,
}: AuthPanelProps) {
  return (
    <main className="auth-shell">
      <section className="auth-panel">
        <BookOpen aria-hidden="true" />
        <h1>Worldbuilding Platform</h1>
        <div className="segmented">
          <button type="button" className={mode === "login" ? "active" : ""} onClick={() => onSwitchMode("login")}>Login</button>
          <button type="button" className={mode === "register" ? "active" : ""} onClick={() => onSwitchMode("register")}>Register</button>
        </div>
        <form key={mode} onSubmit={onSubmit} id="auth-form">
          {mode === "register" && <input name="display_name" placeholder="Display name" required />}
          <input name="email" type="email" placeholder="Email" required />
          <input name="password" type="password" placeholder={mode === "login" ? "Password or new local password" : "Password"} required />
          {mode === "register" && (
            <>
              <input name="confirm_password" type="password" placeholder="Enter password again" required />
              <p className="password-rule">Use at least 8 characters with uppercase, lowercase, and a number.</p>
            </>
          )}
          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Working..." : mode === "login" ? "Login" : "Create account"}
          </button>
          {mode === "login" && (
            <>
              <p className="password-rule">If this local test account will not log in, enter a new strong password and use reset.</p>
              <button type="button" className="secondary-action" disabled={isSubmitting} onClick={(event) => onResetLocalPassword(event.currentTarget.form)}>
                Reset local password
              </button>
            </>
          )}
        </form>
        {message && <p className="message">{message}</p>}
      </section>
    </main>
  );
}
