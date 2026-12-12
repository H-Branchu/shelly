import { useState } from "react";
import { SHELL_SKINS, type ShellSkinId } from "../shelly/types";
import { ShellyRig } from "../shelly/ShellyRig";
import "./ShellyStudio.css";

interface ShellyStudioProps {
  onBack: () => void;
}

export function ShellyStudio({ onBack }: ShellyStudioProps) {
  const [skin, setSkin] = useState<ShellSkinId>("scallop");
  const currentSkin = SHELL_SKINS.find((s) => s.id === skin)!;

  return (
    <div className="studio-page">
      <header className="studio-header">
        <button type="button" className="studio-back-btn" onClick={onBack}>
          ← Back
        </button>
        <div className="studio-title-group">
          <h1>Shelly Studio</h1>
          <span className="studio-badge">Step 1 · Base Rig &amp; 6 Shells</span>
        </div>
      </header>

      <div className="studio-layout">
        <section className="studio-stage-card">
          <div className="studio-stage-bg">
            <ShellyRig skin={skin} state="idle" size={300} />
          </div>
          <div className="studio-stage-caption">
            <strong>{currentSkin.name} Shelly</strong>
            <span>{currentSkin.tagline}</span>
          </div>
        </section>

        <aside className="studio-panel">
          <h2>Shell Skins (6)</h2>
          <p className="studio-hint">
            Pick a shell type to preview Shelly&apos;s proportions, eyes, limbs,
            and idle bounce.
          </p>

          <div className="skin-grid">
            {SHELL_SKINS.map((s) => {
              const active = s.id === skin;
              return (
                <button
                  key={s.id}
                  type="button"
                  className={`skin-card ${active ? "is-active" : ""}`}
                  onClick={() => setSkin(s.id)}
                >
                  <span
                    className="skin-swatch"
                    style={{
                      background: s.swatch,
                      borderColor: s.accent,
                    }}
                  />
                  <span className="skin-name">{s.name}</span>
                  <span className="skin-tag">{s.tagline}</span>
                </button>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}
