import QRCode from "qrcode";
import { useEffect, useState } from "react";

/** A QR code drawn on the device: works offline, it's just the invite link or code. */
export function CrewQr({ value, label }: { value: string; label: string }) {
  const [src, setSrc] = useState("");

  useEffect(() => {
    let cancelled = false;
    // Near-black modules on white: the highest-contrast code, which every
    // camera app reads (an inverted light-on-dark code fails on some scanners,
    // which is the one thing an invite can't do).
    QRCode.toDataURL(value, {
      margin: 1,
      width: 360,
      errorCorrectionLevel: "M",
      color: { dark: "#050509", light: "#ffffff" },
    })
      .then((url) => !cancelled && setSrc(url))
      .catch(() => setSrc(""));
    return () => {
      cancelled = true;
    };
  }, [value]);

  return src ? <img className="crew-qr" src={src} alt={label} /> : null;
}
