import { useId } from "react";

/**
 * Small hand-drawn SVG flags used instead of language codes ("ES", "JA").
 * Flags are drawn on a 30×20 canvas; `round` crops a centred circle for the
 * header course button. Languages map to the flag most learners associate
 * with them.
 */

type FlagCode = "es" | "jp" | "fr" | "de" | "it" | "kr" | "cn";

const LANG_FLAG: Record<string, FlagCode> = {
  es: "es",
  ja: "jp",
  fr: "fr",
  de: "de",
  it: "it",
  ko: "kr",
  zh: "cn",
};

/** x-offset of the 20×20 square that `round` keeps (keeps key emblems in view). */
const ROUND_X: Partial<Record<FlagCode, number>> = { cn: 0 };

function Art({ code }: { code: FlagCode }) {
  switch (code) {
    case "es":
      return (
        <>
          <rect width="30" height="20" fill="#c8102e" />
          <rect y="5" width="30" height="10" fill="#f1bf00" />
          <rect x="7" y="7.5" width="3.2" height="5" rx="0.8" fill="#c8102e" opacity="0.55" />
        </>
      );
    case "jp":
      return (
        <>
          <rect width="30" height="20" fill="#fbf8f2" />
          <circle cx="15" cy="10" r="6" fill="#bc002d" />
        </>
      );
    case "fr":
      return (
        <>
          <rect width="30" height="20" fill="#fbf8f2" />
          <rect width="10" height="20" fill="#0055a4" />
          <rect x="20" width="10" height="20" fill="#ef4135" />
        </>
      );
    case "de":
      return (
        <>
          <rect width="30" height="20" fill="#2b2b2b" />
          <rect y="6.67" width="30" height="6.67" fill="#dd0000" />
          <rect y="13.33" width="30" height="6.67" fill="#ffce00" />
        </>
      );
    case "it":
      return (
        <>
          <rect width="30" height="20" fill="#fbf8f2" />
          <rect width="10" height="20" fill="#009246" />
          <rect x="20" width="10" height="20" fill="#ce2b37" />
        </>
      );
    case "kr":
      return (
        <>
          <rect width="30" height="20" fill="#fbf8f2" />
          <g transform="rotate(-33.7 15 10)">
            <path d="M10 10a5 5 0 0 1 10 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 0-5 0Z" fill="#cd2e3a" />
            <path d="M20 10a5 5 0 0 1-10 0 2.5 2.5 0 0 1 5 0 2.5 2.5 0 0 0 5 0Z" fill="#0047a0" />
          </g>
          <g stroke="#2b2b2b" strokeWidth="0.9">
            <path d="M5.2 4.6 7.6 3M5.9 5.6 8.3 4M6.6 6.6 9 5" />
            <path d="M21 15 23.4 16.6M21.7 14 24.1 15.6M22.4 13 24.8 14.6" />
            <path d="M21 5 23.4 3.4M21.7 6 24.1 4.4M22.4 7 24.8 5.4" />
            <path d="M5.2 15.4 7.6 17M5.9 14.4 8.3 16M6.6 13.4 9 15" />
          </g>
        </>
      );
    case "cn":
      return (
        <>
          <rect width="30" height="20" fill="#de2910" />
          <path d="m5 2.4 1.1 3.4h3.6L6.8 7.9l1.1 3.4L5 9.2l-2.9 2.1 1.1-3.4L.3 5.8h3.6Z" fill="#ffde00" />
          {[
            [10, 2],
            [12, 4],
            [12, 7],
            [10, 9],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="0.9" fill="#ffde00" />
          ))}
        </>
      );
  }
}

export function flagFor(languageId: string): FlagCode | null {
  return LANG_FLAG[languageId] ?? null;
}

export function Flag({
  lang,
  size = 22,
  round = false,
  label,
  className = "",
}: {
  /** Language id, e.g. "es" or "ja". */
  lang: string;
  size?: number;
  round?: boolean;
  /** Accessible name; omit when the language name is shown next to the flag. */
  label?: string;
  className?: string;
}) {
  const clipId = useId();
  const code = flagFor(lang);
  const a11y = label ? { role: "img" as const, "aria-label": label } : { "aria-hidden": true as const };
  if (!code) {
    // Unknown language: neutral disc with the first letter, never a bare code chip.
    return (
      <span
        {...a11y}
        className={`inline-flex shrink-0 items-center justify-center rounded-full bg-paper-deep font-serif font-semibold text-ink ${className}`}
        style={{ width: size, height: size, fontSize: size * 0.5 }}
      >
        {lang.charAt(0).toUpperCase()}
      </span>
    );
  }
  if (round) {
    const x = ROUND_X[code] ?? 5;
    return (
      <svg {...a11y} viewBox={`${x} 0 20 20`} width={size} height={size} className={`inline-block shrink-0 ${className}`}>
        <defs>
          <clipPath id={clipId}>
            <circle cx={x + 10} cy="10" r="10" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <Art code={code} />
        </g>
        <circle cx={x + 10} cy="10" r="9.6" fill="none" stroke="rgba(61,48,41,.18)" strokeWidth="0.8" />
      </svg>
    );
  }
  return (
    <svg {...a11y} viewBox="0 0 30 20" width={size * 1.5} height={size} className={`inline-block shrink-0 rounded-[3px] ${className}`}>
      <Art code={code} />
      <rect x="0.4" y="0.4" width="29.2" height="19.2" rx="1.6" fill="none" stroke="rgba(61,48,41,.18)" strokeWidth="0.8" />
    </svg>
  );
}
