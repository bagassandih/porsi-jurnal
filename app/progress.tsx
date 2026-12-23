"use client";
import { useEffect, useState } from "react";

export function Dots() {
  return (
    <span className="pulseDots" aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}

export function Progress({
  label,
  hint = "Masih diproses. Halaman ini akan diperbarui otomatis.",
  variant = "panel",
}: {
  label: string;
  hint?: string;
  variant?: "panel" | "compact" | "splash" | "coach" | "pinned";
}) {
  const [seconds, tick] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const timer = setInterval(
      () => tick(Math.floor((Date.now() - start) / 1000)),
      1000,
    );
    return () => clearInterval(timer);
  }, []);
  return (
    <span className={"progress progress-" + variant}>
      <span className="progressLine">
        <Dots />
        <span role="status">{label}</span>
        {seconds >= 4 && (
          <span className="elapsed" aria-hidden="true">
            {seconds} dtk
          </span>
        )}
      </span>
      {seconds >= 8 && (
        <span className="slowHint" role="status">
          {hint}
        </span>
      )}
    </span>
  );
}

export function WelcomeLoader({ journal }: { journal: boolean }) {
  return (
    <main className="splash">
      <div className="sproutLoader">
        <svg aria-hidden="true" viewBox="0 0 112 112" width="112" height="112">
          <circle
            cx="56"
            cy="56"
            r="52"
            fill="none"
            stroke="var(--track)"
            strokeWidth="3"
          />
          <circle
            className="orbit"
            cx="56"
            cy="56"
            r="52"
            fill="none"
            stroke="var(--accent)"
            strokeLinecap="round"
            strokeWidth="3"
            strokeDasharray="82 245"
          />
          <circle cx="56" cy="56" r="43" fill="#143d31" />
          <g fill="#cefa86">
            <path d="M30 57h52a26 26 0 0 1-52 0" />
            <path className="leafLeft" d="M52 52Q38 52 35 38Q53 35 52 52" />
            <path className="leafRight" d="M56 52Q57 31 79 34Q75 53 56 52" />
          </g>
        </svg>
        <strong>Porsi</strong>
      </div>
      <Progress
        variant="splash"
        label={journal ? "Memuat jurnalmu" : "Menyiapkan Porsi"}
        hint="Prosesnya lebih lama dari biasanya. Tunggu sebentar, tak perlu muat ulang."
      />
    </main>
  );
}
