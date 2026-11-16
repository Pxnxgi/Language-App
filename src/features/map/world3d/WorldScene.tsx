"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { MapControls } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { MapControls as MapControlsImpl } from "three-stdlib";
import { roads, type WorldLayout, type WorldLocation } from "@/lib/map/world";
import { hash } from "@/lib/content/generator";
import { Bush, CompoundWall, Rock, Tree, mat } from "./parts";
import { LocationModel, LotFloor } from "./Locations";

export interface LocationStatus {
  total: number;
  mastered: number;
  cleared: number;
}

/**
 * Camera commands. `focus` zooms to a location and remembers the view from
 * before the first focus; `restore` flies back to that remembered view.
 */
export type MapCommand = { kind: "zoomIn" | "zoomOut" | "home" | "restore" } | { kind: "focus"; x: number; z: number };

const CAMERA_OFFSET = new THREE.Vector3(0, 66, 38);
const MIN_DIST = 20;
const MAX_DIST = 110;

/** Deterministic pseudo-random in [0,1). */
function rand(seed: string) {
  return (hash(seed) % 10000) / 10000;
}

function Ground({ world }: { world: WorldLayout }) {
  const size = world.half * 2 + 60;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow material={mat(world.grass)}>
        <planeGeometry args={[size, size]} />
      </mesh>
      {/* soft grass patches for texture */}
      {Array.from({ length: 40 }, (_, i) => {
        const x = (rand(`gx${i}`) - 0.5) * world.half * 2;
        const z = (rand(`gz${i}`) - 0.5) * world.half * 2;
        const r = 2 + rand(`gr${i}`) * 4;
        return (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[x, -0.01, z]} receiveShadow material={mat(i % 2 ? "#97b07c" : "#a8c08f")}>
            <circleGeometry args={[r, 9]} />
          </mesh>
        );
      })}
      {world.water && (
        <group>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-world.half - 30 + world.water.width / 2 + 15, 0.0, 0]} material={mat("#82b4b8", { rough: 0.25 })}>
            <planeGeometry args={[world.water.width + 30, size]} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-world.half + world.water.width + 0.6, 0.01, 0]} material={mat("#ead8b0")}>
            <planeGeometry args={[2.4, size]} />
          </mesh>
          {[-30, -12, 18, 36].map((z) => (
            <group key={z} position={[-world.half + 2, 0.05, z]}>
              <mesh castShadow material={mat("#f1e4cc")} rotation={[0, 0.6, 0]}>
                <boxGeometry args={[1.2, 0.4, 2.6]} />
              </mesh>
              <mesh position={[0, 0.9, 0]} material={mat("#f6efe2")}>
                <coneGeometry args={[0.6, 1.4, 3]} />
              </mesh>
            </group>
          ))}
        </group>
      )}
      {world.river && (
        <group>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[10.7, 0.02, 0]} material={mat("#82b4b8", { rough: 0.25 })}>
            <planeGeometry args={[1.6, size]} />
          </mesh>
          {/* bridge where the main street crosses */}
          <group position={[10.7, 0, world.locations.find((l) => l.id === world.hub)!.z]}>
            <mesh position={[0, 0.25, 0]} castShadow receiveShadow material={mat("#a9825c")}>
              <boxGeometry args={[3, 0.3, 3.6]} />
            </mesh>
            {[-1.75, 1.75].map((z) => (
              <mesh key={z} position={[0, 0.65, z]} castShadow material={mat("#c0392b")}>
                <boxGeometry args={[3, 0.5, 0.15]} />
              </mesh>
            ))}
          </group>
        </group>
      )}
      {world.mountains &&
        [-38, -22, -6, 12, 28, 42].map((x, i) => (
          <mesh key={x} position={[x, 3.5 + (i % 2) * 1.5, -world.half - 6]} castShadow material={mat(i % 2 ? "#8ea883" : "#9db58e")}>
            <coneGeometry args={[9 + (i % 3), 9 + (i % 2) * 3, 6]} />
          </mesh>
        ))}
    </group>
  );
}

function Roads({ world }: { world: WorldLayout }) {
  const segs = useMemo(() => roads(world), [world]);
  return (
    <group>
      {segs.map((s, i) => {
        const len = Math.hypot(s.x2 - s.x1, s.z2 - s.z1) + 3.2;
        const horizontal = Math.abs(s.x2 - s.x1) > Math.abs(s.z2 - s.z1);
        if (len < 3.3) return null;
        return (
          <mesh
            key={i}
            rotation={[-Math.PI / 2, 0, 0]}
            position={[(s.x1 + s.x2) / 2, 0.015 + (i % 2) * 0.001, (s.z1 + s.z2) / 2]}
            receiveShadow
            material={mat("#d6c39e")}
          >
            <planeGeometry args={horizontal ? [len, 3.2] : [3.2, len]} />
          </mesh>
        );
      })}
    </group>
  );
}

/** Trees and bushes scattered where nothing else is. */
function Scenery({ world }: { world: WorldLayout }) {
  const items = useMemo(() => {
    const segs = roads(world);
    const out: { x: number; z: number; kind: "tree" | "bush" | "rock"; variant: number }[] = [];
    const blocked = (x: number, z: number) => {
      if (world.water && x < -world.half + world.water.width + 2.5) return true;
      if (world.river && Math.abs(x - 10.7) < 2) return true;
      for (const l of world.locations) if (Math.abs(x - l.x) < l.w / 2 + 1.8 && Math.abs(z - l.z) < l.d / 2 + 1.8) return true;
      for (const s of segs) {
        const minX = Math.min(s.x1, s.x2) - 2.6, maxX = Math.max(s.x1, s.x2) + 2.6;
        const minZ = Math.min(s.z1, s.z2) - 2.6, maxZ = Math.max(s.z1, s.z2) + 2.6;
        if (x > minX && x < maxX && z > minZ && z < maxZ) return true;
      }
      return false;
    };
    for (let i = 0; i < 260 && out.length < 120; i++) {
      const x = (rand(`tx${world.theme}${i}`) - 0.5) * (world.half * 2 + 8);
      const z = (rand(`tz${world.theme}${i}`) - 0.5) * (world.half * 2 + 8);
      if (blocked(x, z)) continue;
      const r = rand(`tk${i}`);
      out.push({ x, z, kind: r < 0.62 ? "tree" : r < 0.88 ? "bush" : "rock", variant: Math.floor(rand(`tv${i}`) * 4) });
    }
    return out;
  }, [world]);
  const jp = world.theme === "mountain-shrine";
  return (
    <group>
      {items.map((it, i) =>
        it.kind === "tree" ? (
          <Tree
            key={i}
            p={[it.x, 0, it.z]}
            kind={jp ? (["pine", "sakura", "pine", "maple"] as const)[it.variant] : (["round", "pine", "round", "round"] as const)[it.variant]}
            scale={0.8 + it.variant * 0.12}
          />
        ) : it.kind === "bush" ? (
          <Bush key={i} p={[it.x, 0.35, it.z]} r={0.5 + it.variant * 0.1} />
        ) : (
          <Rock key={i} p={[it.x, 0.15, it.z]} r={0.5 + it.variant * 0.15} />
        ),
      )}
    </group>
  );
}

function Location({
  l,
  hub,
  selected,
  hovered,
  status,
  onSelect,
  onHover,
}: {
  l: WorldLocation;
  hub: boolean;
  selected: boolean;
  hovered: boolean;
  status?: LocationStatus;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}) {
  const lift = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (!lift.current) return;
    const target = hovered || selected ? 0.25 : 0;
    lift.current.position.y += (target - lift.current.position.y) * Math.min(1, dt * 10);
  });
  const done = status && status.total > 0 && status.mastered === status.total;
  const some = status && status.mastered + status.cleared > 0;
  return (
    <group position={[l.x, 0, l.z]}>
      <group
        ref={lift}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(l.id);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(l.id);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          onHover(null);
          document.body.style.cursor = "";
        }}
      >
        <LotFloor l={l} />
        {!hub && <CompoundWall w={l.w} d={l.d} gate={l.gate} c={l.kind === "shrine" || l.kind === "dojo" || l.kind === "garden" ? "#a59a88" : "#b9a283"} />}
        <LocationModel l={l} />
        {/* progress banner on the corner post */}
        {some && (
          <group position={[l.w / 2 - 0.2, 0, -l.d / 2 + 0.2]}>
            <mesh position={[0, 2.2, 0]} material={mat("#5c4a3b")}>
              <boxGeometry args={[0.1, 3, 0.1]} />
            </mesh>
            <mesh position={[0.45, 3.2, 0]} castShadow material={mat(done ? "#d9a441" : "#b07a4a")}>
              <boxGeometry args={[0.9, 0.6, 0.05]} />
            </mesh>
          </group>
        )}
      </group>
      {(hovered || selected) && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.07, 0]} material={mat("#f2c46b", { transparent: 0.55 })}>
          <ringGeometry args={[Math.max(l.w, l.d) / 2 + 0.6, Math.max(l.w, l.d) / 2 + 1.1, 40]} />
        </mesh>
      )}
    </group>
  );
}

/** Keeps the pan target inside the world, and animates focus/zoom commands. */
function CameraRig({ world, command }: { world: WorldLayout; command: { cmd: MapCommand; n: number } | null }) {
  const { camera, controls, size } = useThree() as unknown as { camera: THREE.PerspectiveCamera; controls: MapControlsImpl | null; size: { width: number; height: number } };
  const goal = useRef<{ target: THREE.Vector3; dist: number } | null>(null);
  // View before zooming into a location (kept while hopping between locations).
  const beforeFocus = useRef<{ target: THREE.Vector3; dist: number } | null>(null);
  const framed = useRef(false);

  // Portrait screens see less of the town horizontally: start further out.
  useEffect(() => {
    if (framed.current || !controls) return;
    framed.current = true;
    const aspect = size.width / size.height;
    if (aspect < 1) {
      const k = Math.min(1.6, 1.1 / aspect);
      const offset = camera.position.clone().sub(controls.target).multiplyScalar(k);
      if (offset.length() > MAX_DIST) offset.setLength(MAX_DIST);
      camera.position.copy(controls.target.clone().add(offset));
      controls.update();
    }
  }, [camera, controls, size]);

  useEffect(() => {
    if (!command || !controls) return;
    const c = command.cmd;
    const offset = camera.position.clone().sub(controls.target);
    const dist = offset.length();
    if (c.kind === "zoomIn") goal.current = { target: controls.target.clone(), dist: Math.max(MIN_DIST, dist * 0.75) };
    if (c.kind === "zoomOut") goal.current = { target: controls.target.clone(), dist: Math.min(MAX_DIST, dist / 0.75) };
    if (c.kind === "home") {
      const hub = world.locations.find((l) => l.id === world.hub)!;
      goal.current = { target: new THREE.Vector3(hub.x, 0, hub.z), dist: CAMERA_OFFSET.length() };
      beforeFocus.current = null;
    }
    if (c.kind === "focus") {
      // Remember where we were, unless already zoomed in on another location
      // (then keep the original view so deselecting returns all the way out).
      beforeFocus.current ??= { target: (goal.current?.target ?? controls.target).clone(), dist: goal.current?.dist ?? dist };
      goal.current = { target: new THREE.Vector3(c.x, 0, c.z + 2), dist: Math.min(dist, 46) };
    }
    if (c.kind === "restore" && beforeFocus.current) {
      goal.current = beforeFocus.current;
      beforeFocus.current = null;
    }
  }, [command, camera, controls, world]);

  useFrame((_, dt) => {
    if (!controls) return;
    if (goal.current) {
      const k = Math.min(1, dt * 4.5);
      const dir = camera.position.clone().sub(controls.target).normalize();
      const curDist = camera.position.distanceTo(controls.target);
      const nextTarget = controls.target.clone().lerp(goal.current.target, k);
      const nextDist = curDist + (goal.current.dist - curDist) * k;
      controls.target.copy(nextTarget);
      camera.position.copy(nextTarget.clone().add(dir.multiplyScalar(nextDist)));
      controls.update();
      if (nextTarget.distanceTo(goal.current.target) < 0.05 && Math.abs(nextDist - goal.current.dist) < 0.05) goal.current = null;
    }
    // clamp pan to the world bounds
    const lim = world.half - 4;
    const t = controls.target;
    const cx = THREE.MathUtils.clamp(t.x, -lim, lim);
    const cz = THREE.MathUtils.clamp(t.z, -lim, lim);
    if (cx !== t.x || cz !== t.z) {
      const dx = cx - t.x;
      const dz = cz - t.z;
      t.set(cx, 0, cz);
      camera.position.x += dx;
      camera.position.z += dz;
    }
  });
  return null;
}

/** Projects each location's label anchor to screen space and moves the DOM labels (no React re-render). */
function LabelProjector({ world, labels }: { world: WorldLayout; labels: React.RefObject<Record<string, HTMLElement | null>> }) {
  const { camera, size } = useThree();
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const els = labels.current;
    if (!els) return;
    for (const l of world.locations) {
      const el = els[l.id];
      if (!el) continue;
      v.set(l.x, 4.2, l.z - l.d / 2 + 0.5).project(camera);
      const visible = v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.15;
      el.style.opacity = visible ? "1" : "0";
      el.style.transform = `translate(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px) translate(-50%, -100%)`;
    }
  });
  return null;
}

export interface WorldSceneProps {
  world: WorldLayout;
  status: Record<string, LocationStatus>;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  command: { cmd: MapCommand; n: number } | null;
  labels: React.RefObject<Record<string, HTMLElement | null>>;
}

export default function WorldScene({ world, status, selectedId, onSelect, command, labels }: WorldSceneProps) {
  const [hovered, setHovered] = useState<string | null>(null);
  const hub = world.locations.find((l) => l.id === world.hub)!;
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      camera={{ position: [hub.x + CAMERA_OFFSET.x, CAMERA_OFFSET.y, hub.z + CAMERA_OFFSET.z], fov: 36, near: 1, far: 400 }}
      onPointerMissed={(e) => {
        if (e.button === 0) onSelect(null);
      }}
      onContextMenu={(e) => e.preventDefault()}
      gl={{ antialias: true, preserveDrawingBuffer: false }}
    >
      <color attach="background" args={["#e9dfcb"]} />
      <fog attach="fog" args={["#e9dfcb", 90, 190]} />
      <hemisphereLight args={["#fff4dc", "#8a9a6e", 0.95]} />
      <directionalLight
        position={[-30, 60, 25]}
        intensity={1.55}
        color="#ffe6bf"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-60}
        shadow-camera-right={60}
        shadow-camera-top={60}
        shadow-camera-bottom={-60}
        shadow-camera-near={1}
        shadow-camera-far={160}
        shadow-bias={-0.0004}
      />
      <MapControls
        makeDefault
        target={[hub.x, 0, hub.z]}
        enableRotate={false}
        enableDamping
        dampingFactor={0.12}
        screenSpacePanning={false}
        minDistance={MIN_DIST}
        maxDistance={MAX_DIST}
        zoomSpeed={0.8}
        panSpeed={1.1}
        mouseButtons={{ LEFT: -1 as unknown as THREE.MOUSE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }}
        touches={{ ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN }}
      />
      <CameraRig world={world} command={command} />
      <Ground world={world} />
      <Roads world={world} />
      <Scenery world={world} />
      {world.locations.map((l) => (
        <Location
          key={l.id}
          l={l}
          hub={l.id === world.hub}
          selected={selectedId === l.id}
          hovered={hovered === l.id}
          status={status[l.id]}
          onSelect={onSelect}
          onHover={setHovered}
        />
      ))}
      <LabelProjector world={world} labels={labels} />
    </Canvas>
  );
}
