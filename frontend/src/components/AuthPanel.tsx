import { FormEvent, useState } from "react";
import { BookOpen, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";

import logoUrl from "../../assets/Logo.png";

type AuthPanelProps = {
  isSubmitting: boolean;
  message: string;
  mode: "login" | "register";
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onSwitchMode: (mode: "login" | "register") => void;
  onResetLocalPassword: (form: HTMLFormElement | null) => void;
  onExploreWorlds?: () => void;
};

export function AuthPanel({ isSubmitting, message, mode, onSubmit, onSwitchMode, onResetLocalPassword, onExploreWorlds }: AuthPanelProps) {
  const [showPassword, setShowPassword] = useState(false);
  const isLogin = mode === "login";

  return (
    <main className="auth-shell">
      <header className="auth-header">
        <button type="button" className="auth-brand" onClick={() => onSwitchMode("login")}>
          <img src={logoUrl} alt="WorldForge" />
        </button>
        <nav className="auth-nav" aria-label="Main navigation">
          <button type="button">Features</button>
          <button type="button" onClick={onExploreWorlds}>Explore Worlds</button>
          <button type="button" className="auth-header-login" onClick={() => onSwitchMode("login")}>Log in</button>
        </nav>
      </header>

      <section className="auth-main">
        <div className="auth-welcome">
          <h1>{isLogin ? "Welcome back!" : "Create your account"}</h1>
          <p>{isLogin ? "Log in to continue your journey." : "Start building extraordinary worlds."}</p>
        </div>

        <div className="auth-panel">
          <BookOpen className="auth-card-icon" size={28} strokeWidth={1.8} aria-hidden="true" />
          <h2>Worldbuilding Platform</h2>
          <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
            <button type="button" role="tab" aria-selected={isLogin} className={isLogin ? "active" : ""} onClick={() => onSwitchMode("login")}>Login</button>
            <button type="button" role="tab" aria-selected={!isLogin} className={!isLogin ? "active" : ""} onClick={() => onSwitchMode("register")}>Register</button>
          </div>

          <form key={mode} onSubmit={onSubmit} id="auth-form">
            {!isLogin && <div className="auth-input"><input name="display_name" placeholder="Display name" aria-label="Display name" required /></div>}
            <div className="auth-input"><Mail size={20} aria-hidden="true" /><input name="email" type="email" placeholder="Email address" aria-label="Email address" required /></div>
            <div className="auth-input">
              <LockKeyhole size={20} aria-hidden="true" />
              <input name="password" type={showPassword ? "text" : "password"} placeholder={isLogin ? "Password or new local password" : "Password"} aria-label="Password" required />
              <button type="button" className="auth-eye" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={20} /> : <Eye size={20} />}</button>
            </div>
            {!isLogin && <><div className="auth-input"><LockKeyhole size={20} aria-hidden="true" /><input name="confirm_password" type={showPassword ? "text" : "password"} placeholder="Confirm password" aria-label="Confirm password" required /></div><p className="auth-password-rule">Use at least 8 characters with uppercase, lowercase, and a number.</p></>}
            <button type="submit" className="auth-submit" disabled={isSubmitting}>{isSubmitting ? "Working..." : isLogin ? "Login" : "Create account"}</button>
            {isLogin && <><p className="auth-reset-copy">If this local test account will not log in, enter a new strong password and use reset.</p><div className="auth-divider" /><button type="button" className="auth-reset" disabled={isSubmitting} onClick={(event) => onResetLocalPassword(event.currentTarget.form)}>Reset local password</button></>}
          </form>
          {message && <p className="auth-message" role="alert">{message}</p>}
        </div>
      </section>
    </main>
  );
}
