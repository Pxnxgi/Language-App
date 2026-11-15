/**
 * Open-world layouts. Each language has a themed town made of locations
 * (walled compounds you can walk into, like districts on a game map). Topics
 * live in the location where you'd naturally use them: ordering food at the
 * restaurant, buying fruit at the market, asking directions at the station.
 *
 * Coordinates are world units on the XZ ground plane; the town spans
 * [-HALF, HALF] on both axes. +Z points toward the viewer (south).
 */

export type LocationKind =
  | "plaza"
  | "market"
  | "restaurant"
  | "houses"
  | "station"
  | "beach"
  | "farm"
  | "office"
  | "clinic"
  | "park"
  | "theater"
  | "shrine"
  | "dojo"
  | "shopstreet"
  | "foodstall"
  | "jphouses"
  | "garden"
  | "lookout"
  | "square"
  | "training";

export type GroundKind = "stone" | "grass" | "sand" | "dirt" | "wood" | "gravel";

export interface WorldLocation {
  id: string;
  name: string;
  /** name in the target language, shown on the signpost */
  local: string;
  kind: LocationKind;
  ground: GroundKind;
  x: number;
  z: number;
  w: number;
  d: number;
  /** accent colour (roofs, awnings, signs) */
  accent: string;
  blurb: string;
  /** topic slugs studied here */
  topics: string[];
  /** which side has the entrance gap in the compound wall */
  gate: "n" | "s" | "e" | "w";
}

export interface WorldLayout {
  theme: string;
  title: string;
  half: number;
  grass: string;
  water?: { side: "w" | "e" | "n" | "s"; width: number };
  river?: boolean;
  mountains?: boolean;
  /** location id at the centre of the road network */
  hub: string;
  locations: WorldLocation[];
}

const SPANISH: WorldLayout = {
  theme: "coastal-plaza",
  title: "Costa Serena",
  half: 46,
  grass: "#9fb784",
  water: { side: "w", width: 12 },
  hub: "plaza",
  locations: [
    {
      id: "plaza", name: "Town Plaza", local: "Plaza Mayor", kind: "plaza", ground: "stone",
      x: 0, z: 0, w: 16, d: 14, accent: "#c7714f", gate: "s",
      blurb: "The heart of town. Meet people, share opinions and catch up on the news.",
      topics: ["greetings", "opinions", "media"],
    },
    {
      id: "market", name: "Market", local: "Mercado", kind: "market", ground: "dirt",
      x: 16, z: -12, w: 13, d: 12, accent: "#d9a441", gate: "w",
      blurb: "Colourful stalls of fruit and goods. Count your coins and haggle.",
      topics: ["fruits", "colors", "numbers", "shopping"],
    },
    {
      id: "restaurant", name: "Seaside Restaurant", local: "Restaurante", kind: "restaurant", ground: "wood",
      x: -14, z: -15, w: 12, d: 10, accent: "#b9553f", gate: "e",
      blurb: "Order, ask for the bill and chat with the waiter.",
      topics: ["restaurant"],
    },
    {
      id: "houses", name: "Home Street", local: "Barrio", kind: "houses", ground: "grass",
      x: -17, z: 14, w: 14, d: 12, accent: "#d98a5f", gate: "e",
      blurb: "Family life and everyday routines.",
      topics: ["family", "routine"],
    },
    {
      id: "station", name: "Train Station", local: "Estación", kind: "station", ground: "gravel",
      x: 22, z: 15, w: 16, d: 9, accent: "#5b6f8c", gate: "n",
      blurb: "Tickets, platforms and timetables for your travels.",
      topics: ["travel"],
    },
    {
      id: "beach", name: "Beach", local: "Playa", kind: "beach", ground: "sand",
      x: -30, z: 0, w: 8, d: 22, accent: "#5fa3a8", gate: "e",
      blurb: "Talk about the weather under the sun.",
      topics: ["weather"],
    },
    {
      id: "farm", name: "Farm", local: "Granja", kind: "farm", ground: "dirt",
      x: 25, z: -32, w: 16, d: 11, accent: "#a8483a", gate: "s",
      blurb: "Meet the animals.",
      topics: ["animals"],
    },
    {
      id: "office", name: "Office", local: "Oficina", kind: "office", ground: "stone",
      x: 6, z: 30, w: 12, d: 10, accent: "#6e7f9a", gate: "n",
      blurb: "Interviews, careers and working life.",
      topics: ["work"],
    },
    {
      id: "clinic", name: "Clinic", local: "Clínica", kind: "clinic", ground: "stone",
      x: -6, z: 32, w: 11, d: 9, accent: "#7aa59a", gate: "n",
      blurb: "Describe symptoms and get advice.",
      topics: ["health"],
    },
    {
      id: "park", name: "Pine Park", local: "Parque", kind: "park", ground: "grass",
      x: -6, z: -34, w: 18, d: 11, accent: "#6f8f6a", gate: "s",
      blurb: "Nature, recycling and protecting the environment.",
      topics: ["environment"],
    },
    {
      id: "training", name: "Training Grounds", local: "Training Grounds", kind: "training", ground: "dirt",
      x: 2, z: -19, w: 10, d: 8, accent: "#d9a441", gate: "s",
      blurb: "Review due cards, flashcards, quick quizzes and weak words.",
      topics: [],
    },
    {
      id: "theater", name: "Theatre", local: "Teatro", kind: "theater", ground: "stone",
      x: 34, z: -2, w: 11, d: 12, accent: "#8a4f7d", gate: "w",
      blurb: "Films, festivals and weekend plans.",
      topics: ["weekend", "culture"],
    },
  ],
};

const JAPANESE: WorldLayout = {
  theme: "mountain-shrine",
  title: "Yamazato Village",
  half: 46,
  grass: "#a3b58a",
  river: true,
  mountains: true,
  hub: "square",
  locations: [
    {
      id: "square", name: "Village Square", local: "広場", kind: "square", ground: "gravel",
      x: 0, z: 2, w: 14, d: 12, accent: "#d98fa0", gate: "s",
      blurb: "Greet your neighbours under the cherry tree.",
      topics: ["greetings"],
    },
    {
      id: "training", name: "Training Grounds", local: "Training Grounds", kind: "training", ground: "dirt",
      x: -8, z: -12, w: 10, d: 8, accent: "#d9a441", gate: "s",
      blurb: "Review due cards, flashcards, quick quizzes and weak words.",
      topics: [],
    },
    {
      id: "shrine", name: "Hilltop Shrine", local: "神社", kind: "shrine", ground: "gravel",
      x: 0, z: -30, w: 16, d: 13, accent: "#c0392b", gate: "s",
      blurb: "Festivals, traditions and culture.",
      topics: ["culture"],
    },
    {
      id: "dojo", name: "Script Dojo", local: "道場", kind: "dojo", ground: "wood",
      x: -24, z: -20, w: 13, d: 11, accent: "#7a4b2a", gate: "e",
      blurb: "Train your hiragana with character drills.",
      topics: ["script-dojo"],
    },
    {
      id: "shopstreet", name: "Shopping Street", local: "商店街", kind: "shopstreet", ground: "stone",
      x: 20, z: -8, w: 17, d: 10, accent: "#d9a441", gate: "w",
      blurb: "Prices, counting and finding the right shop.",
      topics: ["shopping", "numbers"],
    },
    {
      id: "foodstall", name: "Food Stalls", local: "屋台", kind: "foodstall", ground: "dirt",
      x: 18, z: 12, w: 13, d: 10, accent: "#c7714f", gate: "w",
      blurb: "Sushi, tea and ordering food.",
      topics: ["food"],
    },
    {
      id: "jphouses", name: "Home Lane", local: "家", kind: "jphouses", ground: "grass",
      x: -14, z: 10, w: 12, d: 12, accent: "#5b4636", gate: "e",
      blurb: "Family and daily life.",
      topics: ["family", "daily-life"],
    },
    {
      id: "station", name: "Station", local: "駅", kind: "station", ground: "gravel",
      x: 28, z: 30, w: 16, d: 9, accent: "#5b6f8c", gate: "n",
      blurb: "Tickets and trips to other cities.",
      topics: ["travel"],
    },
    {
      id: "office", name: "Office", local: "会社", kind: "office", ground: "stone",
      x: 4, z: 30, w: 12, d: 10, accent: "#6e7f9a", gate: "n",
      blurb: "Meetings, business cards and work.",
      topics: ["work"],
    },
    {
      id: "garden", name: "Moss Garden", local: "庭園", kind: "garden", ground: "grass",
      x: -26, z: 32, w: 16, d: 11, accent: "#b94e3c", gate: "n",
      blurb: "A quiet place to talk about feelings.",
      topics: ["feelings"],
    },
    {
      id: "lookout", name: "Mountain Lookout", local: "展望台", kind: "lookout", ground: "grass",
      x: 30, z: -32, w: 14, d: 12, accent: "#6f8f6a", gate: "s",
      blurb: "Weather and nature with a view.",
      topics: ["weather", "nature"],
    },
  ],
};

export const WORLDS: Record<string, WorldLayout> = {
  [SPANISH.theme]: SPANISH,
  [JAPANESE.theme]: JAPANESE,
};

export function worldFor(theme: string): WorldLayout {
  return WORLDS[theme] ?? SPANISH;
}

/** topic slug → location */
export function locationOfTopic(world: WorldLayout, slug: string): WorldLocation | undefined {
  return world.locations.find((l) => l.topics.includes(slug));
}

/** Road segments (L-shaped) from the hub to every location's gate. */
export function roads(world: WorldLayout): { x1: number; z1: number; x2: number; z2: number }[] {
  const hub = world.locations.find((l) => l.id === world.hub)!;
  const out: { x1: number; z1: number; x2: number; z2: number }[] = [];
  for (const l of world.locations) {
    if (l.id === hub.id) continue;
    const g = gatePoint(l);
    const h = { x: hub.x, z: hub.z };
    // go along x first, then z, so roads look like streets
    out.push({ x1: h.x, z1: h.z, x2: g.x, z2: h.z });
    out.push({ x1: g.x, z1: h.z, x2: g.x, z2: g.z });
  }
  return out;
}

export function gatePoint(l: WorldLocation): { x: number; z: number } {
  switch (l.gate) {
    case "n":
      return { x: l.x, z: l.z - l.d / 2 };
    case "s":
      return { x: l.x, z: l.z + l.d / 2 };
    case "e":
      return { x: l.x + l.w / 2, z: l.z };
    default:
      return { x: l.x - l.w / 2, z: l.z };
  }
}
