// The road round the table: 32 stops, counter-clockwise, so the side in front of you runs left to right.
// Towns belong to families by what they are built of. Names and texts live in the dictionaries.

export type Family = "timber" | "white" | "rock" | "stone" | "marble" | "castle" | "highland";
export type Corner = "square" | "teagarden" | "craftsmen" | "busstation";

export interface Town {
  kind: "town";
  id: string;
  family: Family;
  price: number;
}
export interface Harbour {
  kind: "harbour";
  id: string;
  price: number;
}
export type Stop = Town | Harbour | { kind: "corner"; id: Corner } | { kind: "board"; id: string };

const town = (id: string, family: Family, price: number): Town => ({ kind: "town", id, family, price });
const harbour = (id: string): Harbour => ({ kind: "harbour", id, price: 160 });
const board = (n: number): Stop => ({ kind: "board", id: `board-${n}` });

export const STOPS: Stop[] = [
  { kind: "corner", id: "square" },
  town("safranbolu", "timber", 160),
  town("alacati", "white", 280),
  town("goreme", "rock", 210),
  harbour("ayvalik"),
  town("assos", "marble", 220),
  town("bodrum", "white", 300),
  town("amasra", "castle", 240),
  { kind: "corner", id: "teagarden" },
  town("urgup", "rock", 190),
  town("cumalikizik", "timber", 150),
  board(1),
  harbour("tasucu"),
  town("mardin", "stone", 150),
  town("kizkalesi", "castle", 250),
  town("ayder", "highland", 110),
  { kind: "corner", id: "craftsmen" },
  town("harran", "stone", 130),
  town("kas", "white", 270),
  board(2),
  harbour("van"),
  town("pamukkale", "marble", 230),
  town("camlihemsin", "highland", 100),
  town("alanya", "castle", 260),
  { kind: "corner", id: "busstation" },
  town("goynuk", "timber", 160),
  town("midyat", "stone", 140),
  board(3),
  harbour("sinop"),
  town("uchisar", "rock", 200),
  town("selcuk", "marble", 230),
  town("uzungol", "highland", 120),
];

export const STOP_INDEX = new Map(STOPS.map((s, i) => [s.id as string, i]));
export const stopAt = (id: string) => STOPS[STOP_INDEX.get(id)!];

/** The market travels in this order, one family a day. */
export const WEEK: Family[] = ["timber", "castle", "stone", "white", "highland", "rock", "marble"];
export const FAMILY_TOWNS = Object.fromEntries(
  WEEK.map((f) => [f, STOPS.filter((s): s is Town => s.kind === "town" && s.family === f)]),
) as Record<Family, Town[]>;
export const HARBOURS = STOPS.filter((s): s is Harbour => s.kind === "harbour");
export const isDeed = (s: Stop | undefined): s is Town | Harbour => s?.kind === "town" || s?.kind === "harbour";
export const DEEDS = STOPS.filter(isDeed);

export type Notice =
  | { id: string; do: "money"; amount: number }
  | { id: string; do: "each"; amount: number } // everybody else pays you (negative: you treat everybody)
  | { id: string; do: "tea"; amount: number }
  | { id: string; do: "walk"; steps: number }
  | { id: string; do: "goto"; stop: string }
  | { id: string; do: "harbour" }
  | { id: string; do: "rest" }
  | { id: string; do: "roofs"; perHouse: number; perLandmark: number }
  | { id: string; do: "market" }; // the market moves on at once

export const NOTICES: Notice[] = [
  { id: "olive-harvest", do: "money", amount: 120 },
  { id: "cooperative", do: "money", amount: 80 },
  { id: "lost-goat", do: "money", amount: 50 },
  { id: "festival-stall", do: "money", amount: 100 },
  { id: "water-pipe", do: "money", amount: -60 },
  { id: "tyre", do: "money", amount: -40 },
  { id: "wedding", do: "each", amount: -20 },
  { id: "backgammon", do: "each", amount: 25 },
  { id: "tea-round", do: "tea", amount: 2 },
  { id: "neighbour-tea", do: "tea", amount: 1 },
  { id: "short-cut", do: "walk", steps: 3 },
  { id: "forgot-keys", do: "walk", steps: -2 },
  { id: "homesick", do: "goto", stop: "square" },
  { id: "sea-air", do: "harbour" },
  { id: "snowed-in", do: "rest" },
  { id: "roof-tiles", do: "roofs", perHouse: 20, perLandmark: 60 },
  { id: "early-market", do: "market" },
];
export const noticeById = (id: string) => NOTICES.find((n) => n.id === id)!;
