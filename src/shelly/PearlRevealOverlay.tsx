import "./PearlRevealOverlay.css";

interface PearlRevealOverlayProps {
  open: boolean;
  title?: string;
  message?: string;
  onNext: () => void;
}

export function PearlRevealOverlay({
  open,
  title = "You found a Magic Pearl! ✨",
  message = "Shelly opened up and shared a rare iridescent pearl from the Costinești shore.",
  onNext,
}: PearlRevealOverlayProps) {
  if (!open) return null;

  return (
    <div className="pearl-overlay" role="dialog" aria-modal="true">
      <div className="pearl-backdrop-sphere" />

      <div className="pearl-content">
        <div className="pearl-orb" aria-hidden="true">
          <div className="pearl-orb-shine" />
          <div className="pearl-orb-sparkle s1">✦</div>
          <div className="pearl-orb-sparkle s2">✦</div>
          <div className="pearl-orb-sparkle s3">✧</div>
        </div>

        <h2 className="pearl-title">{title}</h2>
        <p className="pearl-message">{message}</p>

        <button type="button" className="pearl-next-btn" onClick={onNext}>
          Next →
        </button>
      </div>
    </div>
  );
}
