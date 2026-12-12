import { useEffect, useState } from "react";
import { rewardsApi, type RewardDay, type RewardsState } from "../api";
import { useAuth } from "../auth/AuthContext";
import { useLang, type StringKey } from "../auth/i18n";
import { ShareStoryButton } from "../share/ShareStoryButton";
import type { Slide } from "../share/wrappedSlides";
import { reportHealthNow } from "./healthReport";
import { sponsorLogo } from "./sponsors";
import { refreshRewards, setRewards, todaysGoal, useRewards } from "./store";
import { mergeDays, nextFakeDay, recordStoryShare, selectStoryUser, useStoryShares } from "./storyFake";
import "./rewards.css";

function formatDate(iso: string, lang: string): string {
  // The date alone, read as a calendar date (not midnight UTC shifted a day).
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(lang === "ro" ? "ro-RO" : "en-GB", {
    day: "numeric",
    month: "long",
  });
}

const STATUS_KEY: Record<RewardDay["status"], StringKey> = {
  upcoming: "rewardsUpcoming",
  today: "rewardsToday",
  won: "rewardsWon",
  missed: "rewardsMissed",
};

function Today({ day }: { day: RewardDay }) {
  const { t } = useLang();
  const avg = day.average;
  const onTrack = avg !== null && avg >= day.goal;
  return (
    <div className="rw-today">
      <div className="rw-today-head">
        <strong>
          {t("rewardsDay")} {day.day} · {t("rewardsGoal")} {day.goal}%
        </strong>
        <span className={`rw-badge ${onTrack ? "rw-good" : avg === null ? "" : "rw-bad"}`}>
          {avg === null ? "—" : `${Math.round(avg)}%`}
        </span>
      </div>
      <div
        className="rw-bar"
        role="meter"
        aria-label={t("rewardsCrewAverage")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={avg ?? 0}
      >
        <div
          className={`rw-bar-fill ${onTrack ? "rw-good" : "rw-bad"}`}
          style={{ width: `${avg ?? 0}%` }}
        />
        <div className="rw-bar-goal" style={{ left: `${day.goal}%` }} aria-hidden />
      </div>
      <p className="rw-small">
        {avg === null ? t("rewardsNoData") : onTrack ? t("rewardsOnTrack") : t("rewardsBehind")}
        {" · "}
        {t("rewardsJudged")}
      </p>
      <div className="rw-prize">
        <img src={sponsorLogo(day.sponsor)} alt="" />
        <span>{t(`reward_${day.reward}` as StringKey)}</span>
      </div>
    </div>
  );
}

function Days({ rewards }: { rewards: RewardsState }) {
  const { t } = useLang();
  return (
    <ol className="rw-days">
      {rewards.days.map((d) => (
        <li
          key={d.day}
          className={`rw-day rw-s-${d.status}`}
          title={`${t(`reward_${d.reward}` as StringKey)} · ${t(STATUS_KEY[d.status])}`}
        >
          <span className="rw-day-n">
            {t("rewardsDay")} {d.day}
          </span>
          <img src={sponsorLogo(d.sponsor)} alt="" />
          <span className="rw-day-goal">{d.goal}%</span>
          <span className="rw-day-status">
            {d.status === "won" ? "✓" : d.status === "missed" ? "✕" : d.status === "today" ? "●" : ""}{" "}
            {t(STATUS_KEY[d.status])}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Codes({ rewards }: { rewards: RewardsState }) {
  const { t } = useLang();
  const [copied, setCopied] = useState<string | null>(null);

  async function copy(code: string) {
    try {
      await navigator.clipboard?.writeText(code);
      setCopied(code);
      window.setTimeout(() => setCopied((cur) => (cur === code ? null : cur)), 2000);
    } catch {
      // Clipboard blocked (older Android webview, plain http): the code is on
      // screen to copy by hand.
    }
  }

  if (rewards.codes.length === 0) return null;
  return (
    <div className="rw-codes">
      <h3>{t("rewardsCodes")}</h3>
      <ul>
        {rewards.codes.map((c) => (
          <li key={c.code} className="rw-code">
            <img src={sponsorLogo(c.sponsor)} alt="" />
            <span className="rw-code-text">
              <small>
                {t("rewardsDay")} {c.day} · {t(`reward_${c.reward}` as StringKey)}
              </small>
              <code>{c.code}</code>
            </span>
            <button type="button" className="rw-copy" onClick={() => void copy(c.code)}>
              {copied === c.code ? t("rewardsCopied") : t("rewardsCopy")}
            </button>
          </li>
        ))}
      </ul>
      <p className="rw-small">{t("rewardsCodeHint")}</p>
    </div>
  );
}

function Story({ rewards, slide }: { rewards: RewardsState; slide: Slide }) {
  const { t } = useLang();
  const { user } = useAuth();
  const mine = useStoryShares();
  useEffect(() => selectStoryUser(user?.id ?? null), [user?.id]);

  const during = rewards.current_day >= 1 && rewards.current_day <= rewards.festival_days;
  const over = rewards.current_day > rewards.festival_days;
  const rows = rewards.story.map((m) => (m.user_id === user?.id ? { ...m, days: mergeDays(m.days, mine.days) } : m));
  const myDays = rows.find((m) => m.user_id === user?.id)?.days ?? [];
  const done = new Set(myDays.flatMap((d, i) => (d ? [i + 1] : [])));
  const canShare = nextFakeDay(rewards.current_day, rewards.festival_days, done) !== null;
  const sharedToday = during && (rewards.shared_today || done.has(rewards.current_day));

  function onShared() {
    recordStoryShare(rewards.current_day, rewards.festival_days, myDays);
    void rewardsApi.storyShared().then(setRewards, () => {});
  }

  return (
    <section className="crew-section rw-story">
      <h2>{t("storyTitle")}</h2>
      <p className="rw-small rw-intro">{t("storyIntro")}</p>
      <table className="rw-grid">
        <thead>
          <tr>
            <th />
            {rewards.days.map((d) => (
              <th key={d.day} className={d.day === rewards.current_day ? "rw-now" : ""}>
                {d.day}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.user_id}>
              <th scope="row">{m.user_id === user?.id ? t("you") : m.display_name}</th>
              {m.days.map((isDone, i) => (
                <td key={i} className={i + 1 === rewards.current_day ? "rw-now" : ""}>
                  <span
                    className={`rw-dot ${isDone ? "rw-dot-done" : i + 1 < rewards.current_day ? "rw-dot-missed" : ""}${
                      m.user_id === user?.id && mine.fresh === i + 1 ? " rw-dot-new" : ""
                    }`}
                    aria-label={isDone ? "✓" : "–"}
                  >
                    {isDone ? "✓" : ""}
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rewards.giveaway_entered ? (
        <p className="rw-entered">{t("storyEntered")}</p>
      ) : over || rewards.story.some((m) => m.days.some((d, i) => !d && i + 1 < rewards.current_day)) ? (
        <p className="rw-small">{t("storyOut")}</p>
      ) : null}
      {sharedToday ? (
        <p className="rw-done">{t("storyDone")}</p>
      ) : (
        canShare && <ShareStoryButton slide={slide} label="storyShareToday" onShared={onShared} />
      )}
      <p className="rw-small">{t("storyNote")}</p>
    </section>
  );
}

function DemoDays({ rewards }: { rewards: RewardsState }) {
  const { t } = useLang();
  const [busy, setBusy] = useState(false);
  const days = Array.from({ length: rewards.festival_days + 2 }, (_, i) => i);
  return (
    <div className="rw-demo" role="group" aria-label={t("rewardsDemo")}>
      <span>{t("rewardsDemo")}</span>
      {days.map((d) => (
        <button
          key={d}
          type="button"
          aria-pressed={d === rewards.current_day}
          title={d === 0 ? t("rewardsRestart") : undefined}
          disabled={busy}
          onClick={() => {
            setBusy(true);
            rewardsApi
              .setDemoDay(d)
              .then((next) => {
                setRewards(next);
                // The new day starts with Shelly as they are now.
                reportHealthNow();
              }, () => {})
              .finally(() => setBusy(false));
          }}
        >
          {d === 0 ? t("rewardsBefore") : d > rewards.festival_days ? t("rewardsAfter") : d}
        </button>
      ))}
    </div>
  );
}

/** Daily goals, the codes won, and the story streak. Shown on the crew tab. */
export function RewardsCard({ storySlide }: { storySlide: Slide }) {
  const { lang, t } = useLang();
  const { rewards, failed } = useRewards();

  if (!rewards) {
    return failed ? (
      <section className="crew-section">
        <p className="auth-error">{t("rewardsLoadFailed")}</p>
        <button type="button" className="rw-copy" onClick={() => void refreshRewards()}>
          ↻
        </button>
      </section>
    ) : null;
  }

  const today = todaysGoal(rewards);
  return (
    <>
      <section className="crew-section rw-card">
        <h2>{t("rewardsTitle")}</h2>
        <p className="rw-small rw-intro">{t("rewardsIntro")}</p>
        {rewards.demo && <DemoDays rewards={rewards} />}
        {rewards.current_day === 0 && (
          <p className="rw-note">
            {t("rewardsStartsOn")} {formatDate(rewards.festival_start, lang)}.
          </p>
        )}
        {rewards.current_day > rewards.festival_days && <p className="rw-note">{t("rewardsOver")}</p>}
        {today && <Today day={today} />}
        <Days rewards={rewards} />
        <Codes rewards={rewards} />
      </section>
      <Story rewards={rewards} slide={storySlide} />
    </>
  );
}
