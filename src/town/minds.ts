// The computer players: one way of judging a position, four temperaments.
import { DEEDS, FAMILY_TOWNS, HARBOURS, STOPS, STOP_INDEX, WEEK, isDeed, stopAt, type Family, type Harbour, type Town } from "./board";
import * as R from "./rules";
import type { Game, Rng, Trade } from "./rules";

export interface Mind {
  /** Cash kept back, as a share of the worst rent within one throw. */
  caution: number;
  /** How much more than its price a deed may be worth. */
  appetite: number;
  /** How readily houses go up. */
  building: number;
  /** Chance per turn to look for a trade, and how little gain is enough. */
  trading: number;
  margin: number;
  /** Will pawn one deed to get another. */
  pawnsToBuy: boolean;
}
export const MINDS: Record<string, Mind> = {
  trader: { caution: 0.5, appetite: 1.15, building: 0.95, trading: 0.9, margin: 0.03, pawnsToBuy: false },
  builder: { caution: 0.35, appetite: 1.05, building: 1.3, trading: 0.5, margin: 0.08, pawnsToBuy: false },
  careful: { caution: 0.95, appetite: 1, building: 0.8, trading: 0.35, margin: 0.15, pawnsToBuy: false },
  daring: { caution: 0.1, appetite: 1.35, building: 1.15, trading: 0.6, margin: 0.06, pawnsToBuy: true },
};
const mindOf = (g: Game, id: string) => MINDS[R.playerById(g, id)?.mind ?? ""] ?? MINDS.builder;
const N = STOPS.length;

const daysLeft = (g: Game) => g.days - g.day + 1;
/** How often each rival will still land on a given stop: one landing a day, a few more by notice, bus and ferry. */
const visitsLeft = (g: Game) => (daysLeft(g) * 1.15) / N;
const rivals = (g: Game) => R.inPlay(g).length - 1;

/** What a deed is worth in this player's hands, family bonds included. */
export function deedValue(g: Game, id: string, who: string): number {
  const s = stopAt(id);
  if (!isDeed(s)) return 0;
  const life = Math.min(1, daysLeft(g) / 18);
  let v: number = s.price;
  if (s.kind === "harbour") {
    const n = HARBOURS.filter((h) => g.deeds[h.id].owner === who && h.id !== id).length;
    v += (R.RULES.harbourRent[n] * (n + 1) - (n ? R.RULES.harbourRent[n - 1] * n : 0)) * visitsLeft(g) * rivals(g);
  } else {
    const n = FAMILY_TOWNS[s.family].filter((t) => g.deeds[t.id].owner === who && t.id !== id).length;
    v += s.price * [0.05, 0.75, 1.25][n] * life * (rivals(g) > 1 ? 1 : 0.8);
  }
  return g.deeds[id].pawned ? v - R.redeemCost(s) : v;
}
const threat = (g: Game, who: string, from: number) => {
  let worst = 40;
  for (let k = 2; k <= 12; k += 1) {
    const s = STOPS[(from + k) % N];
    if (isDeed(s) && g.deeds[s.id].owner !== who) worst = Math.max(worst, R.rentOf(g, s.id));
  }
  return worst;
};
const reserve = (g: Game, who: string) => threat(g, who, R.playerById(g, who)!.pos) * mindOf(g, who).caution;

/** What it is worth to end up on a stop. */
function landing(g: Game, at: number): number {
  const p = R.active(g);
  const s = STOPS[at];
  const passes = at < p.pos ? R.RULES.allowance : 0;
  if (isDeed(s)) {
    const d = g.deeds[s.id];
    if (!d.owner) return passes + (p.cash >= s.price ? Math.max(0, deedValue(g, s.id, p.id) - s.price) * 0.7 + 10 : 0);
    return passes + (d.owner === p.id ? 0 : -R.rentOf(g, s.id));
  }
  if (s.kind === "board") return passes + 15;
  const inn = s.id === "craftsmen" && R.craftsmenTargets(g).length > 0;
  return passes + { square: 0, teagarden: 45, craftsmen: inn ? 60 : 5, busstation: 50 }[s.id];
}
const standingAt = (g: Game, pos: number, spent = 0): Game => ({
  ...g,
  players: g.players.map((q, i) => (i === g.turn ? { ...q, pos, cash: q.cash - spent } : q)),
});

function buildTarget(g: Game, half: boolean): string | null {
  const p = R.active(g);
  const m = mindOf(g, p.id);
  let best: string | null = null;
  let score = 0;
  for (const s of R.deedsOf(g, p.id)) {
    if (s.kind !== "town" || R.blocked(g, "build", s.id, half)) continue;
    const level = g.deeds[s.id].level;
    const cost = R.buildCost(s, level + 1) * (half ? 0.5 : 1);
    if (p.cash - cost < reserve(g, p.id)) continue;
    const gain = R.rentOf(g, s.id, level + 1, false) - R.rentOf(g, s.id, level, false);
    // The market doubles the rent on its day: how many days until it is here?
    const wait = g.calendar.indexOf(s.family);
    const market = wait >= 0 && wait <= g.days - g.day ? (rivals(g) / N) * (wait <= 1 ? 1.4 : 0.8) : 0;
    // Houses keep their price in the final count, so what matters is what they bring on top.
    const v = ((gain * (visitsLeft(g) * rivals(g) + market)) / cost) * m.building;
    if (v > score) {
      score = v;
      best = s.id;
    }
  }
  return score > (half ? 0.02 : 0.07) ? best : null;
}

/** The family worth a glass of tea: for its rents, or to keep the market away from somebody else's. */
function invitation(g: Game): Family | null {
  const p = R.active(g);
  const on = (f: Family) => {
    let n = 0;
    for (const t of FAMILY_TOWNS[f]) {
      const o = g.deeds[t.id].owner;
      if (o) n += (R.rentOf(g, t.id, undefined, false) * (o === p.id ? rivals(g) : -1) * 1.15) / N;
    }
    return n;
  };
  const planned = on(g.calendar[1]);
  let best: Family | null = null;
  // Measured by simulation: a glass kept for the road is worth about this much, and more when it is the last one.
  let v = 140 + (p.tea > 1 ? 0 : threat(g, p.id, p.pos) * 0.2);
  for (const f of WEEK)
    if (R.canInvite(g, f)) {
      const n = on(f) - planned + R.pitchMoney(g, p.id, f);
      if (n > v) {
        v = n;
        best = f;
      }
    }
  return best;
}

/** What `who` gains by a trade, less a part of what it gives the other side. */
export function tradeGain(g: Game, t: Trade, who: string): number {
  const rival = t.from === who ? t.to : t.from;
  const cash = t.from === who ? t.takeCash - t.giveCash : t.giveCash - t.takeCash;
  const after = R.copy(g);
  for (const id of t.give) after.deeds[id].owner = t.to;
  for (const id of t.take) after.deeds[id].owner = t.from;
  const hold = (q: Game, id: string) => R.deedsOf(q, id).reduce((n, s) => n + deedValue(q, s.id, id), 0);
  const mine = hold(after, who) - hold(g, who) + cash;
  const theirs = hold(after, rival) - hold(g, rival) - cash;
  return mine - Math.max(0, theirs) * (0.15 + 0.15 / rivals(g));
}
const priceOf = (ids: string[]) => ids.reduce((n, id) => n + (stopAt(id) as Town | Harbour).price, 0);

export const accepts = (g: Game, t: Trade): boolean =>
  R.playerById(g, t.to)!.cash - t.takeCash >= reserve(g, t.to) * 0.5 && tradeGain(g, t, t.to) >= priceOf([...t.give, ...t.take]) * mindOf(g, t.to).margin;

/** The best trade this player would put to somebody, if any. */
export function findTrade(g: Game): Trade | null {
  const p = R.active(g);
  const m = mindOf(g, p.id);
  const loose = (id: string) => R.deedsOf(g, id).filter((s) => s.kind === "harbour" || !R.familyBuilt(g, s));
  const mine = loose(p.id);
  const wanted = (s: Town | Harbour) => (s.kind === "town" ? FAMILY_TOWNS[s.family] : HARBOURS).some((t) => g.deeds[t.id].owner === p.id);
  let best: Trade | null = null;
  let score = 0;
  for (const q of R.inPlay(g)) {
    if (q === p) continue;
    for (const take of loose(q.id).filter(wanted))
      for (const give of [null, ...mine]) {
        if (give?.kind === "town" && take.kind === "town" && give.family === take.family) continue;
        const base: Trade = { from: p.id, to: q.id, give: give ? [give.id] : [], take: [take.id], giveCash: 0, takeCash: 0 };
        const size = take.price + (give?.price ?? 0);
        // Offer just enough for the other side to agree.
        const lack = size * mindOf(g, q.id).margin + 8 - tradeGain(g, base, q.id);
        const cash = Math.ceil(Math.abs(lack) / 10) * 10;
        const t: Trade = lack > 0 ? { ...base, giveCash: cash } : { ...base, takeCash: Math.max(0, Math.min(cash - 20, q.cash - 100)) };
        if (t.giveCash > p.cash - reserve(g, p.id) * 0.5 || R.tradeProblem(g, t)) continue;
        const gain = tradeGain(g, t, p.id);
        if (gain > score && gain > size * m.margin) {
          score = gain;
          best = t;
        }
      }
  }
  return best;
}

export type Move =
  | { do: "roll" | "buy" | "decline" | "end" }
  | { do: "payDebt"; /** The game chooses what to sell and pawn. */ help: boolean }
  | { do: "invite"; family: Family }
  | { do: "go"; nudge: -1 | 0 | 1 }
  | { do: "ferry" | "bus"; to: string }
  | { do: "work"; what: R.Work; id: string }
  | { do: "offer"; trade: Trade };

/** The next move of the player whose turn it is. `asked` counts trades already put forward this turn. */
export function think(g: Game, rng: Rng, asked = 0): Move {
  const p = R.active(g);
  const m = mindOf(g, p.id);
  switch (g.stage) {
    case "roll":
      return { do: "roll" };
    case "walk": {
      const total = g.dice![0] + g.dice![1];
      const at = (n: number) => landing(g, (p.pos + total + n) % N);
      const glass = p.tea > 2 ? 25 : 45; // a glass is worth more when there are few
      let nudge: -1 | 0 | 1 = 0;
      let v = at(0);
      if (p.tea > 0)
        for (const n of [-1, 1] as const)
          if (at(n) - glass > v) {
            v = at(n) - glass;
            nudge = n;
          }
      return { do: "go", nudge };
    }
    case "buy": {
      const s = STOPS[p.pos] as Town | Harbour;
      const v = deedValue(g, s.id, p.id) * m.appetite;
      if (p.cash >= s.price) return { do: p.cash - s.price >= reserve(g, p.id) || v > s.price * 1.6 ? "buy" : "decline" };
      if (m.pawnsToBuy && v > s.price * 1.3) {
        const spare = R.deedsOf(g, p.id).filter((q) => !R.blocked(g, "pawn", q.id) && !(q.kind === "town" && R.familyCount(g, p.id, q) > 1));
        if (p.cash + spare.reduce((n, q) => n + R.pawnValue(q), 0) >= s.price) return { do: "work", what: "pawn", id: spare[0].id };
      }
      return { do: "decline" };
    }
    case "ferry": {
      const ahead = (pos: number) => {
        const h = standingAt(g, pos, R.RULES.ferryFare);
        let n = 0;
        for (let k = 2; k <= 12; k += 1) n += (landing(h, (pos + k) % N) * (6 - Math.abs(7 - k))) / 36;
        return n;
      };
      const here = ahead(p.pos);
      let best: string | null = null;
      let v = 10;
      for (const h of HARBOURS) {
        const i = STOP_INDEX.get(h.id)!;
        if (i === p.pos) continue;
        // Every stop nearer to the square is a part of the next allowance.
        const lap = ((i - p.pos) / N) * R.RULES.allowance;
        const deed = !g.deeds[h.id].owner && p.cash > h.price + R.RULES.ferryFare ? (deedValue(g, h.id, p.id) - h.price) * 0.6 : 0;
        const gain = ahead(i) - here + deed + lap - R.RULES.ferryFare;
        if (gain > v) {
          v = gain;
          best = h.id;
        }
      }
      return best ? { do: "ferry", to: best } : { do: "decline" };
    }
    case "bus": {
      const after = standingAt(g, p.pos, R.RULES.busFare);
      let best: string | null = null;
      let v = R.RULES.busFare + 15;
      for (const s of DEEDS) {
        const n = landing(after, STOP_INDEX.get(s.id)!);
        if (n > v) {
          v = n;
          best = s.id;
        }
      }
      return best ? { do: "bus", to: best } : { do: "decline" };
    }
    case "craftsmen": {
      const id = buildTarget(g, true);
      return id ? { do: "work", what: "build", id } : { do: "decline" };
    }
    case "debt":
      return { do: "payDebt", help: true };
    case "end": {
      const id = buildTarget(g, false);
      if (id) return { do: "work", what: "build", id };
      if (g.day < g.days - 3) {
        const back = R.deedsOf(g, p.id)
          .filter((s) => !R.blocked(g, "redeem", s.id) && p.cash - R.redeemCost(s) > reserve(g, p.id) + 60)
          .sort((a, b) => b.price - a.price)[0];
        if (back) return { do: "work", what: "redeem", id: back.id };
      }
      const family = invitation(g);
      if (family) return { do: "invite", family };
      if (asked === 0 && rng() < m.trading) {
        const trade = findTrade(g);
        if (trade) return { do: "offer", trade };
      }
      return { do: "end" };
    }
    default:
      return { do: "end" };
  }
}

export function play(g: Game, m: Move, rng: Rng): Game {
  switch (m.do) {
    case "roll": return R.roll(g, R.throwDice(rng));
    case "go": return R.go(g, m.nudge);
    case "buy": return R.buy(g);
    case "decline": return R.decline(g);
    case "ferry": return R.ferry(g, m.to);
    case "bus": return R.bus(g, m.to);
    case "work": return R.work(g, m.what, m.id);
    case "payDebt": return R.payDebt(g, m.help);
    case "invite": return R.invite(g, m.family);
    case "offer": return accepts(g, m.trade) ? R.trade(g, m.trade) : g;
    case "end": return R.endTurn(g);
  }
}
