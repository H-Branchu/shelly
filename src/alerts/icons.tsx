/** Line icons in the same hand as the tab bar's (ui/TabBar.tsx): plum stroke, white fill. */
const PROPS = {
  width: 26,
  height: 26,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "#2b1d2e",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

export function SosIcon() {
  return (
    <svg {...PROPS}>
      <path d="M6 17v-5a6 6 0 0 1 12 0v5" fill="#fff" />
      <path d="M4 17h16v3.5H4z" fill="#fff" />
      <path d="M12 2v1.5M4.2 5.2l1.2 1.2M19.8 5.2l-1.2 1.2M12 10v3.5" />
    </svg>
  );
}

export function WaterIcon() {
  return (
    <svg {...PROPS}>
      <path d="M12 3c3.6 4.4 6 7.7 6 11a6 6 0 0 1-12 0c0-3.3 2.4-6.6 6-11z" fill="#fff" />
      <path d="M9 14.5a3 3 0 0 0 2.5 2.8" />
    </svg>
  );
}

export function StageIcon() {
  return (
    <svg {...PROPS}>
      <rect x="8.5" y="3" width="7" height="11" rx="3.5" fill="#fff" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" />
    </svg>
  );
}

export function SpotIcon() {
  return (
    <svg {...PROPS}>
      <path d="M12 21.5c-4-4.3-6.5-7.6-6.5-11a6.5 6.5 0 0 1 13 0c0 3.4-2.5 6.7-6.5 11z" fill="#fff" />
      <circle cx="12" cy="10.5" r="2.4" />
    </svg>
  );
}
