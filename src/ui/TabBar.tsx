import type { ReactNode } from "react";
import "./tabbar.css";

export interface TabItem<T extends string> {
  id: T;
  label: string;
  icon: ReactNode;
  /** Each tab borrows one of the panel tones when selected. */
  tone: "peach" | "lav" | "mint" | "sky" | "sun";
  badge?: number;
  /** Greyed out and not tappable; `hint` says why. */
  disabled?: boolean;
  hint?: string;
}

interface TabBarProps<T extends string> {
  tabs: TabItem<T>[];
  active: T;
  onChange: (id: T) => void;
}

/** The app's bottom navigation: always one tap from home, crew or settings. */
export function TabBar<T extends string>({ tabs, active, onChange }: TabBarProps<T>) {
  return (
    <nav className="tabbar" aria-label="Main">
      {/* Columns follow the number of tabs so adding Map/Wrapped never squashes
          a label into an ellipsis. */}
      <div
        className="tabbar-inner"
        style={{ gridTemplateColumns: `repeat(${tabs.length}, 1fr)` }}
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`tab tab-${tab.tone}`}
            aria-current={tab.id === active ? "page" : undefined}
            disabled={tab.disabled}
            title={tab.disabled ? tab.hint : undefined}
            onClick={() => onChange(tab.id)}
          >
            <span className="tab-icon">
              {tab.icon}
              {tab.badge !== undefined && <span className="tab-badge">{tab.badge}</span>}
            </span>
            <span className="tab-label">{tab.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}

const ICON_PROPS = {
  width: 28,
  height: 28,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

/** Home: a ringed planet. */
export function PlanetIcon() {
  return (
    <svg {...ICON_PROPS}>
      <circle cx="12" cy="12" r="6" fill="none" />
      <g transform="rotate(-20 12 12)">
        <path d="M1.5 12A10.5 3.6 0 0 0 22.5 12" fill="none" />
        <path d="M1.5 12A10.5 3.6 0 0 1 6.3 9M17.7 9A10.5 3.6 0 0 1 22.5 12" fill="none" />
      </g>
    </svg>
  );
}

export function CrewIcon() {
  return (
    <svg {...ICON_PROPS}>
      <circle cx="9" cy="8" r="3.2" fill="none" />
      <path d="M3 19.5c0-3.6 2.6-5.7 6-5.7s6 2.1 6 5.7z" fill="none" />
      <circle cx="17" cy="9" r="2.5" fill="none" />
      <path d="M16.2 14c3 0 4.8 1.7 4.8 4.6h-3.6" />
    </svg>
  );
}

export function MapIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z" fill="none" />
      <path d="M9 4v13.5M15 6.5V20" opacity=".55" />
    </svg>
  );
}

export function TicketIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h13A2.5 2.5 0 0 1 21 8.5v1.7a2 2 0 0 0 0 3.6v1.7A2.5 2.5 0 0 1 18.5 18h-13A2.5 2.5 0 0 1 3 15.5v-1.7a2 2 0 0 0 0-3.6z" fill="none" />
      <path d="M14 6.5v11" strokeDasharray="2 2.4" />
    </svg>
  );
}

export function SettingsIcon() {
  return (
    <svg {...ICON_PROPS}>
      <path d="M4 7h16M4 12h16M4 17h16" />
      <circle cx="8" cy="7" r="2.4" fill="none" />
      <circle cx="16" cy="12" r="2.4" fill="none" />
      <circle cx="10" cy="17" r="2.4" fill="none" />
    </svg>
  );
}
