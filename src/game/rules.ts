// The game rules as pure functions: every action takes a Game and returns a new one.
// Nothing here touches the DOM, the dictionaries or Math.random directly (dice and shuffles
// come in as arguments), so the rules run the same in the browser and in tests.

import {
  CARDS,
  CITY_HALL,
  START,
  TILES,
  TILE_INDEX,
  cardById,
  groupTiles,
  isDeed,
  type Deck,
  type Tile,
} from "./board";

export const START_CASH = 1500;
export const START_BONUS = 200;
export const CITY_HALL_FEE = 200;
export const MAX_LEVEL = 5; // four houses, then the landmark
export const MAX_CITY_HALL_TRIES = 3;
export const REDEEM_RATE = 1.1;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;
const LOG_LIMIT = 60;

export type Stage = "roll" | "buy" | "end" | "over";

export interface Player {
  id: string;
  name: string;
  color: string;
  token: string;
  cash: number;
  pos: number;
  jailed: boolean;
  jailTries: number;
  permits: number;
  out: boolean;
}

export interface Deed {
  owner: string | null;
  level: number;
  mortgaged: boolean;
}

/** A log line: a dictionary key and its values. Values named `tile` are tile ids. */
export interface LogEntry {
  k: string;
  p?: Record<string, string | number>;
}

export interface Game {
  players: Player[];
  turn: number;
  stage: Stage;
  dice: [number, number] | null;
  /** Doubles rolled in a row this turn. */
  doubles: number;
  /** The player rolled doubles and may roll again after this landing. */
  again: boolean;
  deeds: Record<string, Deed>;
  /** Shuffled card order per deck; `next` is the index of the next card. */
  decks: Record<Deck, { order: string[]; next: number }>;
  card: { deck: Deck; id: string } | null;
  path: number[];
  log: LogEntry[];
  winner: string | null;
  /** The bank's side of the ledger: whatever the players hold, it has paid. Players' cash + bank is always 0. */
  bank: number;
  /** Bumped on every roll, so the board can replay the movement once. */
  moveId: number;
  /** Who made the last roll (the turn may have passed on since, after a bankruptcy). */
  mover: string | null;
}

export interface PlayerSetup {
  name: string;
  color: string;
  token: string;
}

export type Rng = () => number;

export interface Trade {
  from: string;
  to: string;
  giveCash: number;
  takeCash: number;
  give: string[];
  take: string[];
}

const shuffle = <T>(items: T[], rng: Rng) => {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export const rollDice = (rng: Rng): [number, number] => [1 + Math.floor(rng() * 6), 1 + Math.floor(rng() * 6)];

export function newGame(setup: PlayerSetup[], rng: Rng = Math.random): Game {
  if (setup.length < MIN_PLAYERS || setup.length > MAX_PLAYERS) throw new RangeError(`${MIN_PLAYERS} to ${MAX_PLAYERS} players, not ${setup.length}`);
  const deeds: Record<string, Deed> = {};
  for (const t of TILES) if (isDeed(t)) deeds[t.id] = { owner: null, level: 0, mortgaged: false };
  return {
    players: setup.map((s, i) => ({
      id: `p${i + 1}`,
      name: s.name,
      color: s.color,
      token: s.token,
      cash: START_CASH,
      pos: START,
      jailed: false,
      jailTries: 0,
      permits: 0,
      out: false,
    })),
    turn: 0,
    stage: "roll",
    dice: null,
    doubles: 0,
    again: false,
    deeds,
    decks: {
      chance: { order: shuffle(CARDS.chance.map((c) => c.id), rng), next: 0 },
      chest: { order: shuffle(CARDS.chest.map((c) => c.id), rng), next: 0 },
    },
    card: null,
    path: [],
    log: [{ k: "start", p: { name: setup[0]?.name ?? "" } }],
    winner: null,
    bank: -START_CASH * setup.length,
    moveId: 0,
    mover: null,
  };
}

// ---------- reading the state ----------

export const active = (g: Game) => g.players[g.turn];
export const playerById = (g: Game, id: string) => g.players.find((p) => p.id === id);
export const inPlay = (g: Game) => g.players.filter((p) => !p.out);

export const deedsOf = (g: Game, playerId: string) =>
  TILES.filter((t) => isDeed(t) && g.deeds[t.id].owner === playerId);

export const ownsGroup = (g: Game, playerId: string, tile: Tile) =>
  !!tile.group && groupTiles(tile.group).every((t) => g.deeds[t.id]?.owner === playerId);

const groupHasBuildings = (g: Game, tile: Tile) =>
  !!tile.group && groupTiles(tile.group).some((t) => g.deeds[t.id].level > 0);

/** Price of the next building on a tile (the landmark costs two houses). */
export const buildCost = (tile: Tile, nextLevel: number) =>
  !tile.houseCost ? 0 : nextLevel < MAX_LEVEL ? tile.houseCost : tile.houseCost * 2;

export const sellValue = (tile: Tile, level: number) => Math.floor(buildCost(tile, level) / 2);
export const mortgageValue = (tile: Tile) => tile.mortgage ?? Math.round((tile.price ?? 0) / 2);
export const redeemCost = (tile: Tile) => Math.ceil(mortgageValue(tile) * REDEEM_RATE);

/** Rent a visitor pays on a tile; `diceTotal` matters for utilities only. */
export function rentFor(g: Game, tileId: string, diceTotal: number): number {
  const tile = TILES[TILE_INDEX[tileId]];
  const deed = g.deeds[tileId];
  if (!deed?.owner || deed.mortgaged) return 0;
  const owned = tile.group ? groupTiles(tile.group).filter((t) => g.deeds[t.id].owner === deed.owner).length : 0;
  if (tile.type === "railway") return 25 * owned;
  if (tile.type === "utility") return diceTotal * (owned >= 2 ? 10 : 4);
  const base = tile.rent ?? 0;
  if (deed.level > 0 && tile.rentLevels) return tile.rentLevels[deed.level - 1];
  return ownsGroup(g, deed.owner, tile) ? base * 2 : base;
}

export type DeedAction = "build" | "sell" | "mortgage" | "redeem";

/** Why an action on a tile is not possible right now (a dictionary key), or null if it is. */
export function blocked(g: Game, action: DeedAction, tileId: string): string | null {
  const p = active(g);
  const tile = TILES[TILE_INDEX[tileId]];
  const deed = g.deeds[tileId];
  if (!p || !deed || g.stage === "over") return "why.notNow";
  if (deed.owner !== p.id) return "why.notYours";
  switch (action) {
    case "build": {
      if (tile.type !== "property") return "why.cannotBuild";
      if (!ownsGroup(g, p.id, tile)) return "why.needGroup";
      if (groupTiles(tile.group!).some((t) => g.deeds[t.id].mortgaged)) return "why.groupMortgaged";
      if (deed.level >= MAX_LEVEL) return "why.maxLevel";
      const min = Math.min(...groupTiles(tile.group!).map((t) => g.deeds[t.id].level));
      if (deed.level > min) return "why.buildEvenly";
      if (p.cash < buildCost(tile, deed.level + 1)) return "why.noCash";
      return null;
    }
    case "sell": {
      if (deed.level === 0) return "why.nothingToSell";
      const max = Math.max(...groupTiles(tile.group!).map((t) => g.deeds[t.id].level));
      if (deed.level < max) return "why.sellEvenly";
      return null;
    }
    case "mortgage":
      if (deed.mortgaged) return "why.alreadyMortgaged";
      if (groupHasBuildings(g, tile)) return "why.sellFirst";
      return null;
    case "redeem":
      if (!deed.mortgaged) return "why.notMortgaged";
      if (p.cash < redeemCost(tile)) return "why.noCash";
      return null;
  }
}

/** Cash plus what the deeds and buildings are worth (mortgaged deeds count their equity). */
export function netWorth(g: Game, playerId: string): number {
  const p = playerById(g, playerId);
  if (!p || p.out) return 0;
  let total = p.cash;
  for (const t of deedsOf(g, playerId)) {
    const d = g.deeds[t.id];
    total += d.mortgaged ? (t.price ?? 0) - mortgageValue(t) : t.price ?? 0;
    for (let l = 1; l <= d.level; l += 1) total += buildCost(t, l);
  }
  return total;
}

// ---------- internals: these mutate a draft that the exported actions cloned ----------

const draft = (g: Game): Game => structuredClone(g);

const log = (d: Game, k: string, p?: LogEntry["p"]) => {
  d.log.push(p ? { k, p } : { k });
  if (d.log.length > LOG_LIMIT) d.log.splice(0, d.log.length - LOG_LIMIT);
};

/** The one way money moves between a player and the bank; negative amounts go to the bank. */
const fromBank = (d: Game, p: Player, amount: number) => {
  p.cash += amount;
  d.bank -= amount;
};

const checkWinner = (d: Game) => {
  const left = inPlay(d);
  if (left.length === 1 && d.players.length > 1) {
    d.winner = left[0].id;
    d.stage = "over";
    log(d, "won", { name: left[0].name });
  }
};

/**
 * Raise cash until the player holds `amount`: first mortgage deeds whose group is not built on (that costs
 * 10 % to undo), and only then sell buildings (that loses half of them). Logs what was raised.
 */
function raise(d: Game, p: Player, amount: number) {
  let raised = 0;
  const got = (value: number) => {
    fromBank(d, p, value);
    raised += value;
  };
  while (p.cash < amount) {
    const free = deedsOf(d, p.id)
      .filter((t) => !d.deeds[t.id].mortgaged && !groupHasBuildings(d, t))
      .sort((a, b) => Number(ownsGroup(d, p.id, a)) - Number(ownsGroup(d, p.id, b)) || mortgageValue(a) - mortgageValue(b));
    if (free.length > 0) {
      d.deeds[free[0].id].mortgaged = true;
      got(mortgageValue(free[0]));
      continue;
    }
    const built = deedsOf(d, p.id)
      .filter((t) => d.deeds[t.id].level > 0)
      .sort((a, b) => d.deeds[b.id].level - d.deeds[a.id].level || (a.houseCost ?? 0) - (b.houseCost ?? 0));
    if (built.length === 0) break;
    const deed = d.deeds[built[0].id];
    const value = sellValue(built[0], deed.level);
    deed.level -= 1;
    got(value);
  }
  if (raised > 0) log(d, "raised", { name: p.name, amount: raised });
}

/** Charge a player, raising cash from their deeds if needed; bankrupt them if that is not enough. */
function charge(d: Game, p: Player, amount: number, creditor: Player | null): boolean {
  if (amount <= 0) return true;
  if (p.cash < amount) raise(d, p, amount);
  if (p.cash >= amount) {
    if (creditor) {
      p.cash -= amount;
      creditor.cash += amount;
    } else fromBank(d, p, -amount);
    return true;
  }
  // Bankrupt: what is left goes to the creditor, or back to the bank.
  const left = p.cash;
  if (creditor) {
    p.cash = 0;
    creditor.cash += left;
  } else fromBank(d, p, -left);
  log(d, "paidShort", { name: p.name, amount: left, owed: amount });
  for (const t of deedsOf(d, p.id)) {
    const deed = d.deeds[t.id];
    if (creditor) deed.owner = creditor.id;
    else Object.assign(deed, { owner: null, level: 0, mortgaged: false });
  }
  if (creditor) creditor.permits += p.permits;
  p.permits = 0;
  p.out = true;
  p.jailed = false;
  log(d, creditor ? "bankruptTo" : "bankruptBank", { name: p.name, creditor: creditor?.name ?? "" });
  checkWinner(d);
  return false;
}

const sendToCityHall = (d: Game, p: Player) => {
  p.pos = CITY_HALL;
  p.jailed = true;
  p.jailTries = 0;
  d.again = false;
  d.doubles = 0;
  log(d, "toCityHall", { name: p.name });
};

/** Move by a number of steps (negative = backwards). Passing the City Gate forwards pays the bonus. */
function step(d: Game, p: Player, steps: number) {
  const n = TILES.length;
  const dir = steps >= 0 ? 1 : -1;
  for (let i = 0; i < Math.abs(steps); i += 1) {
    p.pos = (p.pos + dir + n) % n;
    d.path.push(p.pos);
    if (dir > 0 && p.pos === START) {
      fromBank(d, p, START_BONUS);
      log(d, "passStart", { name: p.name, amount: START_BONUS });
    }
  }
}

const stepsForwardTo = (from: number, to: number) => (to - from + TILES.length) % TILES.length;

function drawCard(d: Game, p: Player, deck: Deck, diceTotal: number, rng: Rng, depth: number) {
  const pile = d.decks[deck];
  const draw = () => {
    const id = pile.order[pile.next % pile.order.length];
    pile.next = (pile.next + 1) % pile.order.length;
    return id;
  };
  let id = draw();
  // There is one release permit in the box: while somebody holds it, the card is not in the deck.
  if (cardById(deck, id).effect.action === "permit" && d.players.some((q) => q.permits > 0)) id = draw();
  d.card = { deck, id };
  log(d, "card", { name: p.name, deck, card: id });
  const { effect } = cardById(deck, id);
  switch (effect.action) {
    case "collect":
      fromBank(d, p, effect.amount);
      return;
    case "pay":
      charge(d, p, effect.amount, null);
      return;
    case "move":
      step(d, p, stepsForwardTo(p.pos, effect.target));
      land(d, p, diceTotal, rng, depth + 1);
      return;
    case "move-relative":
      step(d, p, effect.offset);
      land(d, p, diceTotal, rng, depth + 1);
      return;
    case "advance-to-next": {
      for (let k = 1; k <= TILES.length; k += 1) {
        if (TILES[(p.pos + k) % TILES.length].type === effect.tileType) {
          step(d, p, k);
          break;
        }
      }
      land(d, p, diceTotal, rng, depth + 1);
      return;
    }
    case "repair": {
      let total = 0;
      for (const t of deedsOf(d, p.id)) {
        const level = d.deeds[t.id].level;
        total += level === MAX_LEVEL ? effect.landmarkCost : level * effect.houseCost;
      }
      if (total > 0) {
        if (charge(d, p, total, null)) log(d, "repairs", { name: p.name, amount: total });
      }
      return;
    }
    case "permit":
      p.permits += 1;
      return;
    case "go-to-city-hall":
      sendToCityHall(d, p);
      return;
    case "luck-check": {
      const [a, b] = rollDice(rng);
      if (a === b) {
        fromBank(d, p, effect.success);
        log(d, "luckWin", { name: p.name, a, b, amount: effect.success });
      } else {
        log(d, "luckLose", { name: p.name, a, b, amount: effect.failure });
        charge(d, p, effect.failure, null);
      }
      return;
    }
  }
}

/** Resolve the tile the player stands on. May open a purchase decision (stage "buy"). */
function land(d: Game, p: Player, diceTotal: number, rng: Rng, depth = 0) {
  const tile = TILES[p.pos];
  if (depth > 3) return;
  if (isDeed(tile)) {
    const deed = d.deeds[tile.id];
    if (!deed.owner) {
      d.stage = "buy";
      return;
    }
    if (deed.owner === p.id) return;
    const owner = playerById(d, deed.owner)!;
    if (deed.mortgaged) {
      log(d, "mortgagedNoRent", { tile: tile.id });
      return;
    }
    const rent = rentFor(d, tile.id, diceTotal);
    if (charge(d, p, rent, owner)) log(d, "rent", { name: p.name, owner: owner.name, amount: rent, tile: tile.id });
    return;
  }
  switch (tile.type) {
    case "tax":
      if (charge(d, p, tile.price ?? 0, null)) log(d, "tax", { name: p.name, amount: tile.price ?? 0, tile: tile.id });
      return;
    case "chance":
    case "chest":
      drawCard(d, p, tile.type, diceTotal, rng, depth);
      return;
    case "gotojail":
      sendToCityHall(d, p);
      return;
    default:
      return;
  }
}

/** After a landing: roll again on doubles, otherwise wait for End turn. */
const settle = (d: Game) => {
  if (d.stage === "over" || d.stage === "buy") return;
  const p = active(d);
  if (p.out) {
    passTurn(d);
    return;
  }
  d.stage = d.again && !p.jailed ? "roll" : "end";
};

function passTurn(d: Game) {
  if (d.stage === "over") return;
  const n = d.players.length;
  for (let k = 1; k <= n; k += 1) {
    const next = (d.turn + k) % n;
    if (!d.players[next].out) {
      d.turn = next;
      break;
    }
  }
  d.stage = "roll";
  d.doubles = 0;
  d.again = false;
  d.card = null;
  d.path = [];
  log(d, "turn", { name: active(d).name });
}

// ---------- actions ----------

/** Roll for the active player with the given dice. */
export function roll(g: Game, dice: [number, number], rng: Rng = Math.random): Game {
  if (g.stage !== "roll" || !dice.every((n) => Number.isInteger(n) && n >= 1 && n <= 6)) return g;
  const d = draft(g);
  const p = active(d);
  const [a, b] = dice;
  const isDouble = a === b;
  d.dice = [a, b];
  d.card = null;
  d.path = [];
  d.moveId += 1;
  d.mover = p.id;
  log(d, "rolled", { name: p.name, a, b });

  if (p.jailed) {
    if (isDouble) {
      p.jailed = false;
      p.jailTries = 0;
      log(d, "leftByDoubles", { name: p.name });
    } else {
      p.jailTries += 1;
      if (p.jailTries < MAX_CITY_HALL_TRIES) {
        log(d, "waits", { name: p.name, n: p.jailTries, max: MAX_CITY_HALL_TRIES });
        d.again = false;
        d.stage = "end";
        return d;
      }
      if (!charge(d, p, CITY_HALL_FEE, null)) {
        settle(d);
        return d;
      }
      log(d, "paidToLeave", { name: p.name, amount: CITY_HALL_FEE });
      p.jailed = false;
      p.jailTries = 0;
    }
    // Leaving City Hall moves the player, but never earns another roll.
    d.again = false;
  } else if (isDouble) {
    d.doubles += 1;
    if (d.doubles >= 3) {
      log(d, "threeDoubles", { name: p.name });
      sendToCityHall(d, p);
      d.stage = "end";
      return d;
    }
    d.again = true;
  } else {
    d.again = false;
  }

  step(d, p, a + b);
  land(d, p, a + b, rng);
  settle(d);
  return d;
}

export function buy(g: Game): Game {
  if (g.stage !== "buy") return g;
  const d = draft(g);
  const p = active(d);
  const tile = TILES[p.pos];
  const price = tile.price ?? 0;
  if (p.cash < price) return g;
  fromBank(d, p, -price);
  d.deeds[tile.id].owner = p.id;
  log(d, "bought", { name: p.name, tile: tile.id, amount: price });
  d.stage = "roll"; // settle() decides between roll and end
  settle(d);
  return d;
}

export function pass(g: Game): Game {
  if (g.stage !== "buy") return g;
  const d = draft(g);
  const p = active(d);
  log(d, "passed", { name: p.name, tile: TILES[p.pos].id });
  d.stage = "roll";
  settle(d);
  return d;
}

export function endTurn(g: Game): Game {
  if (g.stage !== "end") return g;
  const d = draft(g);
  passTurn(d);
  return d;
}

export function payToLeave(g: Game): Game {
  const p = active(g);
  if (g.stage !== "roll" || !p.jailed || p.cash < CITY_HALL_FEE) return g;
  const d = draft(g);
  const q = active(d);
  fromBank(d, q, -CITY_HALL_FEE);
  q.jailed = false;
  q.jailTries = 0;
  log(d, "paidToLeave", { name: q.name, amount: CITY_HALL_FEE });
  return d;
}

export function usePermit(g: Game): Game {
  const p = active(g);
  if (g.stage !== "roll" || !p.jailed || p.permits < 1) return g;
  const d = draft(g);
  const q = active(d);
  q.permits -= 1;
  q.jailed = false;
  q.jailTries = 0;
  log(d, "usedPermit", { name: q.name });
  return d;
}

export function act(g: Game, action: DeedAction, tileId: string): Game {
  if (blocked(g, action, tileId)) return g;
  const d = draft(g);
  const p = active(d);
  const tile = TILES[TILE_INDEX[tileId]];
  const deed = d.deeds[tileId];
  switch (action) {
    case "build": {
      const cost = buildCost(tile, deed.level + 1);
      fromBank(d, p, -cost);
      deed.level += 1;
      log(d, deed.level === MAX_LEVEL ? "builtLandmark" : "built", { name: p.name, tile: tileId, amount: cost, n: deed.level });
      break;
    }
    case "sell": {
      const value = sellValue(tile, deed.level);
      deed.level -= 1;
      fromBank(d, p, value);
      log(d, "sold", { name: p.name, tile: tileId, amount: value });
      break;
    }
    case "mortgage":
      deed.mortgaged = true;
      fromBank(d, p, mortgageValue(tile));
      log(d, "mortgaged", { name: p.name, tile: tileId, amount: mortgageValue(tile) });
      break;
    case "redeem":
      fromBank(d, p, -redeemCost(tile));
      deed.mortgaged = false;
      log(d, "redeemed", { name: p.name, tile: tileId, amount: redeemCost(tile) });
      break;
  }
  return d;
}

/** Why a trade cannot happen (a dictionary key), or null. Only the active player proposes. */
export function tradeProblem(g: Game, t: Trade): string | null {
  const from = playerById(g, t.from);
  const to = playerById(g, t.to);
  if (g.stage === "over" || g.stage === "buy") return "why.notNow";
  if (!from || !to || from.out || to.out || from.id === to.id) return "trade.pickPlayer";
  if (from.id !== active(g).id) return "why.notNow";
  const giveCash = Math.floor(t.giveCash);
  const takeCash = Math.floor(t.takeCash);
  if (!(giveCash >= 0 && takeCash >= 0)) return "trade.badCash";
  if (giveCash === 0 && takeCash === 0 && t.give.length === 0 && t.take.length === 0) return "trade.empty";
  if (from.cash < giveCash) return "trade.fromShort";
  if (to.cash < takeCash) return "trade.toShort";
  const movable = (id: string, owner: string) => {
    const tile = TILES[TILE_INDEX[id]];
    return !!tile && g.deeds[id]?.owner === owner && !groupHasBuildings(g, tile);
  };
  if (!t.give.every((id) => movable(id, from.id)) || !t.take.every((id) => movable(id, to.id))) return "trade.buildings";
  return null;
}

/** Carry out a trade both players agreed to. Mortgaged deeds change hands mortgaged. */
export function trade(g: Game, t: Trade): Game {
  if (tradeProblem(g, t)) return g;
  const d = draft(g);
  const from = playerById(d, t.from)!;
  const to = playerById(d, t.to)!;
  const giveCash = Math.floor(t.giveCash);
  const takeCash = Math.floor(t.takeCash);
  from.cash += takeCash - giveCash;
  to.cash += giveCash - takeCash;
  for (const id of t.give) d.deeds[id].owner = to.id;
  for (const id of t.take) d.deeds[id].owner = from.id;
  log(d, "traded", { name: from.name, other: to.name });
  return d;
}

/** End the game now: the highest net worth wins; an exact tie has no winner. */
export function finish(g: Game): Game {
  if (g.stage === "over") return g;
  const d = draft(g);
  const ranked = inPlay(d)
    .map((p) => ({ p, worth: netWorth(d, p.id) }))
    .sort((a, b) => b.worth - a.worth);
  const tie = ranked.length > 1 && ranked[0].worth === ranked[1].worth;
  d.winner = tie ? null : ranked[0]?.p.id ?? null;
  d.stage = "over";
  if (tie) log(d, "tied", { name: ranked.filter((r) => r.worth === ranked[0].worth).map((r) => r.p.name).join(", "), amount: ranked[0].worth });
  else if (ranked[0]) log(d, "wonOnWorth", { name: ranked[0].p.name, amount: ranked[0].worth });
  return d;
}
