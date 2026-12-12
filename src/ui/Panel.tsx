import type { ReactNode } from "react";
import "./panel.css";

export type PanelTone = "peach" | "lav" | "mint" | "sky" | "pink" | "sun";

interface PanelProps {
  tone: PanelTone;
  title: string;
  /** Sits at the right end of the title strip. */
  action?: ReactNode;
  children: ReactNode;
}

/** A game-window style panel: coloured title strip over a white body. */
export function Panel({ tone, title, action, children }: PanelProps) {
  return (
    <section className={`panel panel-${tone}`} aria-label={title}>
      <header className="panel-head">
        <h2>{title}</h2>
        {action}
      </header>
      <div className="panel-body">{children}</div>
    </section>
  );
}
