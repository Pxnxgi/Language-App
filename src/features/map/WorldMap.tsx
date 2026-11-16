"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Component,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { MapData } from "@/server/course";
import { worldFor, type WorldLocation } from "@/lib/map/world";
import { Icon } from "@/components/Icon";
import type { LocationStatus, MapCommand } from "./world3d/WorldScene";

const WorldScene = dynamic(() => import("./world3d/WorldScene"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#e9dfcb]">
      <p className="animate-pulse font-serif text-lg text-muted">Unrolling the map…</p>
    </div>
  ),
});

type Topic = MapData["topics"][number];

/** If WebGL is unavailable the 3D scene fails; keep the rest of the map UI usable. */
class SceneBoundary extends Component<
  { children: ReactNode; onFail: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    if (this.state.failed)
      return (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#e9dfcb] p-6 text-center">
          <p className="font-serif text-lg">The 3D map couldn’t start on this device.</p>
          <p className="text-sm text-muted">Use the Directory to find and open any topic.</p>
        </div>
      );
    return this.props.children;
  }
}
const LEVELS = ["BEGINNER", "INTERMEDIATE", "ADVANCED"] as const;
const LEVEL_LABEL: Record<string, string> = {
  BEGINNER: "Beginner",
  INTERMEDIATE: "Intermediate",
  ADVANCED: "Advanced",
};
const LEVEL_STYLE: Record<string, string> = {
  BEGINNER: "bg-brand-soft text-brand-dark",
  INTERMEDIATE: "bg-honey-soft text-[#8a6418]",
  ADVANCED: "bg-clay-soft text-clay",
};

function StateMark({ state }: { state: string }) {
  if (state === "MASTERED")
    return (
      <span className="text-gold" title="Mastered" aria-label="mastered">
        <Icon name="crown" size={18} />
      </span>
    );
  if (state === "CLEARED")
    return (
      <span className="text-bronze" title="Cleared" aria-label="cleared">
        <Icon name="medal" size={18} />
      </span>
    );
  return (
    <span
      className="h-[18px] w-[18px] rounded-full border-2 border-line"
      aria-label="not started"
    />
  );
}

export function WorldMap({ map }: { map: MapData }) {
  const world = useMemo(() => worldFor(map.language.mapTheme), [map.language.mapTheme]);
  const [selected, setSelected] = useState<string | null>(null);
  const [dirOpen, setDirOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState<string>("ALL");
  const [command, setCommand] = useState<{ cmd: MapCommand; n: number } | null>(null);
  const [hint, setHint] = useState(true);
  const labelRefs = useRef<Record<string, HTMLElement | null>>({});

  const send = useCallback(
    (cmd: MapCommand) => setCommand((c) => ({ cmd, n: (c?.n ?? 0) + 1 })),
    [],
  );

  const topicsAt = useCallback(
    (l: WorldLocation) =>
      l.topics
        .map((slug) => map.topics.find((t) => t.slug === slug))
        .filter((t): t is Topic => Boolean(t)),
    [map.topics],
  );

  const status = useMemo(() => {
    const out: Record<string, LocationStatus> = {};
    for (const l of world.locations) {
      const ts = topicsAt(l);
      out[l.id] = {
        total: ts.length,
        mastered: ts.filter((t) => t.state === "MASTERED").length,
        cleared: ts.filter((t) => t.state === "CLEARED").length,
      };
    }
    return out;
  }, [world, topicsAt]);

  const selectedRef = useRef<string | null>(null);
  selectedRef.current = selected;

  /** Close the location panel and fly back to the view from before zooming in. */
  const deselect = useCallback(() => {
    if (!selectedRef.current) return;
    setSelected(null);
    send({ kind: "restore" });
  }, [send]);

  const focusLocation = useCallback(
    (id: string) => {
      const l = world.locations.find((x) => x.id === id);
      if (!l) return;
      setSelected(id);
      send({ kind: "focus", x: l.x, z: l.z });
    },
    [world, send],
  );

  /** Map clicks toggle: clicking the selected location again deselects and zooms back out. */
  const toggleLocation = useCallback(
    (id: string) => (selectedRef.current === id ? deselect() : focusLocation(id)),
    [deselect, focusLocation],
  );

  useEffect(() => {
    const t = setTimeout(() => setHint(false), 7000);
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        deselect();
        setDirOpen(false);
      }
    };
    window.addEventListener("keydown", esc);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", esc);
    };
  }, [deselect]);

  const loc = selected ? world.locations.find((l) => l.id === selected) : null;
  const mastered = map.topics.filter((t) => t.state === "MASTERED").length;
  const cleared = map.topics.filter((t) => t.state === "CLEARED").length;

  const q = query.trim().toLowerCase();
  const directory = world.locations
    .map((l) => ({
      l,
      topics: topicsAt(l).filter(
        (t) =>
          (level === "ALL" || t.level === level) &&
          (!q ||
            t.name.toLowerCase().includes(q) ||
            l.name.toLowerCase().includes(q) ||
            l.local.toLowerCase().includes(q)),
      ),
    }))
    .filter(
      (g) =>
        g.topics.length > 0 ||
        (g.l.kind === "training" && (!q || "training review".includes(q)) && level === "ALL"),
    );

  return (
    <div
      className="fixed inset-0 z-0 select-none"
      aria-label={`${world.title} — ${map.language.name} world map`}
    >
      <div className="absolute inset-0">
        <SceneBoundary onFail={() => setDirOpen(true)}>
          <WorldScene
            world={world}
            status={status}
            selectedId={selected}
            onSelect={(id) => (id ? toggleLocation(id) : deselect())}
            command={command}
            labels={labelRefs}
          />
        </SceneBoundary>
        {/* signposts, positioned every frame by the scene */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {world.locations.map((l) => {
            const s = status[l.id];
            return (
              <button
                key={l.id}
                ref={(el) => {
                  labelRefs.current[l.id] = el;
                }}
                type="button"
                onClick={() => toggleLocation(l.id)}
                aria-pressed={selected === l.id}
                style={{ opacity: 0 }}
                className={`pointer-events-auto absolute top-0 left-0 flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-extrabold whitespace-nowrap shadow-[0_4px_12px_-4px_rgba(61,48,41,0.45)] transition-colors will-change-transform ${
                  selected === l.id
                    ? "border-honey bg-honey-soft text-ink"
                    : "border-line bg-card/95 text-ink hover:bg-paper"
                }`}
                data-testid={`map-label-${l.id}`}
              >
                <span className="font-serif text-[13px]">{l.local}</span>
                {l.local !== l.name && <span className="font-semibold text-muted">· {l.name}</span>}
                {s && s.total > 0 && (
                  <span className="ml-0.5 rounded-full bg-paper-deep px-1.5 text-[10px] text-muted">
                    {s.mastered}/{s.total}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Title card */}
      <div className="pointer-events-none absolute top-[4.75rem] left-1/2 w-[min(28rem,calc(100%-1.5rem))] -translate-x-1/2">
        <div className="pointer-events-auto flex items-center justify-between gap-3 rounded-[1.25rem] border border-line bg-card/90 px-4 py-2.5 shadow-[var(--shadow-soft)] backdrop-blur">
          <div>
            <p className="eyebrow">
              {map.language.name} · {map.language.nativeName}
            </p>
            <p className="font-serif text-xl font-semibold">{world.title}</p>
          </div>
          <div className="flex gap-2 text-sm font-bold">
            <span className="flex items-center gap-1 text-gold" title="Mastered">
              <Icon name="crown" size={18} /> {mastered}
            </span>
            <span className="flex items-center gap-1 text-bronze" title="Cleared">
              <Icon name="medal" size={18} /> {cleared}
            </span>
          </div>
        </div>
      </div>

      {/* Map controls */}
      <div className="absolute top-[10.5rem] right-3 flex flex-col gap-2">
        {(
          [
            ["zoomIn", "zoomIn", "Zoom in"],
            ["zoomOut", "zoomOut", "Zoom out"],
            ["home", "home", "Back to the town centre"],
          ] as const
        ).map(([cmd, icon, label]) => (
          <button
            key={cmd}
            type="button"
            aria-label={label}
            title={label}
            onClick={() => send({ kind: cmd })}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-card/95 text-ink shadow-[var(--shadow-soft)] hover:bg-paper"
          >
            <Icon name={icon} size={20} />
          </button>
        ))}
      </div>

      {/* Controls hint */}
      {hint && (
        <div className="animate-rise pointer-events-none absolute bottom-44 left-1/2 sm:bottom-28 -translate-x-1/2 rounded-full bg-ink/80 px-4 py-2 text-xs font-bold whitespace-nowrap text-card">
          <span className="hidden sm:inline">
            Right-drag to pan · Scroll to zoom · Click a place to explore
          </span>
          <span className="sm:hidden">Drag to pan · Pinch to zoom · Tap a place</span>
        </div>
      )}

      {/* Directory book */}
      <div className="absolute bottom-28 left-3 z-10 flex flex-col items-start gap-2">
        {dirOpen && (
          <section
            className="animate-rise flex max-h-[min(70dvh,34rem)] w-[min(22rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-[1.4rem] border border-[#c9b08a] bg-[#fbf5e9] shadow-[var(--shadow-lift)]"
            aria-label="Directory"
            data-testid="directory"
          >
            <div className="border-b border-line bg-[#f3e6cf] px-4 pt-3 pb-3">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-lg font-semibold">Directory</h2>
                <button
                  type="button"
                  aria-label="Close directory"
                  onClick={() => setDirOpen(false)}
                  className="rounded-full p-1 text-muted hover:bg-paper"
                >
                  <Icon name="close" size={18} />
                </button>
              </div>
              <label className="mt-2 flex items-center gap-2 rounded-full border border-line bg-card px-3 py-1.5 focus-within:ring-4 focus-within:ring-honey-soft">
                <Icon name="search" size={16} className="text-muted" />
                <span className="sr-only">Search topics</span>
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Find a topic or place…"
                  className="w-full bg-transparent text-sm outline-none"
                  data-testid="directory-search"
                />
              </label>
              <div className="mt-2 flex flex-wrap gap-1" role="group" aria-label="Filter by level">
                {["ALL", ...LEVELS].map((lv) => (
                  <button
                    key={lv}
                    type="button"
                    aria-pressed={level === lv}
                    onClick={() => setLevel(lv)}
                    className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold transition ${level === lv ? "bg-ink text-card" : "bg-card text-muted hover:text-ink"}`}
                  >
                    {lv === "ALL" ? "All levels" : LEVEL_LABEL[lv]}
                  </button>
                ))}
              </div>
            </div>
            <ul className="flex-1 overflow-y-auto px-2 py-2">
              {directory.length === 0 && (
                <li className="p-4 text-center text-sm text-muted">Nothing matches “{query}”.</li>
              )}
              {directory.map(({ l, topics }) => (
                <li key={l.id} className="mb-1">
                  <button
                    type="button"
                    onClick={() => focusLocation(l.id)}
                    className="flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left hover:bg-paper"
                    data-testid={`dir-location-${l.id}`}
                  >
                    <Icon name="pin" size={16} className="text-clay" />
                    <span className="font-serif font-semibold">{l.local}</span>
                    {l.local !== l.name && <span className="text-xs text-muted">{l.name}</span>}
                  </button>
                  <ul className="ml-7 border-l border-dashed border-line pl-2">
                    {topics.map((t) => (
                      <li
                        key={t.id}
                        className="flex items-center gap-2 py-0.5"
                        data-testid={`dir-topic-${t.id}`}
                        data-state={t.state}
                      >
                        <StateMark state={t.state} />
                        <Link
                          href={`/topic/${t.id}`}
                          className="flex-1 truncate text-sm font-bold hover:text-brand-dark"
                        >
                          {t.name}
                        </Link>
                        <span
                          className={`rounded-full px-1.5 py-px text-[10px] font-extrabold ${LEVEL_STYLE[t.level]}`}
                        >
                          {LEVEL_LABEL[t.level]?.slice(0, 3)}
                        </span>
                        <button
                          type="button"
                          aria-label={`Show ${t.name} on the map`}
                          onClick={() => focusLocation(l.id)}
                          className="rounded-full p-1 text-muted hover:bg-paper hover:text-ink"
                        >
                          <Icon name="locate" size={16} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </section>
        )}
        <button
          type="button"
          onClick={() => setDirOpen((o) => !o)}
          aria-expanded={dirOpen}
          aria-label="Directory: search topics"
          className="group flex items-center gap-2 rounded-full border border-[#b8986c] bg-[#8a5a3c] py-2 pr-4 pl-2 font-bold text-[#fbf1dc] shadow-[0_4px_0_#5f3d28,var(--shadow-lift)] transition hover:bg-[#9a6646] active:translate-y-px active:shadow-[0_2px_0_#5f3d28]"
          data-testid="directory-toggle"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#fbf1dc] text-[#8a5a3c]">
            <Icon name="book" size={18} />
          </span>
          Directory
        </button>
      </div>

      {/* Location panel */}
      {loc && (
        <section
          key={loc.id}
          className="animate-rise absolute right-3 bottom-28 left-3 z-20 mx-auto max-h-[55dvh] overflow-y-auto rounded-[1.5rem] border border-line bg-card/97 p-4 shadow-[var(--shadow-lift)] sm:right-3 sm:left-auto sm:w-[22rem]"
          aria-label={`${loc.name}`}
          data-testid="location-panel"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="eyebrow" style={{ color: loc.accent }}>
                {loc.name}
              </p>
              <h2 className="font-serif text-2xl font-semibold">{loc.local}</h2>
            </div>
            <button
              type="button"
              aria-label="Close"
              onClick={deselect}
              className="rounded-full p-1.5 text-muted hover:bg-paper"
            >
              <Icon name="close" size={18} />
            </button>
          </div>
          <p className="mt-1 text-sm text-slate-600">{loc.blurb}</p>
          {loc.kind === "training" ? (
            <Link href="/training" className="btn-primary mt-3 w-full" data-testid="open-training">
              <Icon name="training" size={18} /> Enter Training Grounds
              {map.dueCount > 0 && (
                <span className="rounded-full bg-card px-2 text-xs text-brand-dark">
                  {map.dueCount} due
                </span>
              )}
            </Link>
          ) : (
            <ul className="mt-3 flex flex-col gap-2">
              {topicsAt(loc).map((t) => (
                <li key={t.id}>
                  <Link
                    href={`/topic/${t.id}`}
                    className="flex items-center gap-3 rounded-2xl border border-line bg-paper/60 px-3 py-2.5 transition hover:border-brand hover:bg-brand-soft/60"
                    data-testid={`open-topic-${t.id}`}
                  >
                    <StateMark state={t.state} />
                    <span className="flex-1">
                      <span className="block font-bold">{t.name}</span>
                      <span className="text-xs text-muted">
                        CEFR {t.cefr}
                        {t.bestAccuracy !== null && ` · best ${Math.round(t.bestAccuracy * 100)}%`}
                      </span>
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${LEVEL_STYLE[t.level]}`}
                    >
                      {LEVEL_LABEL[t.level]}
                    </span>
                    <Icon name="next" size={16} className="text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
