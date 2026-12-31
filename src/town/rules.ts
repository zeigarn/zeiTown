// The rules of ZeiTown as pure functions: each action takes a Game and returns a new one, or the very same
// one if the action is not allowed. Dice and shuffles come in from outside. Every akçe that moves goes
// through `move()`, so what the players hold and what the bank has given always add up to zero.

import { DEEDS, FAMILY_TOWNS, HARBOURS, NOTICES, STOPS, STOP_INDEX, WEEK, isDeed, noticeById, stopAt, type Family, type Town } from "./board";

export const RULES = {
  startCash: 900,
  startTea: 1,
  maxTea: 3,
  /** Glasses at the tea garden, and for a double. */
  gardenTea: 1,
  doubleTea: 0,
  /** Paid each time you reach or pass the square. */
  allowance: 150,
  /** Share of the price: bare town, 1, 2, 3 houses, landmark. */
  rent: [0.12, 0.45, 0.9, 1.4, 2],
  house: 0.5,
  landmark: 0.9,
  harbourRent: [30, 70, 120, 180],
  ferryFare: 30,
  busFare: 80,
  /** Houses allowed with two and with three towns of a family; only the full family may raise a landmark. */
  capPair: 2,
  capFull: 4,
  inviteTea: 1,
  /** Pitch money: what the stallholders pay whoever invites them, for each own town in that family. */
  pitch: 100,
  redeem: 1.1,
  /** İmece: at the start of each new week the village lends a hand to whoever has least. */
  imece: 150,
  /** Whole weeks, by number of players (2 to 8), so that a game takes about as long at every table. */
  weeks: { short: [3, 3, 2, 2, 2, 2, 2], full: [6, 5, 4, 4, 3, 3, 3] },
  /** Whoever starts later finds more towns taken, and gets this much more for each seat; by number of players (2 to 8). */
  laterSeat: [10, 40, 32, 22, 31, 30, 34],
  dealt: { short: 2, full: 0 },
};
export const LANDMARK = 4;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;

export type Length = "short" | "full";
export type Stage =
  | "roll"
  | "walk" // the dice lie there; walk, or spend a tea to go one more or one less
  | "buy"
  | "ferry"
  | "bus"
  | "craftsmen"
  | "debt"
  | "end"
  | "over";

export interface Player {
  id: string;
  name: string;
  figure: string;
  /** null: a person; otherwise the temperament of the computer player. */
  mind: string | null;
  cash: number;
  tea: number;
  pos: number;
  /** Turns to sit out. */
  rest: number;
  out: boolean;
}
export interface Deed {
  owner: string | null;
  level: number;
  pawned: boolean;
}
export interface Line {
  k: string;
  p?: Record<string, string | number>;
}
export interface Debt {
  amount: number;
  /** Empty: the bank. */
  to: string[];
  why: string;
}
export interface Game {
  length: Length;
  players: Player[];
  turn: number;
  stage: Stage;
  /** 1-based; the game ends when `days` are over. */
  day: number;
  days: number;
  /** Where the market stands: today first, then the next six days. Everybody can read it. */
  calendar: Family[];
  /** Somebody has already invited tomorrow's market. */
  invited: boolean;
  dice: [number, number] | null;
  /** Tea spent on this roll: one step more or less. */
  nudge: -1 | 0 | 1;
  deeds: Record<string, Deed>;
  notices: { order: string[]; next: number };
  notice: string | null;
  debt: Debt | null;
  /** What the stop still offers once debts are paid. */
  offer: "buy" | "ferry" | "bus" | "craftsmen" | null;
  /** The figure's journey this turn: how it went and over which stops. */
  legs: { by: "foot" | "ferry" | "bus"; path: number[] }[];
  log: Line[];
  winners: string[];
  bank: number;
}
export type Rng = () => number;
export interface Seat {
  name: string;
  figure: string;
  mind?: string | null;
}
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
export const throwDice = (rng: Rng): [number, number] => [1 + Math.floor(rng() * 6), 1 + Math.floor(rng() * 6)];

export function newGame(seats: Seat[], length: Length = "full", rng: Rng = Math.random): Game {
  if (seats.length < MIN_PLAYERS || seats.length > MAX_PLAYERS) throw new RangeError(`${MIN_PLAYERS} to ${MAX_PLAYERS} players, not ${seats.length}`);
  const first = Math.floor(rng() * WEEK.length);
  const g: Game = {
    length,
    players: seats.map((s, i) => ({ id: `p${i + 1}`, name: s.name, figure: s.figure, mind: s.mind ?? null, cash: RULES.startCash + i * RULES.laterSeat[seats.length - MIN_PLAYERS], tea: RULES.startTea, pos: 0, rest: 0, out: false })),
    turn: 0,
    stage: "roll",
    day: 1,
    days: RULES.weeks[length][seats.length - MIN_PLAYERS] * WEEK.length,
    calendar: WEEK.map((_, i) => WEEK[(first + i) % WEEK.length]),
    invited: false,
    dice: null,
    nudge: 0,
    deeds: Object.fromEntries(DEEDS.map((s) => [s.id, { owner: null, level: 0, pawned: false }])),
    notices: { order: shuffle(NOTICES.map((n) => n.id), rng), next: 0 },
    notice: null,
    debt: null,
    offer: null,
    legs: [],
    log: [{ k: "start", p: { name: seats[0].name } }],
    winners: [],
    bank: 0,
  };
  g.bank = -g.players.reduce((n, p) => n + p.cash, 0);
  // The short game starts with deeds already in hand, at half their price.
  const n = RULES.dealt[length];
  if (n > 0) {
    const pile = shuffle(STOPS.filter((s): s is Town => s.kind === "town"), rng);
    for (const p of g.players)
      for (let i = 0; i < n && pile.length; i += 1) {
        const s = pile.pop()!;
        g.deeds[s.id].owner = p.id;
        move(g, p, null, Math.round(s.price / 2));
      }
  }
  return g;
}

// ---------- reading ----------

export const active = (g: Game) => g.players[g.turn];
export const playerById = (g: Game, id: string | null) => g.players.find((p) => p.id === id);
export const inPlay = (g: Game) => g.players.filter((p) => !p.out);
export const isFree = (g: Game, id: string) => isDeed(stopAt(id)) && !g.deeds[id].owner;
export const deedsOf = (g: Game, id: string) => DEEDS.filter((s) => g.deeds[s.id].owner === id);
export const familyCount = (g: Game, id: string, t: Town) => FAMILY_TOWNS[t.family].filter((s) => g.deeds[s.id].owner === id).length;
/** The owner of this town has houses somewhere in its family. */
export const familyBuilt = (g: Game, t: Town) => FAMILY_TOWNS[t.family].some((s) => g.deeds[s.id].level > 0 && g.deeds[s.id].owner === g.deeds[t.id].owner);
export const isMarket = (g: Game, id: string) => {
  const s = stopAt(id);
  return s.kind === "town" && s.family === g.calendar[0];
};
const five = (n: number) => Math.round(n / 5) * 5;
export const buildCost = (t: Town, level: number) => five(t.price * (level === LANDMARK ? RULES.landmark : RULES.house));
export const saleValue = (t: Town, level: number) => Math.floor(buildCost(t, level) / 2);
export const pawnValue = (s: { price: number }) => Math.floor(s.price / 2);
export const redeemCost = (s: { price: number }) => Math.ceil(pawnValue(s) * RULES.redeem);
export const houseCap = (count: number) => (count >= 3 ? RULES.capFull : count === 2 ? RULES.capPair : 0);

/** What a visitor pays today. */
export function rentOf(g: Game, id: string, level = g.deeds[id]?.level ?? 0, market = isMarket(g, id)): number {
  const s = stopAt(id);
  const d = g.deeds[id];
  if (!d?.owner || d.pawned || !isDeed(s)) return 0;
  if (s.kind === "harbour") return RULES.harbourRent[HARBOURS.filter((h) => g.deeds[h.id].owner === d.owner).length - 1];
  const bare = level === 0 && familyCount(g, d.owner, s) === 3 ? 2 : 1;
  return five(s.price * RULES.rent[level] * bare) * (market ? 2 : 1);
}

export function worth(g: Game, id: string): number {
  const p = playerById(g, id);
  if (!p || p.out) return 0;
  let n = p.cash;
  for (const s of deedsOf(g, id)) {
    const d = g.deeds[s.id];
    n += s.price - (d.pawned ? pawnValue(s) : 0);
    if (s.kind === "town") for (let l = 1; l <= d.level; l += 1) n += buildCost(s, l);
  }
  return n;
}

/** Cash a player could lay on the table by selling and pawning everything. */
export function liquid(g: Game, id: string): number {
  let n = playerById(g, id)!.cash;
  for (const s of deedsOf(g, id)) {
    const d = g.deeds[s.id];
    if (!d.pawned) n += pawnValue(s);
    if (s.kind === "town") for (let l = 1; l <= d.level; l += 1) n += saleValue(s, l);
  }
  return n;
}

export type Work = "build" | "sell" | "pawn" | "redeem";

/** Why something cannot be done to a deed right now (a dictionary key), or null if it can. */
export function blocked(g: Game, work: Work, id: string, half = false): string | null {
  const p = active(g);
  const s = stopAt(id);
  const d = g.deeds[id];
  if (g.stage === "over" || g.stage === "walk" || !isDeed(s)) return "why.notNow";
  if (d.owner !== p.id) return "why.notYours";
  if (g.stage === "debt" && (work === "build" || work === "redeem")) return "why.debtFirst";
  switch (work) {
    case "build": {
      if (s.kind !== "town") return "why.harbour";
      if (d.pawned) return "why.pawned";
      if (d.level >= LANDMARK) return "why.finished";
      const count = familyCount(g, p.id, s);
      if (count < 2) return "why.needPair";
      if (d.level + 1 > houseCap(count)) return "why.needFamily";
      return p.cash < Math.ceil(buildCost(s, d.level + 1) * (half ? 0.5 : 1)) ? "why.noCash" : null;
    }
    case "sell":
      return d.level === 0 ? "why.nothingToSell" : null;
    case "pawn":
      return d.pawned ? "why.pawned" : d.level > 0 ? "why.sellFirst" : null;
    case "redeem":
      return !d.pawned ? "why.notPawned" : p.cash < redeemCost(s) ? "why.noCash" : null;
  }
}

// ---------- internals: they change a draft that the actions below have copied ----------

export const copy = (g: Game): Game => {
  const deeds: Record<string, Deed> = {};
  for (const k in g.deeds) deeds[k] = { ...g.deeds[k] };
  return {
    ...g,
    deeds,
    players: g.players.map((p) => ({ ...p })),
    notices: { ...g.notices },
    calendar: [...g.calendar],
    debt: g.debt && { ...g.debt },
    legs: g.legs.map((l) => ({ ...l, path: [...l.path] })),
    log: [...g.log],
  };
};
const say = (d: Game, k: string, p?: Line["p"]) => {
  d.log.push(p ? { k, p } : { k });
  if (d.log.length > 80) d.log.splice(0, d.log.length - 80);
};
/** Money from one side to the other; null is the bank. The only place where cash changes. */
function move(d: Game, from: Player | null, to: Player | null, amount: number) {
  if (from) from.cash -= amount;
  else d.bank -= amount;
  if (to) to.cash += amount;
  else d.bank += amount;
}
const pour = (p: Player, n: number) => {
  p.tea = Math.max(0, Math.min(RULES.maxTea, p.tea + n));
};

function sellHouse(d: Game, p: Player, s: Town) {
  const value = saleValue(s, d.deeds[s.id].level);
  d.deeds[s.id].level -= 1;
  move(d, null, p, value);
  return value;
}
function pawn(d: Game, p: Player, s: { id: string; price: number }) {
  d.deeds[s.id].pawned = true;
  move(d, null, p, pawnValue(s));
  return pawnValue(s);
}
/** The least painful way to raise cash: pawn lone deeds, then family deeds without houses, then sell houses. */
function raise(d: Game, p: Player, amount: number) {
  let raised = 0;
  while (p.cash < amount) {
    const mine = deedsOf(d, p.id);
    const bare = mine
      .filter((s) => !d.deeds[s.id].pawned && d.deeds[s.id].level === 0)
      .map((s) => ({ s, bond: s.kind === "town" ? (familyBuilt(d, s) ? 3 : familyCount(d, p.id, s)) : 1 }))
      .sort((a, b) => a.bond - b.bond || a.s.price - b.s.price);
    if (bare.length) {
      raised += pawn(d, p, bare[0].s);
      continue;
    }
    const built = mine.filter((s): s is Town => s.kind === "town" && d.deeds[s.id].level > 0).sort((a, b) => a.price - b.price);
    if (!built.length) break;
    raised += sellHouse(d, p, built[0]);
  }
  if (raised) say(d, "raised", { name: p.name, amount: raised });
}

function goOut(d: Game, p: Player, debt: Debt) {
  raise(d, p, Infinity); // everything becomes cash
  const heirs = debt.to.map((id) => playerById(d, id)!).filter((q) => !q.out);
  const share = heirs.length ? Math.floor(p.cash / heirs.length) : 0;
  for (const h of heirs) move(d, p, h, share);
  move(d, p, null, p.cash);
  for (const s of deedsOf(d, p.id)) d.deeds[s.id] = heirs.length === 1 ? { owner: heirs[0].id, level: 0, pawned: true } : { owner: null, level: 0, pawned: false };
  p.out = true;
  p.tea = 0;
  say(d, heirs.length === 1 ? "outTo" : "out", { name: p.name, other: heirs[0]?.name ?? "" });
  if (inPlay(d).length === 1) finishGame(d);
}

/** `amount` in all, split evenly when it goes to several people. */
function pay(d: Game, p: Player, debt: Debt) {
  if (debt.to.length) for (const id of debt.to) move(d, p, playerById(d, id)!, debt.amount / debt.to.length);
  else move(d, p, null, debt.amount);
}
function owe(d: Game, p: Player, amount: number, to: string[], why: string, extra: Line["p"] = {}) {
  if (amount <= 0) return;
  const debt: Debt = { amount, to, why };
  if (p.cash < amount) {
    const has = liquid(d, p.id);
    if (has < amount) {
      say(d, "short", { name: p.name, amount, has });
      goOut(d, p, debt);
      return;
    }
    if (p === active(d)) {
      d.debt = debt; // the player decides what to sell or pawn
      say(d, "owes", { name: p.name, amount });
      return;
    }
    raise(d, p, amount);
  }
  pay(d, p, debt);
  say(d, why, { name: p.name, amount, other: to.length === 1 ? playerById(d, to[0])!.name : "", ...extra });
}

const N = STOPS.length;
function walk(d: Game, p: Player, steps: number, by: "foot" | "bus" = "foot") {
  const path: number[] = [];
  const dir = steps < 0 ? -1 : 1;
  for (let i = 0; i < Math.abs(steps); i += 1) {
    p.pos = (p.pos + dir + N) % N;
    path.push(p.pos);
    if (dir > 0 && p.pos === 0) {
      move(d, null, p, RULES.allowance);
      say(d, "allowance", { name: p.name, amount: RULES.allowance });
    }
  }
  d.legs.push({ by, path });
}

function readNotice(d: Game, p: Player) {
  const id = d.notices.order[d.notices.next];
  d.notices.next = (d.notices.next + 1) % d.notices.order.length;
  d.notice = id;
  say(d, "notice", { name: p.name, notice: id });
  const n = noticeById(id);
  const others = inPlay(d).filter((q) => q !== p);
  switch (n.do) {
    case "money":
      if (n.amount > 0) move(d, null, p, n.amount);
      else owe(d, p, -n.amount, [], "paid");
      return;
    case "each":
      if (n.amount > 0) for (const q of others) owe(d, q, n.amount, [p.id], "paidTo");
      else owe(d, p, -n.amount * others.length, others.map((q) => q.id), "treated");
      return;
    case "tea":
      pour(p, n.amount);
      return;
    case "walk":
      walk(d, p, n.steps);
      land(d, p);
      return;
    case "goto":
      walk(d, p, (STOP_INDEX.get(n.stop)! - p.pos + N) % N);
      land(d, p);
      return;
    case "harbour": {
      let k = 1;
      while (STOPS[(p.pos + k) % N].kind !== "harbour") k += 1;
      walk(d, p, k);
      land(d, p);
      return;
    }
    case "rest":
      p.rest = 1;
      return;
    case "roofs": {
      let sum = 0;
      for (const s of deedsOf(d, p.id)) sum += d.deeds[s.id].level === LANDMARK ? n.perLandmark : d.deeds[s.id].level * n.perHouse;
      owe(d, p, sum, [], "paid");
      return;
    }
    case "market":
      nextMarket(d);
      say(d, "marketMoves", { family: d.calendar[0] });
      return;
  }
}

function land(d: Game, p: Player) {
  const s = STOPS[p.pos];
  d.offer = null;
  switch (s.kind) {
    case "town":
    case "harbour": {
      const deed = d.deeds[s.id];
      if (s.kind === "harbour") d.offer = "ferry";
      if (!deed.owner) d.offer = "buy";
      else if (deed.owner !== p.id && !deed.pawned) owe(d, p, rentOf(d, s.id), [deed.owner], "rent", { stop: s.id });
      return;
    }
    case "board":
      readNotice(d, p);
      return;
    case "corner":
      if (s.id === "teagarden") {
        pour(p, RULES.gardenTea);
        say(d, "teagarden", { name: p.name });
      } else if (s.id === "craftsmen") d.offer = "craftsmen";
      else if (s.id === "busstation") d.offer = "bus";
      return;
  }
}

/** What this player could raise at half price at the craftsmen's inn. */
export const craftsmenTargets = (g: Game) => {
  const at: Game = { ...g, stage: "craftsmen" };
  return deedsOf(g, active(g).id).filter((s) => blocked(at, "build", s.id, true) === null);
};

/** What comes next once the stop has had its say. */
function settle(d: Game) {
  if (d.stage === "over") return;
  const p = active(d);
  if (p.out) return passTurn(d);
  if (d.debt) d.stage = "debt";
  else if (d.offer === "buy") d.stage = "buy";
  else if (d.offer === "ferry" && p.cash >= RULES.ferryFare) d.stage = "ferry";
  else if (d.offer === "bus" && p.cash >= RULES.busFare) d.stage = "bus";
  else if (d.offer === "craftsmen" && craftsmenTargets(d).length) d.stage = "craftsmen";
  else d.stage = "end";
}

/** The market packs up and moves on. The week keeps its order, whatever was invited in between. */
function nextMarket(d: Game) {
  const last = d.calendar[d.calendar.length - 1];
  d.calendar = [...d.calendar.slice(1), WEEK[(WEEK.indexOf(last) + 1) % WEEK.length]];
  d.invited = false;
}

function imece(d: Game) {
  const ranked = inPlay(d)
    .map((p) => ({ p, n: worth(d, p.id) }))
    .sort((a, b) => a.n - b.n);
  if (ranked[0].n === ranked[1].n) return; // nobody is behind
  move(d, null, ranked[0].p, RULES.imece);
  pour(ranked[0].p, 1);
  say(d, "imece", { name: ranked[0].p.name, amount: RULES.imece });
}

function passTurn(d: Game) {
  for (;;) {
    let next = d.turn;
    do next = (next + 1) % d.players.length;
    while (d.players[next].out);
    const newDay = next <= d.turn;
    d.turn = next;
    if (newDay) {
      if (d.day >= d.days) return finishGame(d);
      d.day += 1;
      nextMarket(d);
      say(d, "day", { day: d.day, family: d.calendar[0] });
      if (d.day % WEEK.length === 1) imece(d);
    }
    const p = active(d);
    if (p.rest === 0) break;
    p.rest -= 1;
    say(d, "rests", { name: p.name });
  }
  Object.assign(d, { stage: "roll", dice: null, nudge: 0, notice: null, debt: null, offer: null, legs: [] });
  say(d, "turn", { name: active(d).name });
}

function finishGame(d: Game) {
  const left = inPlay(d).map((p) => ({ id: p.id, name: p.name, n: worth(d, p.id) }));
  const best = Math.max(...left.map((p) => p.n));
  const first = left.filter((p) => p.n === best);
  d.winners = first.map((p) => p.id);
  d.stage = "over";
  d.debt = null;
  d.offer = null;
  say(d, left.length === 1 ? "lastOne" : first.length > 1 ? "tie" : "won", { name: first.map((p) => p.name).join(", "), amount: best });
}

// ---------- actions ----------

const act = (g: Game, ok: boolean, fn: (d: Game, p: Player) => void): Game => {
  if (!ok) return g;
  const d = copy(g);
  fn(d, active(d));
  return d;
};

/** The dice fall. Nobody moves yet. */
export const roll = (g: Game, dice: [number, number]) =>
  act(g, g.stage === "roll" && dice.length === 2 && dice.every((n) => Number.isInteger(n) && n >= 1 && n <= 6), (d, p) => {
    d.dice = [dice[0], dice[1]];
    d.stage = "walk";
    say(d, "rolled", { name: p.name, a: dice[0], b: dice[1] });
    if (dice[0] === dice[1] && RULES.doubleTea && p.tea < RULES.maxTea) {
      pour(p, RULES.doubleTea);
      say(d, "doubleTea", { name: p.name });
    }
  });

/** Walk the roll; `nudge` spends a glass of tea for one step more or less. */
export const go = (g: Game, nudge: -1 | 0 | 1 = 0) =>
  act(g, g.stage === "walk" && (nudge === 0 || ((nudge === 1 || nudge === -1) && active(g).tea > 0)), (d, p) => {
    if (nudge) {
      pour(p, -1);
      say(d, nudge > 0 ? "stepMore" : "stepLess", { name: p.name });
    }
    d.nudge = nudge;
    walk(d, p, d.dice![0] + d.dice![1] + nudge);
    land(d, p);
    settle(d);
  });

/** After the deed of a harbour is dealt with, the ferry is still there (unless you have just come by it). */
const ferryStill = (d: Game, p: Player) => (STOPS[p.pos].kind === "harbour" && !d.legs.some((l) => l.by === "ferry") ? "ferry" : null);

export const buy = (g: Game) => {
  const s = STOPS[active(g).pos];
  return act(g, g.stage === "buy" && isDeed(s) && active(g).cash >= s.price, (d, p) => {
    if (!isDeed(s)) return;
    move(d, p, null, s.price);
    d.deeds[s.id].owner = p.id;
    say(d, "bought", { name: p.name, stop: s.id, amount: s.price });
    d.offer = ferryStill(d, p);
    settle(d);
  });
};

/** Turn down what the stop offers. */
export const decline = (g: Game) =>
  act(g, g.stage === "buy" || g.stage === "ferry" || g.stage === "bus" || g.stage === "craftsmen", (d, p) => {
    if (d.stage === "buy") say(d, "passed", { name: p.name, stop: STOPS[p.pos].id });
    d.offer = d.stage === "buy" ? ferryStill(d, p) : null;
    settle(d);
  });

/** Cross to another harbour. The sea does not pass the square, and landing there costs nothing more. */
export const ferry = (g: Game, to: string) =>
  act(g, g.stage === "ferry" && stopAt(to)?.kind === "harbour" && STOP_INDEX.get(to) !== active(g).pos && active(g).cash >= RULES.ferryFare, (d, p) => {
    move(d, p, null, RULES.ferryFare);
    p.pos = STOP_INDEX.get(to)!;
    d.legs.push({ by: "ferry", path: [p.pos] });
    say(d, "ferry", { name: p.name, stop: to, amount: RULES.ferryFare });
    d.offer = d.deeds[to].owner ? null : "buy";
    settle(d);
  });

/** A ticket to any town or harbour, forwards along the road. */
export const bus = (g: Game, to: string) =>
  act(g, g.stage === "bus" && isDeed(stopAt(to)) && active(g).cash >= RULES.busFare, (d, p) => {
    move(d, p, null, RULES.busFare);
    say(d, "bus", { name: p.name, stop: to, amount: RULES.busFare });
    walk(d, p, (STOP_INDEX.get(to)! - p.pos + N) % N, "bus");
    land(d, p);
    settle(d);
  });

/** Build, sell, pawn, redeem. At the craftsmen's inn one building costs half. */
export function work(g: Game, what: Work, id: string): Game {
  const half = g.stage === "craftsmen" && what === "build";
  return act(g, blocked(g, what, id, half) === null, (d, p) => {
    const s = stopAt(id);
    if (!isDeed(s)) return;
    const deed = d.deeds[id];
    let amount = 0;
    if (what === "build" && s.kind === "town") {
      amount = Math.ceil(buildCost(s, deed.level + 1) * (half ? 0.5 : 1));
      move(d, p, null, amount);
      deed.level += 1;
      if (half) d.offer = null;
    } else if (what === "sell" && s.kind === "town") amount = sellHouse(d, p, s);
    else if (what === "pawn") amount = pawn(d, p, s);
    else if (what === "redeem") {
      amount = redeemCost(s);
      move(d, p, null, amount);
      deed.pawned = false;
    }
    say(d, what === "build" && deed.level === LANDMARK ? "landmark" : what, { name: p.name, stop: id, amount });
    if (half) settle(d);
  });
}

/** Pay a standing debt. `help` lets the game choose what to pawn or sell. */
export const payDebt = (g: Game, help = false) =>
  act(g, g.stage === "debt" && !!g.debt && (help || active(g).cash >= g.debt.amount), (d, p) => {
    const debt = d.debt!;
    raise(d, p, debt.amount);
    pay(d, p, debt);
    d.debt = null;
    say(d, "settled", { name: p.name, amount: debt.amount });
    settle(d);
  });

/** Tea for the stallholders: tomorrow's market comes to a family you own a town in. First come, first served. */
export const canInvite = (g: Game, family: Family) =>
  (g.stage === "roll" || g.stage === "end") &&
  !g.invited &&
  g.day < g.days &&
  active(g).tea >= RULES.inviteTea &&
  g.calendar[1] !== family &&
  FAMILY_TOWNS[family].some((t) => g.deeds[t.id].owner === active(g).id);
/** Paid on the spot, for every town of the family in the host's hands (a pawned one counts for nothing). */
export const pitchMoney = (g: Game, id: string, family: Family) => RULES.pitch * FAMILY_TOWNS[family].filter((t) => g.deeds[t.id].owner === id && !g.deeds[t.id].pawned).length;
export const invite = (g: Game, family: Family) =>
  act(g, canInvite(g, family), (d, p) => {
    pour(p, -RULES.inviteTea);
    d.calendar[1] = family;
    d.invited = true;
    const amount = pitchMoney(d, p.id, family);
    move(d, null, p, amount);
    say(d, "invited", { name: p.name, family, amount });
  });

export const endTurn = (g: Game) => act(g, g.stage === "end", passTurn);

export function tradeProblem(g: Game, t: Trade): string | null {
  const from = playerById(g, t.from);
  const to = playerById(g, t.to);
  if (g.stage !== "roll" && g.stage !== "end") return "why.notNow";
  if (!from || !to || from === to || from.out || to.out || from !== active(g)) return "trade.who";
  if (![t.giveCash, t.takeCash].every((n) => Number.isInteger(n) && n >= 0)) return "trade.cash";
  if (t.giveCash > 0 && t.takeCash > 0) return "trade.cash";
  if (!t.giveCash && !t.takeCash && !t.give.length && !t.take.length) return "trade.empty";
  if (new Set([...t.give, ...t.take]).size !== t.give.length + t.take.length) return "trade.twice";
  if (from.cash < t.giveCash || to.cash < t.takeCash) return "trade.short";
  const free = (id: string, who: string) => {
    const s = stopAt(id);
    return isDeed(s) && g.deeds[id].owner === who && (s.kind === "harbour" || !familyBuilt(g, s));
  };
  return t.give.every((id) => free(id, from.id)) && t.take.every((id) => free(id, to.id)) ? null : "trade.built";
}
/** Carry out a trade that both have agreed to. */
export const trade = (g: Game, t: Trade) =>
  act(g, tradeProblem(g, t) === null, (d) => {
    const from = playerById(d, t.from)!;
    const to = playerById(d, t.to)!;
    move(d, from, to, t.giveCash);
    move(d, to, from, t.takeCash);
    for (const id of t.give) d.deeds[id].owner = to.id;
    for (const id of t.take) d.deeds[id].owner = from.id;
    say(d, "traded", { name: from.name, other: to.name });
  });
