import { useState } from "react";
import {
  GLASSES_OPTIONS,
  HAT_OPTIONS,
  SHELLY_ACTIONS,
  SHELLY_STATES,
  type WardrobeSelection,
} from "../shelly/types";
import { AstroStage } from "../astro/AstroStage";
import { useShellyStateMachine } from "../shelly/useShellyStateMachine";
import "./ShellyStudio.css";

interface ShellyStudioProps {
  onBack: () => void;
}

type PanelTab = "states" | "actions" | "hats" | "glasses";

const NO_OUTFIT: WardrobeSelection = { hat: "none", glasses: "none" };

/** Play every mood and animation of the astronaut, and try hats and glasses on him. */
export function ShellyStudio({ onBack }: ShellyStudioProps) {
  const [tab, setTab] = useState<PanelTab>("states");
  const [wardrobe, setWardrobe] = useState<WardrobeSelection>(NO_OUTFIT);
  const machine = useShellyStateMachine("idle");

  const currentState = SHELLY_STATES.find((s) => s.id === machine.state.baseState)!;

  function randomizeOutfit() {
    const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
    setWardrobe({
      hat: pick(HAT_OPTIONS.slice(1)).id,
      glasses: pick(GLASSES_OPTIONS.slice(1)).id,
    });
  }

  function resetAll() {
    setWardrobe(NO_OUTFIT);
    machine.setBaseState("idle");
  }

  return (
    <div className="studio-page">
      <header className="studio-header">
        <button type="button" className="studio-back-btn" onClick={onBack}>
          ← Back
        </button>
        <div className="studio-title-group">
          <h1>Shelly Studio</h1>
          <span className="studio-badge">Astronaut · Beach, Please! main stage</span>
        </div>
      </header>

      <div className="studio-layout">
        <section className="studio-stage-card">
          <div className="studio-astro-stage">
            <AstroStage
              fill
              state={machine.state.baseState}
              action={machine.state.activeAction}
              wardrobe={wardrobe}
            />
          </div>
          <div className="studio-stage-caption">
            <div>
              <strong>{currentState.name}</strong>
              <span className="caption-sub"> ({currentState.description})</span>
            </div>
            <div className="caption-actions">
              <button type="button" className="mini-btn" onClick={randomizeOutfit}>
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
                ["hats", "Hats"],
                ["glasses", "Glasses"],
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

          {tab === "states" && (
            <>
              <h2>Moods ({SHELLY_STATES.length})</h2>
              <p className="studio-hint">Switch moods smoothly: face, posture and effects react together.</p>
              <div className="skin-grid">
                {SHELLY_STATES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    className={`skin-card ${machine.state.baseState === st.id ? "is-active" : ""}`}
                    onClick={() => machine.setBaseState(st.id)}
                  >
                    <span className="skin-name">{st.name}</span>
                    <span className="skin-tag">{st.description}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {tab === "actions" && (
            <>
              <h2>Actions ({SHELLY_ACTIONS.length})</h2>
              <p className="studio-hint">Play a one-shot animation that leaves Shelly in the mood it leads to.</p>
              <div className="skin-grid">
                {SHELLY_ACTIONS.map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    className={`skin-card ${machine.state.activeAction === act.id ? "is-active" : ""}`}
                    onClick={() => machine.triggerAction(act.id, act.nextState, act.durationMs)}
                  >
                    <span className="skin-name">{act.name}</span>
                    <span className="skin-tag">{act.description}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {tab === "hats" && (
            <>
              <h2>Hats ({HAT_OPTIONS.length - 1})</h2>
              <p className="studio-hint">Worn on top of the helmet.</p>
              <div className="wardrobe-grid">
                {HAT_OPTIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`wardrobe-card ${wardrobe.hat === item.id ? "is-active" : ""}`}
                    onClick={() => setWardrobe((w) => ({ ...w, hat: item.id }))}
                  >
                    <span className="wardrobe-dot" style={{ background: item.swatch }} />
                    <span className="wardrobe-name">{item.name}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {tab === "glasses" && (
            <>
              <h2>Glasses ({GLASSES_OPTIONS.length - 1})</h2>
              <p className="studio-hint">Worn across the visor.</p>
              <div className="wardrobe-grid">
                {GLASSES_OPTIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`wardrobe-card ${wardrobe.glasses === item.id ? "is-active" : ""}`}
                    onClick={() => setWardrobe((w) => ({ ...w, glasses: item.id }))}
                  >
                    <span className="wardrobe-dot" style={{ background: item.swatch }} />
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
