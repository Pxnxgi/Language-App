"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { MapData } from "@/server/course";
import { MAP_H, MAP_W, SCRIPT_DOJO_POS, TRAINING_GROUNDS_POS } from "@/lib/map/layout";

const STATE_STYLE: Record<string, { fill: string; ring: string; label: string }> = {
  LOCKED: { fill: "#cbd5e1", ring: "#94a3b8", label: "locked" },
  AVAILABLE: { fill: "#ffffff", ring: "#0d9488", label: "available" },
  CLEARED: { fill: "#fcd9b6", ring: "#b45309", label: "cleared (bronze)" },
  MASTERED: { fill: "#fde68a", ring: "#ca8a04", label: "mastered (gold)" },
};

const ZOOMS = [1, 1.5, 2.2];

function Decorations({ theme }: { theme: string }) {
  if (theme === "mountain-shrine") {
    return (
      <g aria-hidden>
        {[[120, 260], [380, 180], [700, 240], [900, 150]].map(([x, y], i) => (
          <path key={i} d={`M${x - 140} ${y + 200} L${x} ${y} L${x + 140} ${y + 200} Z`} fill="#c4b5fd" opacity={0.6} />
        ))}
        <path d="M430 120 L570 120 M440 140 L560 140 M455 120 L455 200 M545 120 L545 200" stroke="#dc2626" strokeWidth={14} strokeLinecap="round" />
        {[[80, 900], [900, 820], [140, 1500], [880, 1400]].map(([x, y], i) => (
          <text key={i} x={x} y={y} fontSize={60}>🌸</text>
        ))}
        <path d="M0 1080 C 200 1040, 400 1120, 600 1060 S 900 1100, 1000 1060" stroke="#93c5fd" strokeWidth={30} fill="none" opacity={0.7} />
      </g>
    );
  }
  return (
    <g aria-hidden>
      <path d="M0 0 L120 0 C 90 300, 140 600, 80 900 S 120 1500, 60 1800 L0 1800 Z" fill="#7dd3fc" opacity={0.8} />
      {[[60, 300], [40, 1100]].map(([x, y], i) => (
        <text key={i} x={x - 30} y={y} fontSize={50}>⛵</text>
      ))}
      {[[880, 1500], [900, 950], [860, 420]].map(([x, y], i) => (
        <g key={i}>
          <rect x={x - 40} y={y - 30} width={80} height={60} fill="#fef3c7" stroke="#d97706" strokeWidth={4} />
          <path d={`M${x - 50} ${y - 30} L${x} ${y - 70} L${x + 50} ${y - 30} Z`} fill="#f97316" />
        </g>
      ))}
      {[[300, 150], [650, 120]].map(([x, y], i) => (
        <path key={i} d={`M${x - 160} ${y + 160} L${x} ${y} L${x + 160} ${y + 160} Z`} fill="#c4b5fd" opacity={0.5} />
      ))}
    </g>
  );
}

export function MapView({ map }: { map: MapData }) {
  const [zoom, setZoom] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const firstAvailable = map.topics.find((t) => t.state === "AVAILABLE" && t.kind !== "SCRIPT_DOJO") ?? map.topics[0];

  useEffect(() => {
    const el = scroller.current;
    if (!el || !firstAvailable) return;
    const scale = el.scrollWidth / MAP_W;
    el.scrollTop = firstAvailable.y * scale - el.clientHeight / 2;
    el.scrollLeft = firstAvailable.x * scale - el.clientWidth / 2;
  }, [zoom, firstAvailable]);

  // path through topic nodes in order (excluding the dojo)
  const pathTopics = map.topics.filter((t) => t.kind !== "SCRIPT_DOJO");
  const d = pathTopics.map((t, i) => `${i ? "L" : "M"}${t.x} ${t.y}`).join(" ");
  const hasDojo = map.topics.some((t) => t.kind === "SCRIPT_DOJO");

  return (
    <div className="relative">
      <div className="absolute top-2 right-2 z-10 flex flex-col gap-1">
        <button className="btn-secondary h-10 w-10 p-0" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(ZOOMS.length - 1, z + 1))}>
          +
        </button>
        <button className="btn-secondary h-10 w-10 p-0" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0, z - 1))}>
          −
        </button>
      </div>
      <div
        ref={scroller}
        className="h-[calc(100dvh-190px)] overflow-auto rounded-3xl border-2 border-slate-200 bg-emerald-50"
        aria-label={`${map.language.name} world map. Scroll to pan.`}
      >
        <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} style={{ width: `${ZOOMS[zoom] * 100}%`, height: "auto", display: "block" }} role="group" aria-label={`${map.language.name} world map`}>
          {map.regions.map((r) => (
            <g key={r.id}>
              <rect x={r.x} y={r.y} width={r.w} height={r.h} fill={r.color} opacity={0.55} />
              <text x={500} y={r.y + 50} textAnchor="middle" fontSize={40} fontWeight={800} fill="#334155">
                {r.name}
              </text>
            </g>
          ))}
          <Decorations theme={map.language.mapTheme} />
          <path d={d} stroke="#a16207" strokeWidth={14} strokeDasharray="4 22" strokeLinecap="round" fill="none" opacity={0.6} />

          {/* Training Grounds building */}
          <Link href="/training" aria-label={`Training Grounds: review hub, ${map.dueCount} cards due`}>
            <g transform={`translate(${TRAINING_GROUNDS_POS.x} ${TRAINING_GROUNDS_POS.y})`}>
              <rect x={-70} y={-50} width={140} height={90} rx={12} fill="#fde68a" stroke="#92400e" strokeWidth={5} />
              <path d="M-85 -50 L0 -110 L85 -50 Z" fill="#b91c1c" />
              <text y={10} textAnchor="middle" fontSize={44}>🏋️</text>
              <text y={75} textAnchor="middle" fontSize={26} fontWeight={800} fill="#1f2937">Training</text>
              {map.dueCount > 0 && (
                <g transform="translate(60 -60)">
                  <circle r={24} fill="#dc2626" />
                  <text y={9} textAnchor="middle" fontSize={26} fontWeight={800} fill="white">{map.dueCount}</text>
                </g>
              )}
            </g>
          </Link>

          {map.topics.map((t) => {
            const s = STATE_STYLE[t.state];
            const isDojo = t.kind === "SCRIPT_DOJO";
            const node = (
              <g transform={`translate(${t.x} ${t.y})`}>
                {isDojo ? (
                  <>
                    <rect x={-60} y={-55} width={120} height={95} rx={10} fill="#fecaca" stroke="#b91c1c" strokeWidth={5} />
                    <path d="M-75 -55 L0 -100 L75 -55 Z" fill="#7f1d1d" />
                  </>
                ) : (
                  <>
                    <circle r={58} fill={s.ring} opacity={0.25} />
                    <circle r={48} fill={s.fill} stroke={s.ring} strokeWidth={7} />
                  </>
                )}
                <text y={14} textAnchor="middle" fontSize={44} style={t.state === "LOCKED" ? { filter: "grayscale(1)", opacity: 0.5 } : undefined}>
                  {t.state === "LOCKED" ? "🔒" : t.emoji}
                </text>
                <text y={isDojo ? 70 : 84} textAnchor="middle" fontSize={26} fontWeight={800} fill="#1f2937" stroke="white" strokeWidth={6} paintOrder="stroke">
                  {t.name.replace("Script Dojo: ", "Dojo: ")}
                </text>
                {t.state === "MASTERED" && <text x={36} y={-30} fontSize={30}>👑</text>}
              </g>
            );
            return t.state === "LOCKED" ? (
              <g key={t.id} role="img" aria-label={`${t.name}: ${s.label}`} data-state={t.state}>
                {node}
              </g>
            ) : (
              <Link key={t.id} href={`/topic/${t.id}`} aria-label={`${t.name}: ${s.label}`} data-state={t.state} data-testid={`node-${t.id}`}>
                {node}
              </Link>
            );
          })}

          {/* Fog of war over regions with nothing reachable */}
          {map.regions.filter((r) => r.fogged).map((r) => (
            <g key={`fog-${r.id}`} aria-hidden>
              <rect x={r.x} y={r.y} width={r.w} height={r.h} fill="#f8fafc" opacity={0.82} />
              {[0.2, 0.5, 0.8].map((fx, i) => (
                <ellipse key={i} cx={r.x + r.w * fx} cy={r.y + r.h * (0.35 + i * 0.15)} rx={180} ry={70} fill="white" opacity={0.9} />
              ))}
              <text x={500} y={r.y + r.h / 2} textAnchor="middle" fontSize={34} fontWeight={800} fill="#64748b">
                ☁️ Clear 3 topics below to explore
              </text>
            </g>
          ))}
          {!hasDojo && <g aria-hidden transform={`translate(${SCRIPT_DOJO_POS.x} ${SCRIPT_DOJO_POS.y})`} />}
        </svg>
      </div>
    </div>
  );
}
