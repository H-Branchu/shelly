import { useEffect, useRef } from "react";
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
  const onNextRef = useRef(onNext);
  onNextRef.current = onNext;
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    dialogRef.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onNextRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable || focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="pearl-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pearl-reveal-title"
      ref={dialogRef}
    >
      <div className="pearl-backdrop-sphere" aria-hidden="true" />

      <div className="pearl-content">
        <div className="pearl-orb" aria-hidden="true">
          <div className="pearl-orb-shine" />
          <div className="pearl-orb-sparkle s1">✦</div>
          <div className="pearl-orb-sparkle s2">✦</div>
          <div className="pearl-orb-sparkle s3">✧</div>
        </div>

        <h2 className="pearl-title" id="pearl-reveal-title">
          {title}
        </h2>
        <p className="pearl-message">{message}</p>

        <button
          type="button"
          className="pearl-next-btn"
          onClick={onNext}
        >
          Next →
        </button>
      </div>
    </div>
  );
}
