import { useState } from "react";
import {
  GLASSES_OPTIONS,
  HAT_OPTIONS,
  PANTS_OPTIONS,
  SHELL_SKINS,
  SHELLY_ACTIONS,
  SHELLY_STATES,
  SHIRT_OPTIONS,
  type ShellSkinId,
  type WardrobeSelection,
} from "../shelly/types";
import { ShellyRig } from "../shelly/ShellyRig";
import { useShellyStateMachine } from "../shelly/useShellyStateMachine";
import "./ShellyStudio.css";

interface ShellyStudioProps {
  onBack: () => void;
}

type PanelTab =
  | "states"
  | "actions"
  | "shells"
  | "hats"
  | "glasses"
  | "shirts"
  | "pants";

export function ShellyStudio({ onBack }: ShellyStudioProps) {
  const [tab, setTab] = useState<PanelTab>("actions");
  const [skin, setSkin] = useState<ShellSkinId>("scallop");
  const [wardrobe, setWardrobe] = useState<WardrobeSelection>({
    hat: "none",
    glasses: "none",
    shirt: "none",
    pants: "none",
  });
  const machine = useShellyStateMachine("idle");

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

  function clearOutfit() {
    setWardrobe({
      hat: "none",
      glasses: "none",
      shirt: "none",
      pants: "none",
    });
  }

  return (
    <div className="studio-page">
      <header className="studio-header">
        <button type="button" className="studio-back-btn" onClick={onBack}>
          ← Back
        </button>
        <div className="studio-title-group">
          <h1>Shelly Studio</h1>
          <span className="studio-badge">Step 4 · 6 Action Animations</span>
        </div>
      </header>

      <div className="studio-layout">
        <section className="studio-stage-card">
          <div className="studio-stage-bg">
            <ShellyRig
              skin={skin}
              state={machine.state.baseState}
              action={machine.state.activeAction}
              wardrobe={wardrobe}
              size={310}
            />
          </div>
          <div className="studio-stage-caption">
            <div>
              <strong>
                {currentSkin.name} · {currentState.emoji} {currentState.name}
              </strong>
              <span className="caption-sub"> ({currentState.description})</span>
            </div>
            <div className="caption-actions">
              <button
                type="button"
                className="mini-btn"
                onClick={randomizeOutfit}
              >
                🎲 Randomize
              </button>
              <button type="button" className="mini-btn" onClick={clearOutfit}>
                Reset
              </button>
            </div>
          </div>
        </section>

        <aside className="studio-panel">
          <div className="studio-tabs" role="tablist">
            {(
              [
                ["states", "🎭 States"],
                ["actions", "✨ Actions"],
                ["shells", "🐚 Shells"],
                ["hats", "🎩 Hats"],
                ["glasses", "🕶️ Glasses"],
                ["shirts", "👕 Shirts"],
                ["pants", "👖 Pants"],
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
                      {act.emoji} {act.name}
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
                      {st.emoji} {st.name}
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
    </div>
  );
}
