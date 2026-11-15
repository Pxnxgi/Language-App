"use client";

import type { WorldLocation } from "@/lib/map/world";
import { Bench, Box, Bush, Fence, House, Lamp, Lantern, Roof, Rock, Stall, Table, Tree, Umbrella, mat } from "./parts";

const GROUND: Record<string, string> = {
  stone: "#d9ccb4",
  grass: "#a9c08e",
  sand: "#ead8b0",
  dirt: "#cfb68f",
  wood: "#c9a77e",
  gravel: "#d3c6b0",
};

/** Lot floor with a slightly darker border, like a paved courtyard. */
export function LotFloor({ l }: { l: WorldLocation }) {
  return (
    <group>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={mat("#b8a68a")}>
        <planeGeometry args={[l.w + 1, l.d + 1]} />
      </mesh>
      <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={mat(GROUND[l.ground] ?? "#d9ccb4")}>
        <planeGeometry args={[l.w, l.d]} />
      </mesh>
    </group>
  );
}

/** The buildings and props inside each location (local coordinates, lot centred at 0,0). */
export function LocationModel({ l }: { l: WorldLocation }) {
  const hw = l.w / 2 - 1.2;
  const hd = l.d / 2 - 1.2;
  const a = l.accent;
  switch (l.kind) {
    case "plaza":
      return (
        <group>
          {/* fountain */}
          <mesh position={[0, 0.35, 0]} castShadow receiveShadow material={mat("#cbbca2")}>
            <cylinderGeometry args={[2.2, 2.4, 0.7, 16]} />
          </mesh>
          <mesh position={[0, 0.72, 0]} material={mat("#8fbcbc", { rough: 0.3 })}>
            <cylinderGeometry args={[1.85, 1.85, 0.05, 16]} />
          </mesh>
          <mesh position={[0, 1.3, 0]} castShadow material={mat("#cbbca2")}>
            <cylinderGeometry args={[0.25, 0.4, 1.4, 8]} />
          </mesh>
          <mesh position={[0, 2.05, 0]} castShadow material={mat("#cbbca2")}>
            <cylinderGeometry args={[0.7, 0.4, 0.3, 10]} />
          </mesh>
          <Bench p={[-4, 0, 3.5]} />
          <Bench p={[4, 0, 3.5]} />
          <Bench p={[-4, 0, -3.5]} rot={Math.PI} />
          <Bench p={[4, 0, -3.5]} rot={Math.PI} />
          <Tree p={[-hw, 0, -hd]} />
          <Tree p={[hw, 0, -hd]} />
          <Tree p={[-hw, 0, hd]} />
          <Tree p={[hw, 0, hd]} />
          <Lamp p={[-2.6, 0, 2.6]} />
          <Lamp p={[2.6, 0, -2.6]} />
          {/* news kiosk */}
          <group position={[hw - 1, 0, 0]}>
            <Box p={[0, 0.9, 0]} s={[1.6, 1.8, 1.6]} c="#5f7a5b" />
            <Roof p={[0, 1.8, 0]} w={1.6} d={1.6} h={0.6} c={a} />
          </group>
        </group>
      );
    case "square":
      return (
        <group>
          <Tree p={[0, 0, -0.5]} kind="sakura" scale={1.6} />
          <mesh position={[0, 0.2, -0.5]} receiveShadow material={mat("#b9ad97")}>
            <cylinderGeometry args={[2.3, 2.5, 0.4, 12]} />
          </mesh>
          <Bench p={[-3.5, 0, 2.5]} />
          <Bench p={[3.5, 0, 2.5]} />
          {[-hw, hw].map((x) => (
            <group key={x} position={[x, 0, -hd + 0.5]}>
              <Box p={[0, 0.6, 0]} s={[0.6, 1.2, 0.6]} c="#a59a88" />
              <Box p={[0, 1.35, 0]} s={[0.9, 0.3, 0.9]} c="#8f8574" />
            </group>
          ))}
          <Tree p={[-hw, 0, hd]} kind="sakura" scale={0.9} />
          <Tree p={[hw, 0, hd]} kind="sakura" scale={0.9} />
        </group>
      );
    case "market":
      return (
        <group>
          <Stall p={[-3.6, 0, -2.8]} c="#c7714f" />
          <Stall p={[0.2, 0, -2.8]} c="#d9a441" goods={["#e2674a", "#f2b84b", "#7fa36a"]} />
          <Stall p={[-3.6, 0, 2.4]} c="#6f8f6a" rot={Math.PI} goods={["#b9553f", "#e9b6c4", "#7a6aa8"]} />
          <Stall p={[0.2, 0, 2.4]} c="#5b6f8c" rot={Math.PI} goods={["#f2b84b", "#e2674a", "#d9a441"]} />
          {[[3.4, -0.4], [4.2, 0.6], [3.6, 1.4]].map(([x, z], i) => (
            <Box key={i} p={[x, 0.35, z]} s={[0.7, 0.7, 0.7]} c="#b48a5e" rot={i * 0.4} />
          ))}
          <Tree p={[hw, 0, -hd]} scale={0.8} />
        </group>
      );
    case "shopstreet":
      return (
        <group>
          {[-6, -2, 2, 6].map((x, i) => (
            <group key={x} position={[x, 0, -1.8]}>
              <Box p={[0, 1.3, 0]} s={[3.4, 2.6, 3]} c={["#efe0c6", "#e6d3b3", "#f1e4cc", "#e3cfae"][i]} />
              <Roof p={[0, 2.6, 0]} w={3.4} d={3} h={1} c="#5b4636" />
              <Box p={[0, 2.25, 1.55]} s={[2.6, 0.5, 0.08]} c={["#c0392b", "#d9a441", "#5b6f8c", "#6f8f6a"][i]} />
              <Box p={[0, 0.8, 1.52]} s={[1.6, 1.4, 0.06]} c="#9fc3c4" />
            </group>
          ))}
          {[-6, -2, 2, 6].map((x) => (
            <Lantern key={x} p={[x, 2.1, 1.2]} c="#e2674a" />
          ))}
          <Bench p={[-3, 0, 2.6]} />
          <Bench p={[3, 0, 2.6]} />
        </group>
      );
    case "restaurant":
      return (
        <group>
          <group position={[0, 0, -hd + 1.6]}>
            <Box p={[0, 1.4, 0]} s={[7, 2.8, 3.4]} c="#f1e4cc" />
            <Roof p={[0, 2.8, 0]} w={7} d={3.4} h={1.2} c={a} alongX />
            <Box p={[0, 1.9, 1.95]} s={[6.6, 0.12, 0.9]} c="#e9d9be" />
            {[-2.4, -0.8, 0.8, 2.4].map((x, i) => (
              <Box key={x} p={[x, 2.0, 2.2]} s={[1.5, 0.08, 0.6]} c={i % 2 ? "#f6efe2" : a} />
            ))}
          </group>
          <Table p={[-3, 0, 1.5]} />
          <Table p={[0, 0, 2.2]} />
          <Table p={[3, 0, 1.5]} />
          <Umbrella p={[-3, 0, 1.5]} c="#f2c38b" />
          <Umbrella p={[3, 0, 1.5]} c="#e8a07e" />
          <Lamp p={[hw, 0, hd]} />
        </group>
      );
    case "foodstall":
      return (
        <group>
          {[-3.2, 0.4, 4].map((x, i) => (
            <group key={x} position={[x, 0, -1]}>
              <Box p={[0, 0.55, 0]} s={[2.6, 1.1, 1.5]} c="#8c5a3c" />
              <Box p={[0, 2.4, 0]} s={[3, 0.25, 2]} c={i === 1 ? "#c0392b" : "#e8d6b6"} />
              {[-1.2, 1.2].map((px) => (
                <Box key={px} p={[px, 1.4, -0.6]} s={[0.12, 2.2, 0.12]} c="#5c4a3b" />
              ))}
              <Lantern p={[-0.9, 2.0, 0.8]} />
              <Lantern p={[0.9, 2.0, 0.8]} c="#f2b84b" />
            </group>
          ))}
          <Table p={[-2, 0, 2.6]} />
          <Table p={[2, 0, 2.6]} />
        </group>
      );
    case "houses":
    case "jphouses": {
      const jp = l.kind === "jphouses";
      const roof = jp ? "#4a4a52" : a;
      const wall = jp ? "#efe6d6" : "#f3e3c8";
      return (
        <group>
          <House p={[-hw + 2.2, 0, -hd + 1.8]} wall={wall} roof={roof} />
          <House p={[hw - 2.2, 0, -hd + 1.8]} wall={jp ? wall : "#efd9c2"} roof={jp ? roof : "#b06b4b"} w={3.6} />
          <House p={[-hw + 2.2, 0, hd - 1.6]} wall={wall} roof={jp ? roof : "#d9a441"} w={3.4} rot={Math.PI} />
          {jp ? <Tree p={[hw - 1.5, 0, hd - 1.2]} kind="maple" scale={0.8} /> : <Tree p={[hw - 1.5, 0, hd - 1.2]} scale={0.8} />}
          <Bush p={[0.8, 0.4, 0]} />
          <Bush p={[-0.6, 0.35, 0.8]} c="#93b07d" r={0.5} />
          <Fence from={[hw - 3.5, hd - 0.2]} to={[hw - 0.2, hd - 0.2]} />
        </group>
      );
    }
    case "station":
      return (
        <group>
          <Box p={[0, 0.25, 1.4]} s={[l.w - 1.5, 0.5, 2.4]} c="#cbbca2" />
          {[-0.5, 0.5].map((dz) => (
            <Box key={dz} p={[0, 0.08, 3.4 + dz]} s={[l.w, 0.12, 0.15]} c="#8a8173" cast={false} />
          ))}
          {Array.from({ length: 9 }, (_, i) => (
            <Box key={i} p={[-l.w / 2 + 1 + i * ((l.w - 2) / 8), 0.04, 3.4]} s={[0.35, 0.06, 1.6]} c="#7a5a3e" cast={false} />
          ))}
          <group position={[0, 0, -1.6]}>
            <Box p={[0, 1.3, 0]} s={[8, 2.6, 3]} c="#efe2c8" />
            <Roof p={[0, 2.6, 0]} w={8} d={3} h={1} c={a} alongX />
            <mesh position={[0, 3.3, 1.55]} material={mat("#fffaf1")}>
              <circleGeometry args={[0.5, 16]} />
            </mesh>
          </group>
          {/* little train */}
          <group position={[-3, 0, 3.4]}>
            <Box p={[0, 0.9, 0]} s={[4.5, 1.4, 1.5]} c="#c7714f" />
            <Box p={[0, 1.7, 0]} s={[4.3, 0.2, 1.3]} c="#f1e4cc" />
            {[-1.2, 0, 1.2].map((x) => (
              <Box key={x} p={[x, 1.1, 0.77]} s={[0.7, 0.5, 0.04]} c="#9fc3c4" cast={false} />
            ))}
          </group>
          <Lamp p={[hw, 0, 0.6]} />
          <Lamp p={[-hw, 0, 0.6]} />
        </group>
      );
    case "beach":
      return (
        <group>
          <Umbrella p={[-0.8, 0, -6]} c="#e8a07e" />
          <Umbrella p={[1, 0, 0]} c="#7fb3b5" />
          <Umbrella p={[-1, 0, 6]} c="#f2c38b" />
          {[-4.5, 1.6, 7.4].map((z, i) => (
            <Box key={z} p={[0.8 - i * 0.4, 0.06, z]} s={[1, 0.08, 1.8]} c={["#f6efe2", "#e9b6c4", "#cfe0dc"][i]} cast={false} />
          ))}
          <Tree p={[2.2, 0, -8.5]} kind="palm" />
          <Tree p={[2.4, 0, 8.4]} kind="palm" scale={0.9} />
          <Rock p={[-2.6, 0.2, 2.5]} />
          <mesh position={[1.8, 0.3, 3.4]} castShadow material={mat("#f3c76b")}>
            <sphereGeometry args={[0.3, 10, 8]} />
          </mesh>
        </group>
      );
    case "farm":
      return (
        <group>
          <group position={[-hw + 3, 0, -1]}>
            <Box p={[0, 1.6, 0]} s={[4.5, 3.2, 5]} c={a} />
            <Roof p={[0, 3.2, 0]} w={4.5} d={5} h={1.6} c="#7a3f33" />
            <Box p={[0, 1.1, 2.52]} s={[1.8, 2.2, 0.06]} c="#f1e4cc" />
          </group>
          {/* crop rows */}
          {[0, 1, 2, 3].map((i) => (
            <Box key={i} p={[2.6, 0.2, -3 + i * 1.6]} s={[6, 0.4, 0.7]} c={i % 2 ? "#8aa86d" : "#9fb876"} />
          ))}
          {/* hay */}
          <mesh position={[-1, 0.5, 3.2]} rotation={[0, 0, Math.PI / 2]} castShadow material={mat("#e3c06e")}>
            <cylinderGeometry args={[0.6, 0.6, 1.2, 10]} />
          </mesh>
          {/* animals */}
          {[[1.2, 3.4, "#f6efe2"], [3.4, 3.8, "#5c4a3b"], [5.2, 3.2, "#f6efe2"]].map(([x, z, c], i) => (
            <group key={i} position={[x as number, 0, z as number]}>
              <Box p={[0, 0.55, 0]} s={[1.1, 0.6, 0.6]} c={c as string} />
              <Box p={[0.65, 0.8, 0]} s={[0.4, 0.4, 0.4]} c={c as string} />
            </group>
          ))}
          <Fence from={[-0.5, 2.3]} to={[hw, 2.3]} />
        </group>
      );
    case "office":
      return (
        <group>
          <group position={[0, 0, -1]}>
            <Box p={[0, 2.6, 0]} s={[6, 5.2, 4.5]} c="#dfd5c3" />
            {[0, 1, 2].map((r) =>
              [-2, -0.7, 0.7, 2].map((x) => (
                <Box key={`${r}${x}`} p={[x, 1.3 + r * 1.5, 2.27]} s={[0.8, 0.8, 0.05]} c="#9fc3c4" cast={false} />
              )),
            )}
            <Box p={[0, 5.3, 0]} s={[6.3, 0.25, 4.8]} c={a} />
          </group>
          <Tree p={[-hw, 0, hd]} scale={0.8} />
          <Bench p={[2.6, 0, hd - 0.3]} rot={Math.PI} />
        </group>
      );
    case "clinic":
      return (
        <group>
          <group position={[0, 0, -0.8]}>
            <Box p={[0, 1.6, 0]} s={[6.5, 3.2, 4]} c="#f7f4ee" />
            <Box p={[0, 3.3, 0]} s={[6.8, 0.25, 4.3]} c={a} />
            <Box p={[0, 2.5, 2.03]} s={[1.2, 0.35, 0.05]} c="#b9553f" cast={false} />
            <Box p={[0, 2.5, 2.03]} s={[0.35, 1.2, 0.05]} c="#b9553f" cast={false} />
          </group>
          <Bush p={[-hw + 0.5, 0.45, hd - 0.4]} />
          <Bush p={[hw - 0.5, 0.45, hd - 0.4]} />
        </group>
      );
    case "park":
      return (
        <group>
          <mesh position={[2, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mat("#86b4b0", { rough: 0.3 })}>
            <circleGeometry args={[2.6, 18]} />
          </mesh>
          {[[-6, -2.5], [-4, 2.5], [-7, 2], [5.5, -2.8], [6.5, 2.6], [-2, -3.2]].map(([x, z], i) => (
            <Tree key={i} p={[x, 0, z]} kind={i % 2 ? "pine" : "round"} scale={0.9 + (i % 3) * 0.1} />
          ))}
          <Bench p={[2, 0, 3.2]} />
          {/* recycling bins */}
          {["#6f8f6a", "#5b6f8c", "#d9a441"].map((c, i) => (
            <Box key={c} p={[-1.2 + i * 0.8, 0.45, -3.4]} s={[0.6, 0.9, 0.6]} c={c} />
          ))}
        </group>
      );
    case "garden":
      return (
        <group>
          <mesh position={[0, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mat("#86b4b0", { rough: 0.3 })}>
            <circleGeometry args={[3, 18]} />
          </mesh>
          {/* arched bridge */}
          <group position={[0, 0, 0]}>
            <Box p={[0, 0.5, 0]} s={[1.2, 0.15, 4]} c="#c0392b" />
            {[-0.55, 0.55].map((x) => (
              <Box key={x} p={[x, 0.85, 0]} s={[0.1, 0.6, 4]} c="#c0392b" />
            ))}
          </group>
          {[[-5.5, -2.5], [5.5, -2.5], [-5, 2.6], [5.6, 2.4]].map(([x, z], i) => (
            <Tree key={i} p={[x, 0, z]} kind={i % 2 ? "maple" : "pine"} scale={0.9} />
          ))}
          <Rock p={[-3.4, 0.2, 0.4]} r={0.7} />
          <Rock p={[3.6, 0.2, -0.6]} r={0.5} />
          <Lantern p={[-2.6, 0.9, 2.6]} c="#f2b84b" />
          <Box p={[-2.6, 0.35, 2.6]} s={[0.4, 0.7, 0.4]} c="#a59a88" />
        </group>
      );
    case "lookout":
      return (
        <group>
          <mesh position={[0, 0, -0.6]} castShadow receiveShadow material={mat("#9fb87f")}>
            <cylinderGeometry args={[3.2, 5, 2.2, 12]} />
          </mesh>
          <group position={[0, 2.2, -0.6]}>
            {[[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]].map(([x, z], i) => (
              <Box key={i} p={[x, 1, z]} s={[0.2, 2, 0.2]} c="#7a5a3e" />
            ))}
            <mesh position={[0, 2.5, 0]} castShadow material={mat(a)}>
              <coneGeometry args={[2.2, 1.2, 4]} />
            </mesh>
          </group>
          <Tree p={[-hw + 0.5, 0, hd - 0.5]} kind="pine" />
          <Tree p={[hw - 0.5, 0, hd - 0.5]} kind="pine" scale={0.8} />
          <Tree p={[hw - 0.5, 0, -hd + 0.5]} kind="pine" scale={1.1} />
        </group>
      );
    case "shrine":
      return (
        <group>
          {/* torii gate at the entrance */}
          <group position={[0, 0, hd + 0.6]}>
            {[-1.6, 1.6].map((x) => (
              <mesh key={x} position={[x, 1.6, 0]} castShadow material={mat("#c0392b")}>
                <cylinderGeometry args={[0.18, 0.2, 3.2, 8]} />
              </mesh>
            ))}
            <Box p={[0, 3.3, 0]} s={[4.6, 0.3, 0.45]} c="#2d2a2a" />
            <Box p={[0, 2.8, 0]} s={[3.8, 0.22, 0.3]} c="#c0392b" />
          </group>
          {/* shrine hall */}
          <group position={[0, 0, -hd + 2.2]}>
            <Box p={[0, 0.3, 0]} s={[7, 0.6, 5]} c="#b9ad97" />
            <Box p={[0, 1.7, 0]} s={[5.5, 2.2, 3.6]} c="#9a4a32" />
            <Roof p={[0, 2.8, 0]} w={5.5} d={3.6} h={1.6} c="#3f3a3a" alongX overhang={0.9} />
          </group>
          {[-3.2, 3.2].map((x) => (
            <group key={x} position={[x, 0, 0.5]}>
              <Box p={[0, 0.5, 0]} s={[0.5, 1, 0.5]} c="#a59a88" />
              <Box p={[0, 1.2, 0]} s={[0.9, 0.4, 0.9]} c="#a59a88" />
              <Lantern p={[0, 1.2, 0]} c="#f2b84b" />
            </group>
          ))}
          <Tree p={[-hw, 0, 0]} kind="pine" />
          <Tree p={[hw, 0, 0]} kind="pine" />
        </group>
      );
    case "dojo":
      return (
        <group>
          <group position={[0, 0, -0.8]}>
            <Box p={[0, 0.25, 0]} s={[8, 0.5, 5.6]} c="#a9825c" />
            <Box p={[0, 1.6, 0]} s={[7, 2.2, 4.6]} c="#efe6d6" />
            {[-2.6, -0.9, 0.9, 2.6].map((x) => (
              <Box key={x} p={[x, 1.6, 2.33]} s={[0.12, 2.2, 0.05]} c="#5c4a3b" cast={false} />
            ))}
            <Roof p={[0, 2.7, 0]} w={7} d={4.6} h={1.5} c="#3f3a3a" alongX overhang={0.8} />
          </group>
          {/* calligraphy board */}
          <Box p={[hw - 0.5, 1, hd - 0.4]} s={[1.6, 1.2, 0.12]} c="#f7f0e3" />
          <Box p={[hw - 0.5, 1, hd - 0.33]} s={[0.15, 0.8, 0.02]} c="#2d2a2a" cast={false} />
          <Tree p={[-hw + 0.3, 0, hd - 0.3]} kind="pine" scale={0.8} />
        </group>
      );
    case "theater":
      return (
        <group>
          <group position={[0, 0, -0.6]}>
            <Box p={[0, 2, 0]} s={[7, 4, 6]} c="#efe0c6" />
            <mesh position={[0, 4.4, 0]} castShadow material={mat(a)}>
              <sphereGeometry args={[2.2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            </mesh>
            <Box p={[0, 2.9, 3.05]} s={[5, 0.7, 0.1]} c={a} />
            {[-1.8, -0.6, 0.6, 1.8].map((x) => (
              <mesh key={x} position={[x, 2.9, 3.13]} material={mat("#fff1c9", { emissive: "#ffd88a" })}>
                <sphereGeometry args={[0.12, 6, 6]} />
              </mesh>
            ))}
            {[-2.5, 2.5].map((x) => (
              <mesh key={x} position={[x, 1.4, 3.2]} castShadow material={mat("#f1e4cc")}>
                <cylinderGeometry args={[0.25, 0.25, 2.8, 8]} />
              </mesh>
            ))}
          </group>
          <Lamp p={[-hw, 0, hd]} />
          <Lamp p={[hw, 0, hd]} />
        </group>
      );
    case "training":
      return (
        <group>
          <group position={[-1.2, 0, -1]}>
            <Box p={[0, 1.2, 0]} s={[4.6, 2.4, 3.4]} c="#e8d6b6" />
            <Roof p={[0, 2.4, 0]} w={4.6} d={3.4} h={1.1} c="#a8483a" />
          </group>
          {/* practice dummies + targets */}
          {[2.4, 3.6].map((x) => (
            <group key={x} position={[x, 0, -1.6]}>
              <Box p={[0, 0.8, 0]} s={[0.15, 1.6, 0.15]} c="#7a5a3e" />
              <mesh position={[0, 1.7, 0]} castShadow material={mat("#e3c06e")}>
                <sphereGeometry args={[0.32, 8, 6]} />
              </mesh>
            </group>
          ))}
          <mesh position={[3, 1, 1.6]} rotation={[Math.PI / 2, 0, 0]} castShadow material={mat("#f6efe2")}>
            <cylinderGeometry args={[0.8, 0.8, 0.15, 16]} />
          </mesh>
          <mesh position={[3, 1, 1.69]} rotation={[Math.PI / 2, 0, 0]} material={mat("#b9553f")}>
            <cylinderGeometry args={[0.45, 0.45, 0.02, 16]} />
          </mesh>
          <Bench p={[-1.5, 0, 2.2]} />
        </group>
      );
    default:
      return null;
  }
}
