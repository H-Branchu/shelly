import { useEffect, useRef, useState } from "react";
import {
  GLASSES_OPTIONS,
  HAT_OPTIONS,
  PANTS_OPTIONS,
  SHELL_SKINS,
  SHELLY_ACTIONS,
  SHELLY_DEATHS,
  SHELLY_STATES,
  SHIRT_OPTIONS,
  TIME_OF_DAY_OPTIONS,
  type BackgroundDecorations,
  type ShellSkinId,
  type TimeOfDay,
  type WardrobeSelection,
} from "../shelly/types";
import { ShellyRig } from "../shelly/ShellyRig";
import { AstroStage } from "../astro/AstroStage";
import {
  CostinestiBackground,
  CostinestiNightLightsOverlay,
} from "../shelly/CostinestiBackground";
import { PearlRevealOverlay } from "../shelly/PearlRevealOverlay";
import { useShellyStateMachine } from "../shelly/useShellyStateMachine";
import "./ShellyStudio.css";

interface ShellyStudioProps {
  onBack: () => void;
}

type PanelTab =
  | "states"
  | "actions"
  | "specials"
  | "shells"
  | "hats"
  | "glasses"
  | "shirts"
  | "pants";

export function ShellyStudio({ onBack }: ShellyStudioProps) {
  const [tab, setTab] = useState<PanelTab>("states");
  const [avatar, setAvatar] = useState<"astronaut" | "shell">("astronaut");
  const [skin, setSkin] = useState<ShellSkinId>("scallop");
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>("day");
  const [decorations, setDecorations] = useState<BackgroundDecorations>({
    ship: true,
    festivalGate: true,
    townSign: false,
  });
  const [pearlOpening, setPearlOpening] = useState(false);
  const pearlTimerRef = useRef<number | null>(null);
  const [wardrobe, setWardrobe] = useState<WardrobeSelection>({
    hat: "none",
    glasses: "none",
    shirt: "none",
    pants: "none",
  });
  const machine = useShellyStateMachine("idle");
  const machineRef = useRef(machine.state);
  machineRef.current = machine.state;

  // If the studio unmounts mid-hinge, don't let the pending timer fire into a
  // dead component.
  useEffect(
    () => () => {
      if (pearlTimerRef.current !== null) {
        window.clearTimeout(pearlTimerRef.current);
        pearlTimerRef.current = null;
      }
    },
    [],
  );

  function handleOpenPearl() {
    if (pearlTimerRef.current !== null) {
      window.clearTimeout(pearlTimerRef.current);
    }
    setPearlOpening(true);
    const snapshot = {
      baseState: machineRef.current.baseState,
      action: machineRef.current.activeAction,
      death: machineRef.current.activeDeath,
    };
    pearlTimerRef.current = window.setTimeout(() => {
      pearlTimerRef.current = null;
      const now = machineRef.current;
      // Another demo action / state / death took over during the hinge: close
      // the shell instead of launching the pearl over the new animation.
      if (
        now.baseState !== snapshot.baseState ||
        now.activeAction !== snapshot.action ||
        now.activeDeath !== snapshot.death
      ) {
        setPearlOpening(false);
        return;
      }
      machine.openPearl();
    }, 780);
  }

  function handleClosePearl() {
    setPearlOpening(false);
    machine.closePearl();
  }

  const currentSkin = SHELL_SKINS.find((s) => s.id === skin)!;
  const currentState = SHELLY_STATES.find(
    (s) => s.id === machine.state.baseState,
  )!;

  function randomizeOutfit() {
    const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
    setSkin(pick(SHELL_SKINS).id);
    setWardrobe({
      hat: pick(HAT_OPTIONS.slice(1)).id,
      glasses: pick(GLASSES_OPTIONS.slice(1)).id,
      shirt: pick(SHIRT_OPTIONS.slice(1)).id,
      pants: pick(PANTS_OPTIONS.slice(1)).id,
    });
  }

  function resetAll() {
    if (pearlTimerRef.current !== null) {
      window.clearTimeout(pearlTimerRef.current);
      pearlTimerRef.current = null;
    }
    setPearlOpening(false);
    setSkin("scallop");
    setWardrobe({
      hat: "none",
      glasses: "none",
      shirt: "none",
      pants: "none",
    });
    machine.revive();
  }

  return (
    <div className="studio-page">
      <header className="studio-header">
        <button type="button" className="studio-back-btn" onClick={onBack}>
          ← Back
        </button>
        <div className="studio-title-group">
          <h1>Shelly Studio</h1>
          <span className="studio-badge">Step 6 · Costinești Seaside &amp; Time of Day</span>
        </div>
      </header>

      <div className="studio-layout">
        <section className="studio-stage-card">
          <div className="studio-tod-bar" role="group" aria-label="Avatar">
            {(["astronaut", "shell"] as const).map((id) => (
              <button
                key={id}
                type="button"
                className={`tod-pill ${avatar === id ? "is-active" : ""}`}
                onClick={() => setAvatar(id)}
              >
                {id === "astronaut" ? "Astronaut (test)" : "Shell"}
              </button>
            ))}
          </div>

          {avatar === "astronaut" && (
            <div className="studio-astro-stage">
              <AstroStage state={machine.state.baseState} action={machine.state.activeAction} wardrobe={wardrobe} />
            </div>
          )}

          {avatar === "shell" && (
          <div className="studio-tod-bar" role="group" aria-label="Time of day">
            {TIME_OF_DAY_OPTIONS.map((tod) => (
              <button
                key={tod.id}
                type="button"
                className={`tod-pill ${timeOfDay === tod.id ? "is-active" : ""}`}
                onClick={() => setTimeOfDay(tod.id)}
              >
                {tod.name}
              </button>
            ))}

            <span className="tod-divider" aria-hidden="true" />

            <button
              type="button"
              className={`tod-pill ${decorations.ship ? "is-active" : ""}`}
              onClick={() =>
                setDecorations((d) => ({ ...d, ship: !d.ship }))
              }
            >
              Evangelia
            </button>
            <button
              type="button"
              className={`tod-pill ${decorations.festivalGate ? "is-active" : ""}`}
              onClick={() =>
                setDecorations((d) => ({
                  ...d,
                  festivalGate: !d.festivalGate,
                }))
              }
            >
              Beach, Please!
            </button>
            <button
              type="button"
              className={`tod-pill ${decorations.townSign ? "is-active" : ""}`}
              onClick={() =>
                setDecorations((d) => ({ ...d, townSign: !d.townSign }))
              }
            >
              Costinești
            </button>
          </div>
          )}

          {avatar === "shell" && (
          <div className="studio-stage-bg">
            <CostinestiBackground
              timeOfDay={timeOfDay}
              decorations={decorations}
            />
            <div className="studio-rig-layer">
              <ShellyRig
                skin={skin}
                state={machine.state.baseState}
                action={machine.state.activeAction}
                death={machine.state.activeDeath}
                pearlOpening={pearlOpening}
                timeOfDay={timeOfDay}
                wardrobe={wardrobe}
                size={310}
              />
            </div>
            <div
              className={`costinesti-tint-overlay costinesti-tint-${timeOfDay}`}
              aria-hidden="true"
            />
            <CostinestiNightLightsOverlay
              timeOfDay={timeOfDay}
              decorations={decorations}
            />
          </div>
          )}
          <div className="studio-stage-caption">
            <div>
              <strong>
                {avatar === "astronaut" ? "Astronaut" : currentSkin.name} · {currentState.name}
              </strong>
              <span className="caption-sub">
                {" "}
                {avatar === "astronaut"
                  ? "(States, Actions, Hats and Glasses work; the rest is shell only)"
                  : `(${currentState.description})`}
              </span>
            </div>
            <div className="caption-actions">
              <button
                type="button"
                className="mini-btn"
                onClick={randomizeOutfit}
              >
                Randomize
              </button>
              <button type="button" className="mini-btn" onClick={resetAll}>
                Reset
              </button>
            </div>
          </div>
        </section>

        <aside className="studio-panel">
          <div className="studio-tabs" role="tablist">
            {(
              [
                ["states", "States"],
                ["actions", "Actions"],
                ["specials", "Pearl & Deaths"],
                ["shells", "Shells"],
                ["hats", "Hats"],
                ["glasses", "Glasses"],
                ["shirts", "Shirts"],
                ["pants", "Pants"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                className={`studio-tab ${tab === id ? "is-active" : ""}`}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "specials" && (
            <>
              <h2>Pearl Reveal</h2>
              <p className="studio-hint">
                Works on any of the 6 shell skins — hinges open the shell and
                launches the pearl full-screen.
              </p>
              <button
                type="button"
                className="skin-card"
                style={{ width: "100%", marginBottom: "18px" }}
                onClick={handleOpenPearl}
              >
                <span className="skin-name">Open Shell &amp; Reveal Pearl</span>
                <span className="skin-tag">
                  Full-screen iridescent pearl takeover with Next button
                </span>
              </button>

              <h2>Gen-Z Death Animations (4)</h2>
              <p className="studio-hint">
                Pick a dramatic demise — hit Revive anytime to bring Shelly back.
              </p>
              <div className="skin-grid">
                {SHELLY_DEATHS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    className={`skin-card ${machine.state.activeDeath === d.id ? "is-active" : ""}`}
                    onClick={() => machine.triggerDeath(d.id)}
                  >
                    <span className="skin-name">
                      {d.name}
                    </span>
                    <span className="skin-tag">{d.caption}</span>
                  </button>
                ))}
              </div>

              {machine.state.isDead && (
                <button
                  type="button"
                  className="mini-btn"
                  style={{ marginTop: "14px", width: "100%", padding: "10px" }}
                  onClick={machine.revive}
                >
                  Revive Shelly
                </button>
              )}
            </>
          )}

          {tab === "actions" && (
            <>
              <h2>Action Animations (6)</h2>
              <p className="studio-hint">
                Trigger one-shot animations that cleanly transition Shelly into
                the resulting state.
              </p>
              <div className="skin-grid">
                {SHELLY_ACTIONS.map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    className={`skin-card ${machine.state.activeAction === act.id ? "is-active" : ""}`}
                    onClick={() =>
                      machine.triggerAction(
                        act.id,
                        act.nextState,
                        act.durationMs,
                      )
                    }
                  >
                    <span className="skin-name">
                      {act.name}
                    </span>
                    <span className="skin-tag">{act.description}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {tab === "states" && (
            <>
              <h2>Mascot States (8)</h2>
              <p className="studio-hint">
                Switch states smoothly — faces, posture, FX, and clothes all
                react together.
              </p>
              <div className="skin-grid">
                {SHELLY_STATES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    className={`skin-card ${machine.state.baseState === st.id ? "is-active" : ""}`}
                    onClick={() => machine.setBaseState(st.id)}
                  >
                    <span className="skin-name">
                      {st.name}
                    </span>
                    <span className="skin-tag">{st.description}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {tab === "shells" && (
            <>
              <h2>Shell Skins (6)</h2>
              <p className="studio-hint">
                Swap Shelly&apos;s shell body at any time — all clothes stay rigged.
              </p>
              <div className="skin-grid">
                {SHELL_SKINS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`skin-card ${s.id === skin ? "is-active" : ""}`}
                    onClick={() => setSkin(s.id)}
                  >
                    <span
                      className="skin-swatch"
                      style={{ background: s.swatch, borderColor: s.accent }}
                    />
                    <span className="skin-name">{s.name}</span>
                    <span className="skin-tag">{s.tagline}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {tab === "hats" && (
            <>
              <h2>Hats (6)</h2>
              <p className="studio-hint">
                Mounted on Shelly&apos;s top shell with secondary bounce.
              </p>
              <div className="wardrobe-grid">
                {HAT_OPTIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`wardrobe-card ${wardrobe.hat === item.id ? "is-active" : ""}`}
                    onClick={() => setWardrobe((w) => ({ ...w, hat: item.id }))}
                  >
                    <span
                      className="wardrobe-dot"
                      style={{ background: item.swatch }}
                    />
                    <span className="wardrobe-name">{item.name}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {tab === "glasses" && (
            <>
              <h2>Glasses (6)</h2>
              <p className="studio-hint">
                Fitted to Shelly&apos;s expressive eyes.
              </p>
              <div className="wardrobe-grid">
                {GLASSES_OPTIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`wardrobe-card ${wardrobe.glasses === item.id ? "is-active" : ""}`}
                    onClick={() =>
                      setWardrobe((w) => ({ ...w, glasses: item.id }))
                    }
                  >
                    <span
                      className="wardrobe-dot"
                      style={{ background: item.swatch }}
                    />
                    <span className="wardrobe-name">{item.name}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {tab === "shirts" && (
            <>
              <h2>Shirts (6)</h2>
              <p className="studio-hint">
                Wrapped cleanly around Shelly&apos;s lower shell.
              </p>
              <div className="wardrobe-grid">
                {SHIRT_OPTIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`wardrobe-card ${wardrobe.shirt === item.id ? "is-active" : ""}`}
                    onClick={() =>
                      setWardrobe((w) => ({ ...w, shirt: item.id }))
                    }
                  >
                    <span
                      className="wardrobe-dot"
                      style={{ background: item.swatch }}
                    />
                    <span className="wardrobe-name">{item.name}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {tab === "pants" && (
            <>
              <h2>Pants (6)</h2>
              <p className="studio-hint">
                Anchored to Shelly&apos;s lower shell and legs.
              </p>
              <div className="wardrobe-grid">
                {PANTS_OPTIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`wardrobe-card ${wardrobe.pants === item.id ? "is-active" : ""}`}
                    onClick={() =>
                      setWardrobe((w) => ({ ...w, pants: item.id }))
                    }
                  >
                    <span
                      className="wardrobe-dot"
                      style={{ background: item.swatch }}
                    />
                    <span className="wardrobe-name">{item.name}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </aside>
      </div>

      <PearlRevealOverlay
        open={machine.state.pearlOpen}
        onNext={handleClosePearl}
      />
    </div>
  );
}
