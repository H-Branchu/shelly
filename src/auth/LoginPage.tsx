import { useState, type FormEvent } from "react";
import { useAuth } from "./AuthContext";
import "./auth.css";

type Mode = "login" | "signup";

export function LoginPage() {
  const { login, signup } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (mode === "login") await login(username.trim(), password);
      else await signup(username.trim(), password, displayName.trim());
    } catch (err) {
      setError(
        err instanceof TypeError
          ? "Can't reach the server. Is the backend running?"
          : err instanceof Error
            ? err.message
            : String(err),
      );
    } finally {
      setBusy(false);
    }
  }

  function switchMode(next: Mode) {
    setMode(next);
    setError("");
  }

  return (
    <main className="auth">
      <div className="auth-card">
        <div className="auth-shell" aria-hidden>
          🐚
        </div>
        <h1 className="auth-title">Shelly</h1>
        <p className="auth-tagline">
          {mode === "login"
            ? "Welcome back. Shelly missed you (and your water bottle)."
            : "Make an account and adopt your festival shell."}
        </p>

        <div className="auth-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "login"}
            className={mode === "login" ? "active" : ""}
            onClick={() => switchMode("login")}
          >
            Log in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signup"}
            className={mode === "signup" ? "active" : ""}
            onClick={() => switchMode("signup")}
          >
            Sign up
          </button>
        </div>

        <form className="auth-form" onSubmit={submit}>
          <label>
            Username
            <input
              value={username}
              onChange={(e) => setUsername(e.currentTarget.value)}
              autoComplete="username"
              autoCapitalize="none"
              placeholder="e.g. sunburnt_sam"
              required
              minLength={mode === "signup" ? 3 : 1}
              maxLength={30}
            />
          </label>

          {mode === "signup" && (
            <label>
              Display name <span className="auth-optional">(optional)</span>
              <input
                value={displayName}
                onChange={(e) => setDisplayName(e.currentTarget.value)}
                placeholder="What Shelly calls you"
                maxLength={50}
              />
            </label>
          )}

          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.currentTarget.value)}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              required
              minLength={mode === "signup" ? 6 : 1}
              maxLength={128}
            />
          </label>

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="auth-submit" disabled={busy}>
            {busy ? "One sec…" : mode === "login" ? "Log in" : "Create account"}
          </button>
        </form>
      </div>
    </main>
  );
}
