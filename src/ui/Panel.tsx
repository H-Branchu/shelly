import type { ReactNode } from "react";
import "./panel.css";

export type PanelTone = "peach" | "lav" | "mint" | "sky" | "pink" | "sun";

interface PanelProps {
  tone: PanelTone;
  icon: string;
  title: string;
  /** Sits at the right end of the title strip. */
  action?: ReactNode;
  children: ReactNode;
}

/** A game-window style panel: coloured title strip over a white body. */
export function Panel({ tone, icon, title, action, children }: PanelProps) {
  return (
    <section className={`panel panel-${tone}`} aria-label={title}>
      <header className="panel-head">
        <h2>
          <span className="panel-icon" aria-hidden>
            {icon}
          </span>
          {title}
        </h2>
        {action}
      </header>
      <div className="panel-body">{children}</div>
    </section>
  );
}
