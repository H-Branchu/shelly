import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useAuth } from "../auth/AuthContext";
import { crewErrorKey, useLang, type StringKey } from "../auth/i18n";
import { shiftToFestival } from "../clock";
import { useCrew } from "./CrewContext";
import { ShellyStage } from "../shelly/ShellyStage";
import { ShellMark } from "../ui/icons";
import { CrewQr } from "./CrewQr";
import { formatCode, inviteLink } from "./invite";
import "./crew.css";

/** Check for joins/leaves this often while the crew page is on screen. */
const PAGE_REFRESH_MS = 10_000;

/** The member's picture; the initial shows when there's none or it can't load (offline). */
function CrewAvatar({ url, name }: { url?: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="crew-avatar" aria-hidden>
      {url && !failed ? (
        <img src={url} alt="" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        name.slice(0, 1).toUpperCase()
      )}
    </span>
  );
}

/** "My crew": who's in it, the invite (QR + code), and crew management.
 *  `children` (the daily goals) go between the header and the members. */
/** The crew's shared Shelly, as every member's screen shows it right now. */
export type CrewShellyStatus = { status: string; health: number; ok: boolean };

export function CrewPage({
  children,
  shelly,
}: {
  children?: ReactNode;
  shelly?: CrewShellyStatus;
}) {
  const { user, online } = useAuth();
  const { crew, updatedAt, refresh, rename, newInvite, leave, disband, removeMember } = useCrew();
  const { lang, t } = useLang();
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null); // "leave", "disband" or a member id
  const [editing, setEditing] = useState(false);
  const [newName, setNewName] = useState("");
  const [error, setError] = useState<StringKey | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!online) return;
    const timer = setInterval(() => document.visibilityState === "visible" && refresh(), PAGE_REFRESH_MS);
    return () => clearInterval(timer);
  }, [online, refresh]);

  if (!crew || !user) return null;

  const locale = lang === "ro" ? "ro-RO" : "en-GB";
  const isOwner = crew.owner_id === user.id;
  const alone = crew.members.length === 1;
  const full = crew.members.length >= crew.max_size;
  const code = formatCode(crew.invite_code);
  const link = inviteLink(crew.invite_code);
  const shareMessage = `${t("shareText")} ${code}${link ? `\n${link}` : ""}`;
  const expires = new Date(crew.invite_expires_at).toLocaleString(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const updated = updatedAt
    ? shiftToFestival(updatedAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })
    : null;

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

  function submitRename(e: FormEvent) {
    e.preventDefault();
    run(async () => {
      await rename(newName);
      setEditing(false);
    });
  }

  const invite = (
    <section className={`crew-section crew-invite${alone ? " crew-invite-hero" : ""}`}>
      {alone ? (
        <>
          <h2>{t("aloneTitle")}</h2>
          <p className="crew-muted">{t("aloneText")}</p>
        </>
      ) : (
        <>
          <h2>{t("inviteFriends")}</h2>
          {!full && <p className="crew-muted">{t("inviteHelp")}</p>}
        </>
      )}
      {full ? (
        <p className="crew-muted">{t("crewFull")}</p>
      ) : (
        <>
          <CrewQr value={link ?? crew.invite_code} label={`${t("inviteCode")} ${code}`} />
          {link && <p className="crew-small crew-center">{t("scanHint")}</p>}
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
  );

  return (
    <main className="crew-page">
      <header className="crew-header">
        <ShellyStage size={190} className="crew-stage" />
        {editing ? (
          <form className="crew-rename" onSubmit={submitRename}>
            <input
              value={newName}
              onChange={(e) => setNewName(e.currentTarget.value)}
              maxLength={40}
              required
              autoFocus
              aria-label={t("crewName")}
            />
            <button type="submit" disabled={busy || !online}>
              {t("save")}
            </button>
            <button type="button" onClick={() => setEditing(false)}>
              {t("cancel")}
            </button>
          </form>
        ) : (
          <h1>{crew.name}</h1>
        )}
        <p className="crew-muted">
          {crew.members.length}/{crew.max_size} · {t("members").toLowerCase()}
          {isOwner && !editing && (
            <>
              {" · "}
              <button
                type="button"
                className="auth-link"
                disabled={!online}
                onClick={() => {
                  setNewName(crew.name);
                  setEditing(true);
                }}
              >
                {t("rename")}
              </button>
            </>
          )}
        </p>
        {shelly && (
          // Same line on every crewmate's phone: the server decides it once.
          <p className={`crew-shelly-status ${shelly.ok ? "ok" : "low"}`}>
            <ShellMark /> {t("crewShellyStatus")}: <strong>{shelly.status}</strong> · {shelly.health}%
          </p>
        )}
      </header>

      {!online && (
        <p className="auth-offline">
          {t("offlineCrew")} {updated && `(${t("lastUpdated")} ${updated})`}
        </p>
      )}

      {error && (
        <p className="auth-error" role="alert">
          {t(error)}
        </p>
      )}

      {alone && invite}

      {children}

      <section className="crew-section">
        <h2>{t("members")}</h2>
        <ul className="crew-members">
          {crew.members.map((m) => (
            <li key={m.id}>
              <CrewAvatar url={m.avatar_url} name={m.display_name} />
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
        {online && updated && (
          <p className="crew-small">
            {t("lastUpdated")} {updated}
          </p>
        )}
      </section>

      {!alone && invite}

      <section className="crew-section crew-leave">
        <button
          type="button"
          className={confirming === "leave" ? "auth-danger" : ""}
          disabled={busy || !online}
          onClick={() => confirmThen("leave", leave)}
        >
          {confirming === "leave" ? t("leaveConfirm") : t("leave")}
        </button>
        {isOwner && !alone && (
          <button
            type="button"
            className={confirming === "disband" ? "auth-danger" : "auth-link"}
            disabled={busy || !online}
            onClick={() => confirmThen("disband", disband)}
          >
            {confirming === "disband" ? t("disbandConfirm") : t("disband")}
          </button>
        )}
      </section>
    </main>
  );
}
