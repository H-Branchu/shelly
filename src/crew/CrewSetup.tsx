import { useRef, useState, type FormEvent } from "react";
import { useAuth } from "../auth/AuthContext";
import { crewErrorKey, useLang, type StringKey } from "../auth/i18n";
import { useCrew } from "./CrewContext";
import "./crew.css";

/** An invite link like https://.../?join=K7PQM3XA pre-fills the code. */
function codeFromLink(): string {
  return new URLSearchParams(window.location.search).get("join") ?? "";
}

function clearCodeFromLink() {
  const url = new URL(window.location.href);
  if (url.searchParams.has("join")) {
    url.searchParams.delete("join");
    window.history.replaceState(null, "", url);
  }
}

/** Shown to a logged-in user who isn't in a crew yet: start one, or join with a code. */
export function CrewSetup() {
  const { online } = useAuth();
  const { create, join } = useCrew();
  const { t } = useLang();
  const [name, setName] = useState("");
  const [code, setCode] = useState(codeFromLink);
  const [error, setError] = useState<{ form: "create" | "join"; key: StringKey } | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  async function run(form: "create" | "join", action: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      await action();
      clearCodeFromLink();
    } catch (err) {
      setError({ form, key: crewErrorKey(err) });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function submitCreate(e: FormEvent) {
    e.preventDefault();
    run("create", () => create(name.trim()));
  }

  function submitJoin(e: FormEvent) {
    e.preventDefault();
    run("join", () => join(code));
  }

  return (
    <main className="crew-setup">
      <div className="crew-card">
        <div className="crew-emoji" aria-hidden>
          🐚🐚🐚
        </div>
        <h1>{t("crewSetupTitle")}</h1>
        <p className="crew-muted">{t("crewSetupText")}</p>

        {!online && <p className="auth-offline">{t("offline")}</p>}

        <form className="crew-form" onSubmit={submitJoin}>
          <h2>{t("joinCrew")}</h2>
          <label>
            {t("inviteCode")}
            <input
              className="crew-code-input"
              value={code}
              onChange={(e) => setCode(e.currentTarget.value.toUpperCase())}
              placeholder="K7PQ-M3XA"
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              required
              minLength={8}
              maxLength={12}
            />
          </label>
          {error?.form === "join" && (
            <p className="auth-error" role="alert">
              {t(error.key)}
            </p>
          )}
          <button type="submit" className="auth-submit" disabled={busy || !online}>
            {busy ? t("busy") : t("join")}
          </button>
        </form>

        <div className="crew-or">
          <span>{t("or")}</span>
        </div>

        <form className="crew-form" onSubmit={submitCreate}>
          <h2>{t("createCrew")}</h2>
          <label>
            {t("crewName")}
            <input
              value={name}
              onChange={(e) => setName(e.currentTarget.value)}
              placeholder={t("crewNamePlaceholder")}
              required
              maxLength={40}
            />
          </label>
          {error?.form === "create" && (
            <p className="auth-error" role="alert">
              {t(error.key)}
            </p>
          )}
          <button type="submit" className="crew-secondary" disabled={busy || !online}>
            {busy ? t("busy") : t("create")}
          </button>
        </form>
      </div>
    </main>
  );
}
