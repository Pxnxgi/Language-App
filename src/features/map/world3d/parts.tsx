"use client";

import { useMemo } from "react";
import * as THREE from "three";

/** Shared, cached flat-shaded materials for the cozy low-poly look. */
const matCache = new Map<string, THREE.MeshStandardMaterial>();
export function mat(color: string, opts: { emissive?: string; rough?: number; transparent?: number } = {}): THREE.MeshStandardMaterial {
  const key = `${color}|${opts.emissive ?? ""}|${opts.rough ?? ""}|${opts.transparent ?? ""}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      roughness: opts.rough ?? 0.92,
      metalness: 0,
      flatShading: true,
      emissive: opts.emissive ? new THREE.Color(opts.emissive) : undefined,
      emissiveIntensity: opts.emissive ? 0.9 : 0,
      transparent: opts.transparent !== undefined,
      opacity: opts.transparent ?? 1,
    });
    matCache.set(key, m);
  }
  return m;
}

type V3 = [number, number, number];

export function Box({ p, s, c, rot = 0, cast = true }: { p: V3; s: V3; c: string; rot?: number; cast?: boolean }) {
  return (
    <mesh position={p} rotation={[0, rot, 0]} castShadow={cast} receiveShadow material={mat(c)}>
      <boxGeometry args={s} />
    </mesh>
  );
}

/** Pitched roof: triangular prism, ridge along Z (or X when `alongX`). */
export function Roof({ p, w, d, h, c, alongX = false, overhang = 0.4 }: { p: V3; w: number; d: number; h: number; c: string; alongX?: boolean; overhang?: number }) {
  const geo = useMemo(() => {
    const ww = (alongX ? d : w) + overhang * 2;
    const dd = (alongX ? w : d) + overhang * 2;
    const shape = new THREE.Shape();
    shape.moveTo(-ww / 2, 0);
    shape.lineTo(ww / 2, 0);
    shape.lineTo(0, h);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: dd, bevelEnabled: false });
    g.translate(0, 0, -dd / 2);
    return g;
  }, [w, d, h, alongX, overhang]);
  return <mesh geometry={geo} position={p} rotation={[0, alongX ? Math.PI / 2 : 0, 0]} castShadow receiveShadow material={mat(c)} />;
}

/** Simple house: walls + pitched roof + door + windows. */
export function House({ p, w = 4, d = 3.5, h = 2.6, wall = "#f1e4cc", roof = "#c7714f", rot = 0, door = "#7a5236" }: { p: V3; w?: number; d?: number; h?: number; wall?: string; roof?: string; rot?: number; door?: string }) {
  return (
    <group position={p} rotation={[0, rot, 0]}>
      <Box p={[0, h / 2, 0]} s={[w, h, d]} c={wall} />
      <Roof p={[0, h, 0]} w={w} d={d} h={h * 0.55} c={roof} />
      <Box p={[0, 0.7, d / 2 + 0.02]} s={[0.8, 1.4, 0.06]} c={door} cast={false} />
      <Box p={[-w / 4 - 0.2, h * 0.6, d / 2 + 0.02]} s={[0.7, 0.6, 0.06]} c="#9fc3c4" cast={false} />
      <Box p={[w / 4 + 0.2, h * 0.6, d / 2 + 0.02]} s={[0.7, 0.6, 0.06]} c="#9fc3c4" cast={false} />
    </group>
  );
}

export type TreeKind = "round" | "pine" | "sakura" | "maple" | "palm";

export function Tree({ p, kind = "round", scale = 1 }: { p: V3; kind?: TreeKind; scale?: number }) {
  const s = scale;
  const leaf =
    kind === "sakura" ? "#e9b6c4" : kind === "maple" ? "#c8603f" : kind === "pine" ? "#5d7d5a" : kind === "palm" ? "#7fa36a" : "#7f9f6c";
  return (
    <group position={p} scale={s}>
      <mesh position={[0, 0.7, 0]} castShadow material={mat("#7a5a3e")}>
        <cylinderGeometry args={[0.18, 0.26, kind === "palm" ? 2.6 : 1.4, 6]} />
      </mesh>
      {kind === "pine" ? (
        <>
          <mesh position={[0, 2.0, 0]} castShadow material={mat(leaf)}>
            <coneGeometry args={[1.2, 2.0, 7]} />
          </mesh>
          <mesh position={[0, 2.9, 0]} castShadow material={mat("#6a8b63")}>
            <coneGeometry args={[0.85, 1.5, 7]} />
          </mesh>
        </>
      ) : kind === "palm" ? (
        [0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} position={[Math.cos(i * 1.26) * 0.7, 2.7, Math.sin(i * 1.26) * 0.7]} rotation={[Math.sin(i * 1.26) * 0.5, 0, -Math.cos(i * 1.26) * 0.5]} castShadow material={mat(leaf)}>
            <boxGeometry args={[1.5, 0.08, 0.45]} />
          </mesh>
        ))
      ) : (
        <>
          <mesh position={[0, 2.1, 0]} castShadow material={mat(leaf)}>
            <icosahedronGeometry args={[1.15, 0]} />
          </mesh>
          <mesh position={[0.45, 2.6, 0.2]} castShadow material={mat(leaf)}>
            <icosahedronGeometry args={[0.7, 0]} />
          </mesh>
        </>
      )}
    </group>
  );
}

export function Bush({ p, c = "#86a571", r = 0.6 }: { p: V3; c?: string; r?: number }) {
  return (
    <mesh position={p} castShadow material={mat(c)}>
      <icosahedronGeometry args={[r, 0]} />
    </mesh>
  );
}

export function Rock({ p, r = 0.6, c = "#b5ab9a" }: { p: V3; r?: number; c?: string }) {
  return (
    <mesh position={p} castShadow receiveShadow material={mat(c)} scale={[1, 0.6, 1]}>
      <dodecahedronGeometry args={[r, 0]} />
    </mesh>
  );
}

/** Low compound wall around a lot with an entrance gap (like a top-down game map). */
export function CompoundWall({ w, d, gate, c = "#b9a283", h = 0.9, gap = 4 }: { w: number; d: number; gate: "n" | "s" | "e" | "w"; c?: string; h?: number; gap?: number }) {
  const t = 0.45;
  const segs: { p: V3; s: V3 }[] = [];
  const side = (which: "n" | "s" | "e" | "w") => {
    const horizontal = which === "n" || which === "s";
    const len = horizontal ? w : d;
    const fixed = which === "n" ? -d / 2 : which === "s" ? d / 2 : which === "w" ? -w / 2 : w / 2;
    const pieces = which === gate ? [[-len / 2, -gap / 2], [gap / 2, len / 2]] : [[-len / 2, len / 2]];
    for (const [a, b] of pieces) {
      const mid = (a + b) / 2;
      const l = b - a;
      segs.push(horizontal ? { p: [mid, h / 2, fixed], s: [l + t, h, t] } : { p: [fixed, h / 2, mid], s: [t, h, l + t] });
    }
  };
  (["n", "s", "e", "w"] as const).forEach(side);
  return (
    <group>
      {segs.map((sg, i) => (
        <Box key={i} p={sg.p} s={sg.s} c={c} />
      ))}
      {/* corner posts */}
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz], i) => (
        <Box key={`c${i}`} p={[(sx * w) / 2, h / 2 + 0.15, (sz * d) / 2]} s={[0.75, h + 0.3, 0.75]} c="#a48c6c" />
      ))}
    </group>
  );
}

export function Fence({ from, to, c = "#a9825c" }: { from: [number, number]; to: [number, number]; c?: string }) {
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const len = Math.hypot(dx, dz);
  const n = Math.max(2, Math.round(len / 1.4));
  const rot = Math.atan2(dx, dz);
  return (
    <group>
      {Array.from({ length: n + 1 }, (_, i) => (
        <Box key={i} p={[from[0] + (dx * i) / n, 0.45, from[1] + (dz * i) / n]} s={[0.18, 0.9, 0.18]} c={c} />
      ))}
      <Box p={[(from[0] + to[0]) / 2, 0.6, (from[1] + to[1]) / 2]} s={[0.08, 0.1, len]} rot={rot} c={c} />
      <Box p={[(from[0] + to[0]) / 2, 0.3, (from[1] + to[1]) / 2]} s={[0.08, 0.1, len]} rot={rot} c={c} />
    </group>
  );
}

export function Bench({ p, rot = 0 }: { p: V3; rot?: number }) {
  return (
    <group position={p} rotation={[0, rot, 0]}>
      <Box p={[0, 0.45, 0]} s={[1.6, 0.12, 0.5]} c="#9a6e4a" />
      <Box p={[0, 0.8, -0.22]} s={[1.6, 0.4, 0.08]} c="#9a6e4a" />
      <Box p={[-0.65, 0.22, 0]} s={[0.12, 0.45, 0.45]} c="#5c4a3b" />
      <Box p={[0.65, 0.22, 0]} s={[0.12, 0.45, 0.45]} c="#5c4a3b" />
    </group>
  );
}

export function Lamp({ p, glow = "#ffd88a" }: { p: V3; glow?: string }) {
  return (
    <group position={p}>
      <Box p={[0, 1.1, 0]} s={[0.12, 2.2, 0.12]} c="#4b4038" />
      <mesh position={[0, 2.3, 0]} material={mat("#fff1c9", { emissive: glow })}>
        <boxGeometry args={[0.35, 0.35, 0.35]} />
      </mesh>
    </group>
  );
}

export function Lantern({ p, c = "#e2674a" }: { p: V3; c?: string }) {
  return (
    <mesh position={p} material={mat(c, { emissive: c })}>
      <sphereGeometry args={[0.28, 8, 6]} />
    </mesh>
  );
}

/** Market stall: counter + striped canopy + goods. */
export function Stall({ p, c, rot = 0, goods = ["#d9a441", "#c7714f", "#86a571"] }: { p: V3; c: string; rot?: number; goods?: string[] }) {
  return (
    <group position={p} rotation={[0, rot, 0]}>
      <Box p={[0, 0.5, 0]} s={[2.6, 1, 1.4]} c="#a77a52" />
      {goods.map((g, i) => (
        <mesh key={i} position={[-0.8 + i * 0.8, 1.15, 0]} castShadow material={mat(g)}>
          <icosahedronGeometry args={[0.28, 0]} />
        </mesh>
      ))}
      {[-1.15, 1.15].map((x) => (
        <Box key={x} p={[x, 1.3, -0.6]} s={[0.1, 2.6, 0.1]} c="#6b4f38" />
      ))}
      <Roof p={[0, 2.5, -0.1]} w={2.8} d={1.9} h={0.55} c={c} overhang={0.1} />
    </group>
  );
}

export function Umbrella({ p, c }: { p: V3; c: string }) {
  return (
    <group position={p}>
      <Box p={[0, 0.9, 0]} s={[0.08, 1.8, 0.08]} c="#e8dcc6" />
      <mesh position={[0, 1.85, 0]} castShadow material={mat(c)}>
        <coneGeometry args={[1.2, 0.5, 8]} />
      </mesh>
    </group>
  );
}

export function Table({ p }: { p: V3 }) {
  return (
    <group position={p}>
      <mesh position={[0, 0.7, 0]} castShadow material={mat("#efe2c8")}>
        <cylinderGeometry args={[0.55, 0.55, 0.08, 10]} />
      </mesh>
      <Box p={[0, 0.35, 0]} s={[0.1, 0.7, 0.1]} c="#5c4a3b" />
      {[-0.8, 0.8].map((x) => (
        <Box key={x} p={[x, 0.3, 0]} s={[0.4, 0.6, 0.4]} c="#9a6e4a" />
      ))}
    </group>
  );
}
