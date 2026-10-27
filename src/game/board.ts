// The board, the districts and the two card decks. Names live in the dictionaries (src/i18n),
// keyed by the ids here.

export type TileType =
  | "start"
  | "property"
  | "railway"
  | "utility"
  | "chance"
  | "chest"
  | "tax"
  | "parking"
  | "jail"
  | "gotojail";

export type Group =
  | "brown"
  | "lightBlue"
  | "magenta"
  | "orange"
  | "red"
  | "yellow"
  | "green"
  | "navy"
  | "rail"
  | "utility";

export interface Tile {
  id: string;
  type: TileType;
  group?: Group;
  price?: number;
  /** Base rent of a property with no buildings. */
  rent?: number;
  /** Rent with 1–4 houses and with the landmark. */
  rentLevels?: number[];
  houseCost?: number;
  mortgage?: number;
}

const prop = (
  id: string,
  group: Group,
  price: number,
  rent: number,
  houseCost: number,
  rentLevels: number[],
): Tile => ({ id, type: "property", group, price, rent, houseCost, rentLevels, mortgage: price / 2 });

const BROWN = [10, 30, 90, 160, 250];
const LIGHT_BLUE = [30, 90, 270, 400, 550];
const MAGENTA = [50, 150, 450, 625, 750];
const ORANGE = [70, 200, 550, 750, 950];
const RED = [90, 250, 700, 875, 1050];
const YELLOW = [110, 330, 800, 975, 1150];
const GREEN = [130, 390, 900, 1100, 1275];

const rail = (id: string): Tile => ({ id, type: "railway", group: "rail", price: 200, rent: 25, mortgage: 100 });
const utility = (id: string): Tile => ({ id, type: "utility", group: "utility", price: 150, mortgage: 75 });

export const TILES: Tile[] = [
  { id: "start", type: "start" },
  prop("alabayir", "brown", 60, 2, 50, BROWN),
  { id: "chest-1", type: "chest" },
  prop("yagcilar", "brown", 60, 4, 50, BROWN),
  { id: "village-tax", type: "tax", price: 200 },
  rail("heritage-rail"),
  prop("sogancilar", "lightBlue", 100, 6, 50, LIGHT_BLUE),
  { id: "chance-1", type: "chance" },
  prop("alacati", "lightBlue", 100, 6, 50, LIGHT_BLUE),
  prop("bodrum", "lightBlue", 120, 8, 50, LIGHT_BLUE),
  { id: "city-hall", type: "jail" },
  prop("golcuk", "magenta", 140, 10, 100, MAGENTA),
  utility("hydro-mill"),
  prop("fethiye", "magenta", 140, 10, 100, MAGENTA),
  prop("marmaris", "magenta", 160, 12, 100, MAGENTA),
  rail("forest-rail"),
  prop("kusadasi", "orange", 180, 14, 100, ORANGE),
  { id: "chest-2", type: "chest" },
  prop("cesme", "orange", 180, 14, 100, ORANGE),
  prop("kas", "orange", 200, 16, 100, ORANGE),
  { id: "free-parking", type: "parking" },
  prop("kalkan", "red", 220, 18, 150, RED),
  { id: "chance-2", type: "chance" },
  prop("datca", "red", 220, 18, 150, RED),
  prop("gocek", "red", 240, 20, 150, RED),
  rail("coastal-rail"),
  prop("ayvalik", "yellow", 260, 22, 150, YELLOW),
  prop("cunda", "yellow", 260, 22, 150, YELLOW),
  utility("solar-fields"),
  prop("assos", "yellow", 280, 24, 150, YELLOW),
  { id: "go-to-city-hall", type: "gotojail" },
  prop("safranbolu", "green", 300, 26, 200, GREEN),
  prop("amasra", "green", 300, 26, 200, GREEN),
  { id: "chest-3", type: "chest" },
  prop("urgup", "green", 320, 28, 200, GREEN),
  rail("summit-rail"),
  { id: "chance-3", type: "chance" },
  prop("goreme", "navy", 350, 35, 200, [175, 500, 1100, 1300, 1500]),
  { id: "civic-tax", type: "tax", price: 100 },
  prop("avanos", "navy", 400, 50, 200, [200, 600, 1400, 1700, 2000]),
];

export const TILE_INDEX: Record<string, number> = Object.fromEntries(TILES.map((t, i) => [t.id, i]));
export const tileById = (id: string) => TILES[TILE_INDEX[id]];
export const groupTiles = (group: Group) => TILES.filter((t) => t.group === group);

export const START = TILE_INDEX["start"];
export const CITY_HALL = TILE_INDEX["city-hall"];

export const isDeed = (t: Tile) => t.type === "property" || t.type === "railway" || t.type === "utility";

/** Printed district colours: flat inks, muted so a full board stays calm. */
export const GROUP_COLORS: Record<Group, string> = {
  brown: "#8c5a3c",
  lightBlue: "#7fa9c4",
  magenta: "#b15a83",
  orange: "#d9843f",
  red: "#c4473b",
  yellow: "#d9b443",
  green: "#5d8a4f",
  navy: "#2f4d7d",
  rail: "#4a4640",
  utility: "#8a857b",
};

export type CardEffect =
  | { action: "collect"; amount: number }
  | { action: "pay"; amount: number }
  | { action: "move"; target: number }
  | { action: "move-relative"; offset: number }
  | { action: "repair"; houseCost: number; landmarkCost: number }
  | { action: "advance-to-next"; tileType: TileType }
  | { action: "permit" }
  | { action: "go-to-city-hall" }
  | { action: "luck-check"; success: number; failure: number };

export type Deck = "chance" | "chest";

export interface Card {
  id: string;
  effect: CardEffect;
}

export const CARDS: Record<Deck, Card[]> = {
  chance: [
    { id: "advance-city-gate", effect: { action: "move", target: START } },
    { id: "inspection-raid", effect: { action: "go-to-city-hall" } },
    { id: "rail-contract", effect: { action: "advance-to-next", tileType: "railway" } },
    { id: "utility-route", effect: { action: "advance-to-next", tileType: "utility" } },
    { id: "harvest-boom", effect: { action: "collect", amount: 200 } },
    { id: "hail-damage", effect: { action: "repair", houseCost: 25, landmarkCost: 110 } },
    { id: "foggy-pass", effect: { action: "move-relative", offset: -3 } },
    { id: "investor-gala", effect: { action: "collect", amount: 150 } },
    { id: "risk-capital", effect: { action: "luck-check", success: 200, failure: 50 } },
    { id: "new-tram", effect: { action: "move-relative", offset: 4 } },
  ],
  chest: [
    { id: "coop-dividend", effect: { action: "collect", amount: 100 } },
    { id: "festival-reward", effect: { action: "collect", amount: 150 } },
    { id: "community-grant", effect: { action: "collect", amount: 75 } },
    { id: "health-fund", effect: { action: "pay", amount: 50 } },
    { id: "fibre-line", effect: { action: "pay", amount: 100 } },
    { id: "release-permit", effect: { action: "permit" } },
    { id: "inspection-notice", effect: { action: "go-to-city-hall" } },
    { id: "new-funding", effect: { action: "move", target: START } },
  ],
};

export const cardById = (deck: Deck, id: string) => CARDS[deck].find((c) => c.id === id)!;
