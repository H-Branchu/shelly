import { useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { crewErrorKey, useLang, type StringKey } from "../auth/i18n";
import { useCrew } from "./CrewContext";
import "./crew.css";

const IN_TAURI = "__TAURI_INTERNALS__" in window;

/** K7PQM3XA -> K7PQ-M3XA, easier to read out loud. */
export function formatCode(code: string) {
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

/** "My crew": who's in it, the invite code, and crew management. */
export function CrewPage() {
  const { user, online } = useAuth();
  const { crew, newInvite, leave, removeMember } = useCrew();
  const { lang, t } = useLang();
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null); // "leave" or a member id
  const [error, setError] = useState<StringKey | null>(null);
  const [busy, setBusy] = useState(false);

  if (!crew || !user) return null;

  const isOwner = crew.owner_id === user.id;
  const code = formatCode(crew.invite_code);
  const full = crew.members.length >= crew.max_size;
  // A link only makes sense for the web version; the desktop/phone app uses the code.
  const link = IN_TAURI ? null : `${window.location.origin}/?join=${crew.invite_code}`;
  const shareMessage = `${t("shareText")} ${code}${link ? `\n${link}` : ""}`;
  const expires = new Date(crew.invite_expires_at).toLocaleString(
    lang === "ro" ? "ro-RO" : "en-GB",
    { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" },
  );

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(crewErrorKey(err));
    } finally {
      setBusy(false);
      setConfirming(null);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(shareMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked: the code is on screen to copy by hand
    }
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Shelly", text: shareMessage });
        return;
      } catch {
        // cancelled or unsupported: fall back to copying
      }
    }
    await copy();
  }

  function confirmThen(key: string, action: () => Promise<void>) {
    if (confirming === key) run(action);
    else setConfirming(key);
  }

  return (
    <main className="crew-page">
      <header className="crew-header">
        <div className="crew-emoji" aria-hidden>
          🐚
        </div>
        <h1>{crew.name}</h1>
        <p className="crew-muted">
          {crew.members.length}/{crew.max_size} · {t("members").toLowerCase()}
        </p>
      </header>

      {error && (
        <p className="auth-error" role="alert">
          {t(error)}
        </p>
      )}

      <section className="crew-section">
        <h2>{t("members")}</h2>
        <ul className="crew-members">
          {crew.members.map((m) => (
            <li key={m.id}>
              <span className="crew-avatar" aria-hidden>
                {m.display_name.slice(0, 1).toUpperCase()}
              </span>
              <span className="crew-member-name">
                {m.display_name}
                <small>@{m.username}</small>
              </span>
              {m.is_owner && <span className="crew-tag">{t("owner")}</span>}
              {m.id === user.id && <span className="crew-tag crew-tag-you">{t("you")}</span>}
              {isOwner && m.id !== user.id && (
                <button
                  type="button"
                  className="crew-remove"
                  disabled={busy || !online}
                  onClick={() => confirmThen(String(m.id), () => removeMember(m.id))}
                >
                  {confirming === String(m.id) ? t("removeConfirm") : t("remove")}
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="crew-section">
        <h2>{t("inviteFriends")}</h2>
        {full ? (
          <p className="crew-muted">{t("crewFull")}</p>
        ) : (
          <>
            <p className="crew-muted">{t("inviteHelp")}</p>
            <div className="crew-code" aria-label={t("inviteCode")}>
              {code}
            </div>
            <p className="crew-small">
              {t("expires")} {expires}
            </p>
            <div className="crew-actions">
              <button type="button" className="auth-submit" onClick={share}>
                {t("share")}
              </button>
              <button type="button" onClick={copy}>
                {copied ? t("copied") : t("copy")}
              </button>
            </div>
          </>
        )}
        {isOwner && (
          <p className="crew-small">
            <button
              type="button"
              className="auth-link"
              disabled={busy || !online}
              onClick={() => run(newInvite)}
            >
              {t("newCode")}
            </button>{" "}
            {t("newCodeHelp")}
          </p>
        )}
      </section>

      <section className="crew-section crew-leave">
        <button
          type="button"
          className={confirming === "leave" ? "auth-danger" : ""}
          disabled={busy || !online}
          onClick={() => confirmThen("leave", leave)}
        >
          {confirming === "leave" ? t("leaveConfirm") : t("leave")}
        </button>
      </section>
    </main>
  );
}
