import QRCode from "qrcode";
import { useEffect, useState } from "react";

/** A QR code drawn on the device: works offline, it's just the invite link or code. */
export function CrewQr({ value, label }: { value: string; label: string }) {
  const [src, setSrc] = useState("");

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(value, { margin: 1, width: 360, errorCorrectionLevel: "M" })
      .then((url) => !cancelled && setSrc(url))
      .catch(() => setSrc(""));
    return () => {
      cancelled = true;
    };
  }, [value]);

  return src ? <img className="crew-qr" src={src} alt={label} /> : null;
}
