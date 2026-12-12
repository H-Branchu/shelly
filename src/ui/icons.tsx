import type { ReactNode } from "react";

/**
 * Small one-colour line icons. They take the text colour around them, so they
 * sit in the black and green theme where an emoji (its own colours, different
 * on every phone) would not.
 */
function Icon({ size = 14, children }: { size?: number; children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      style={{ flex: "none" }}
    >
      {children}
    </svg>
  );
}

type Props = { size?: number };

/** Shelly's helmet: health, and the app's own mark. */
export function AstroMark({ size }: Props) {
  return (
    <Icon size={size}>
      <circle cx="12" cy="12" r="8.5" />
      <rect x="7" y="8.5" width="10" height="7.5" rx="3.6" />
      <path d="M2.2 10.5v3M21.8 10.5v3" />
    </Icon>
  );
}

/** Today's goal. */
export function TargetIcon({ size }: Props) {
  return (
    <Icon size={size}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="0.8" fill="currentColor" />
    </Icon>
  );
}

/** Charging. */
export function BoltIcon({ size }: Props) {
  return (
    <Icon size={size}>
      <path d="M13 2 5 13.5h6L10 22l9-12h-6z" />
    </Icon>
  );
}

/** On battery. */
export function BatteryIcon({ size }: Props) {
  return (
    <Icon size={size}>
      <rect x="2.5" y="7.5" width="16" height="9" rx="2" />
      <path d="M21.5 10.5v3" />
      <path d="M6 10.5v3M9.5 10.5v3" opacity=".6" />
    </Icon>
  );
}

/** Steps. */
export function StepsIcon({ size }: Props) {
  return (
    <Icon size={size}>
      <path d="M3 17.5h18v-1.8c0-1.6-1.1-2.6-3-3.1l-3.6-1.2L11.5 7H8v4.5H3z" />
      <path d="M3 20.5h18" opacity=".6" />
    </Icon>
  );
}
