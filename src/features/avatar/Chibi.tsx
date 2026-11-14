/**
 * 2D placeholder for the 3D chibi avatar (see "3d model reference.jpeg").
 * Cosmetics are drawn as layers per slot: AURA and BACK behind the body,
 * then BODY, HEAD, FACE and HAND on top. A future react-three-fiber version
 * would read the same loadout and attach GLB assets to the same slots.
 */

export interface Loadout {
  body: string;
  skin: string;
  hair: string;
  hairColor: string;
  eyes: string;
}

export interface WornCosmetic {
  slot: string;
  shape: string;
  color: string;
  name?: string;
}

export const DEFAULT_LOADOUT: Loadout = { body: "round", skin: "#f4a6e8", hair: "none", hairColor: "#3b2f2f", eyes: "tall" };

export const SKIN_OPTIONS = ["#f4a6e8", "#fcd5b5", "#e8b48f", "#c68642", "#8d5524", "#a7f3d0", "#bfdbfe"];
export const HAIR_OPTIONS = ["none", "bob", "spiky", "bun", "curly"];
export const HAIR_COLORS = ["#3b2f2f", "#111827", "#b45309", "#facc15", "#ec4899", "#60a5fa"];
export const EYE_OPTIONS = ["tall", "round", "happy", "sleepy"];
export const BODY_OPTIONS = ["round", "slim"];

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, v + amt));
  const r = c((n >> 16) & 255), g = c((n >> 8) & 255), b = c(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

function Cosmetic({ c }: { c: WornCosmetic }) {
  const dark = shade(c.color, -50);
  const light = shade(c.color, 60);
  switch (c.slot) {
    case "AURA":
      if (c.shape === "bubbles")
        return (
          <g opacity={0.7} className="animate-float">
            {[[30, 60, 10], [170, 50, 8], [25, 160, 7], [178, 150, 11], [100, 12, 6]].map(([x, y, r], i) => (
              <circle key={i} cx={x} cy={y} r={r} fill="none" stroke={c.color} strokeWidth={3} />
            ))}
          </g>
        );
      if (c.shape === "petals")
        return (
          <g opacity={0.85} className="animate-float">
            {[[28, 70], [172, 60], [36, 170], [168, 175], [100, 10]].map(([x, y], i) => (
              <ellipse key={i} cx={x} cy={y} rx={7} ry={4} fill={c.color} transform={`rotate(${i * 40} ${x} ${y})`} />
            ))}
          </g>
        );
      return (
        <g className="animate-shine">
          <circle cx={100} cy={130} r={98} fill={c.color} opacity={0.18} />
          {[[30, 50], [170, 70], [24, 180], [176, 170], [100, 8]].map(([x, y], i) => (
            <path key={i} d={`M${x} ${y - 8} L${x + 3} ${y - 2} L${x + 9} ${y} L${x + 3} ${y + 2} L${x} ${y + 8} L${x - 3} ${y + 2} L${x - 9} ${y} L${x - 3} ${y - 2} Z`} fill={c.color} />
          ))}
        </g>
      );
    case "BACK":
      if (c.shape === "wings")
        return (
          <g>
            <path d="M80 150 C 30 110, 10 150, 30 190 C 50 180, 65 175, 82 170 Z" fill={c.color} stroke={dark} strokeWidth={3} />
            <path d="M120 150 C 170 110, 190 150, 170 190 C 150 180, 135 175, 118 170 Z" fill={c.color} stroke={dark} strokeWidth={3} />
          </g>
        );
      if (c.shape === "backpack" || c.shape === "satchel")
        return <rect x={58} y={142} width={84} height={58} rx={16} fill={c.color} stroke={dark} strokeWidth={3} />;
      return <path d="M72 145 L128 145 L150 225 Q100 235 50 225 Z" fill={c.color} stroke={dark} strokeWidth={3} />;
    case "BODY":
      if (c.shape === "kimono")
        return (
          <g>
            <path d="M74 146 L126 146 L130 204 L70 204 Z" fill={c.color} stroke={dark} strokeWidth={3} />
            <path d="M88 146 L100 176 L112 146" fill="none" stroke={light} strokeWidth={5} />
            <rect x={72} y={180} width={56} height={9} fill={dark} />
          </g>
        );
      return (
        <g>
          <path d="M70 146 Q100 162 130 146 L132 158 Q100 175 68 158 Z" fill={c.color} stroke={dark} strokeWidth={3} />
          <rect x={112} y={158} width={13} height={30} rx={5} fill={c.color} stroke={dark} strokeWidth={3} />
        </g>
      );
    case "HEAD":
      switch (c.shape) {
        case "beret":
          return (
            <g>
              <ellipse cx={92} cy={30} rx={58} ry={20} fill={c.color} stroke={dark} strokeWidth={3} transform="rotate(-10 92 30)" />
              <circle cx={92} cy={10} r={5} fill={dark} />
            </g>
          );
        case "toque":
          return (
            <g>
              <rect x={66} y={18} width={68} height={24} rx={6} fill={c.color} stroke="#94a3b8" strokeWidth={3} />
              <path d="M62 22 C 50 -10, 90 -14, 100 2 C 110 -14, 150 -10, 138 22 Z" fill={c.color} stroke="#94a3b8" strokeWidth={3} />
            </g>
          );
        case "flower":
          return (
            <g transform="translate(140 34)">
              {[0, 72, 144, 216, 288].map((a) => (
                <ellipse key={a} cx={0} cy={-10} rx={7} ry={11} fill={c.color} transform={`rotate(${a})`} />
              ))}
              <circle r={6} fill="#fde047" />
            </g>
          );
        case "cap":
          return (
            <g>
              <path d="M44 48 Q100 -6 156 48 Z" fill={c.color} stroke={dark} strokeWidth={3} />
              <path d="M140 46 Q175 46 182 56 L140 56 Z" fill={dark} />
            </g>
          );
        case "fedora":
          return (
            <g>
              <ellipse cx={100} cy={40} rx={74} ry={12} fill={dark} />
              <path d="M62 40 Q64 0 100 4 Q136 0 138 40 Z" fill={c.color} stroke={dark} strokeWidth={3} />
              <rect x={62} y={30} width={76} height={8} fill={dark} />
            </g>
          );
        case "crown":
          return <path d="M60 40 L64 6 L82 24 L100 0 L118 24 L136 6 L140 40 Z" fill={c.color} stroke={shade(c.color, -80)} strokeWidth={3} />;
        default: // headband
          return <path d="M42 64 Q100 20 158 64" fill="none" stroke={c.color} strokeWidth={12} strokeLinecap="round" />;
      }
    case "FACE":
      if (c.shape === "monocle")
        return (
          <g>
            <circle cx={122} cy={95} r={17} fill="white" fillOpacity={0.25} stroke={c.color} strokeWidth={4} />
            <path d="M138 100 Q146 130 136 150" fill="none" stroke={c.color} strokeWidth={2} />
          </g>
        );
      if (c.shape === "star-glasses")
        return (
          <g fill="white" fillOpacity={0.3} stroke={c.color} strokeWidth={4}>
            {[78, 122].map((x) => (
              <path key={x} d={`M${x} 77 L${x + 6} 89 L${x + 19} 90 L${x + 9} 99 L${x + 12} 112 L${x} 105 L${x - 12} 112 L${x - 9} 99 L${x - 19} 90 L${x - 6} 89 Z`} />
            ))}
            <path d="M92 95 L108 95" />
          </g>
        );
      return (
        <g fill="white" fillOpacity={0.3} stroke={c.color} strokeWidth={4}>
          <rect x={60} y={80} width={36} height={30} rx={10} />
          <rect x={104} y={80} width={36} height={30} rx={10} />
          <path d="M96 94 L104 94" />
        </g>
      );
    case "HAND":
      return (
        <g transform="translate(172 150)">
          {c.shape === "umbrella" ? (
            <g>
              <path d="M-30 -40 Q0 -78 30 -40 Z" fill={c.color} stroke={dark} strokeWidth={3} />
              <path d="M0 -40 L0 8 Q0 14 -6 12" fill="none" stroke={dark} strokeWidth={4} />
            </g>
          ) : c.shape === "fan" ? (
            <path d="M0 0 L-30 -40 A50 50 0 0 1 30 -40 Z" fill={c.color} stroke={dark} strokeWidth={3} />
          ) : c.shape === "book" ? (
            <rect x={-14} y={-24} width={28} height={34} rx={4} fill={c.color} stroke={dark} strokeWidth={3} />
          ) : (
            <circle r={13} fill={c.color} stroke={dark} strokeWidth={3} />
          )}
        </g>
      );
    default:
      return null;
  }
}

function Hair({ style, color }: { style: string; color: string }) {
  switch (style) {
    case "bob":
      return <path d="M38 92 Q34 20 100 18 Q166 20 162 92 L150 92 Q148 52 100 46 Q52 52 50 92 Z" fill={color} />;
    case "spiky":
      return <path d="M42 70 L52 30 L66 50 L80 16 L94 44 L108 12 L120 44 L136 20 L146 52 L160 36 L158 72 Q100 40 42 70 Z" fill={color} />;
    case "bun":
      return (
        <g fill={color}>
          <circle cx={100} cy={14} r={18} />
          <path d="M42 70 Q48 20 100 20 Q152 20 158 70 Q100 44 42 70 Z" />
        </g>
      );
    case "curly":
      return (
        <g fill={color}>
          {[50, 70, 90, 110, 130, 150].map((x, i) => (
            <circle key={x} cx={x} cy={i % 2 ? 30 : 38} r={18} />
          ))}
        </g>
      );
    default:
      return null;
  }
}

function Eyes({ kind }: { kind: string }) {
  switch (kind) {
    case "round":
      return (
        <g fill="#1f1d2b">
          <circle cx={78} cy={96} r={10} />
          <circle cx={122} cy={96} r={10} />
          <circle cx={81} cy={92} r={3} fill="white" />
          <circle cx={125} cy={92} r={3} fill="white" />
        </g>
      );
    case "happy":
      return (
        <g fill="none" stroke="#1f1d2b" strokeWidth={5} strokeLinecap="round">
          <path d="M68 98 Q78 86 88 98" />
          <path d="M112 98 Q122 86 132 98" />
        </g>
      );
    case "sleepy":
      return (
        <g fill="none" stroke="#1f1d2b" strokeWidth={5} strokeLinecap="round">
          <path d="M68 96 Q78 104 88 96" />
          <path d="M112 96 Q122 104 132 96" />
        </g>
      );
    default:
      return (
        <g fill="#1f1d2b">
          <rect x={72} y={80} width={12} height={32} rx={6} />
          <rect x={116} y={80} width={12} height={32} rx={6} />
          <rect x={75} y={84} width={3} height={10} rx={1.5} fill="#6b6b80" />
          <rect x={119} y={84} width={3} height={10} rx={1.5} fill="#6b6b80" />
        </g>
      );
  }
}

export function Chibi({
  loadout = DEFAULT_LOADOUT,
  cosmetics = [],
  size = 200,
  label,
  background = false,
}: {
  loadout?: Partial<Loadout>;
  cosmetics?: WornCosmetic[];
  size?: number;
  label?: string;
  background?: boolean;
}) {
  const l = { ...DEFAULT_LOADOUT, ...loadout };
  const skin = l.skin;
  const skinDark = shade(skin, -35);
  const skinLight = shade(skin, 35);
  const bySlot = (slot: string) => cosmetics.filter((c) => c.slot === slot);
  const slim = l.body === "slim";
  const bodyW = slim ? 22 : 30;
  return (
    <svg
      viewBox="0 0 200 240"
      width={size}
      height={(size * 240) / 200}
      role="img"
      aria-label={label ?? `Chibi avatar${cosmetics.length ? " wearing " + cosmetics.map((c) => c.name ?? c.shape).join(", ") : ""}`}
    >
      {background && <rect x={0} y={0} width={200} height={240} rx={24} fill="#a5f3fc" />}
      <ellipse cx={100} cy={230} rx={52} ry={8} fill="#000" opacity={0.12} />
      {bySlot("AURA").map((c, i) => <Cosmetic key={`a${i}`} c={c} />)}
      {bySlot("BACK").map((c, i) => <Cosmetic key={`b${i}`} c={c} />)}
      {/* legs */}
      <rect x={100 - bodyW + 2} y={196} width={20} height={32} rx={10} fill={skin} stroke={skinDark} strokeWidth={2} />
      <rect x={100 + bodyW - 22} y={196} width={20} height={32} rx={10} fill={skin} stroke={skinDark} strokeWidth={2} />
      {/* arms (relaxed T-pose) */}
      <path d={`M${100 - bodyW + 4} 152 Q60 150 30 162`} stroke={skin} strokeWidth={18} strokeLinecap="round" fill="none" />
      <path d={`M${100 + bodyW - 4} 152 Q140 150 170 162`} stroke={skin} strokeWidth={18} strokeLinecap="round" fill="none" />
      {/* torso */}
      <rect x={100 - bodyW} y={138} width={bodyW * 2} height={70} rx={bodyW} fill={skin} stroke={skinDark} strokeWidth={2} />
      <ellipse cx={100} cy={180} rx={bodyW - 8} ry={20} fill={skinLight} opacity={0.5} />
      {bySlot("BODY").map((c, i) => <Cosmetic key={`bo${i}`} c={c} />)}
      {/* head */}
      <circle cx={42} cy={100} r={11} fill={skin} stroke={skinDark} strokeWidth={2} />
      <circle cx={158} cy={100} r={11} fill={skin} stroke={skinDark} strokeWidth={2} />
      <circle cx={100} cy={84} r={62} fill={skin} stroke={skinDark} strokeWidth={2} />
      <ellipse cx={82} cy={50} rx={26} ry={14} fill="white" opacity={0.3} />
      <Hair style={l.hair} color={l.hairColor} />
      <Eyes kind={l.eyes} />
      {bySlot("HEAD").map((c, i) => <Cosmetic key={`h${i}`} c={c} />)}
      {bySlot("FACE").map((c, i) => <Cosmetic key={`f${i}`} c={c} />)}
      {bySlot("HAND").map((c, i) => <Cosmetic key={`ha${i}`} c={c} />)}
    </svg>
  );
}

/** Small icon of a single cosmetic (wardrobe grid). */
export function CosmeticIcon({ c, size = 64, locked = false }: { c: WornCosmetic; size?: number; locked?: boolean }) {
  const viewBox: Record<string, string> = {
    HEAD: "30 -20 140 100",
    FACE: "50 70 100 50",
    BODY: "60 135 80 70",
    HAND: "130 90 80 80",
    BACK: "10 100 180 140",
    AURA: "0 0 200 240",
  };
  return (
    <svg viewBox={viewBox[c.slot] ?? "0 0 200 240"} width={size} height={size} aria-hidden style={locked ? { filter: "grayscale(1)", opacity: 0.35 } : undefined}>
      <Cosmetic c={c} />
    </svg>
  );
}
