// A game as text, and back. What comes back may be old, cut off or meddled with, so it is only taken if it could
// really stand on the table.
import { DEEDS, NOTICES, STOPS, WEEK, noticeById } from "./board";
import { MINDS } from "./minds";
import * as R from "./rules";

export const VERSION = 1;
export const pack = (g: R.Game) => JSON.stringify({ v: VERSION, g });

const whole = (x: unknown, min: number, max: number): x is number => Number.isInteger(x) && (x as number) >= min && (x as number) <= max;
const text = (x: unknown, most = 40): x is string => typeof x === "string" && x.length > 0 && x.length <= most;
const STAGES: R.Stage[] = ["roll", "walk", "buy", "ferry", "bus", "craftsmen", "debt", "end", "over"];

export function unpack(raw: string | null, figures: readonly string[]): R.Game | null {
  if (!raw) return null;
  try {
    const { v, g } = JSON.parse(raw) as { v: number; g: R.Game };
    return v === VERSION && stands(g, figures) ? g : null;
  } catch {
    return null;
  }
}
function stands(g: R.Game, figures: readonly string[]): boolean {
  const n = g.players.length;
  if (!whole(n, R.MIN_PLAYERS, R.MAX_PLAYERS) || !["short", "full"].includes(g.length) || !STAGES.includes(g.stage)) return false;
  const ids = g.players.map((p) => p.id);
  if (new Set(ids).size !== n || new Set(g.players.map((p) => p.name)).size !== n || new Set(g.players.map((p) => p.figure)).size !== n) return false;
  for (const p of g.players)
    if (!text(p.id) || !text(p.name) || !figures.includes(p.figure) || (p.mind !== null && !Object.hasOwn(MINDS, p.mind)) || !whole(p.cash, 0, 1e7) || !whole(p.tea, 0, R.RULES.maxTea) || !whole(p.pos, 0, STOPS.length - 1) || !whole(p.rest, 0, 5) || typeof p.out !== "boolean") return false;
  if (!whole(g.turn, 0, n - 1) || !whole(g.days, 7, 100) || !whole(g.day, 1, g.days) || typeof g.invited !== "boolean") return false;
  if (g.bank + g.players.reduce((a, p) => a + p.cash, 0) !== 0) return false;
  if (g.calendar.length !== WEEK.length || !g.calendar.every((f) => WEEK.includes(f))) return false;
  if (Object.keys(g.deeds).length !== DEEDS.length) return false;
  for (const s of DEEDS) {
    const d = g.deeds[s.id];
    if (!d || typeof d.pawned !== "boolean" || !whole(d.level, 0, s.kind === "town" ? R.LANDMARK : 0)) return false;
    if (d.owner === null ? d.level > 0 || d.pawned : !g.players.some((p) => p.id === d.owner && !p.out)) return false;
    if (d.pawned && d.level > 0) return false;
  }
  if (g.dice !== null && !(g.dice.length === 2 && g.dice.every((x) => whole(x, 1, 6)))) return false;
  if (g.stage === "walk" && !g.dice) return false;
  if (![-1, 0, 1].includes(g.nudge)) return false;
  const { order, next } = g.notices;
  if (order.length !== NOTICES.length || new Set(order).size !== order.length || !order.every((x) => noticeById(x)) || !whole(next, 0, order.length - 1)) return false;
  if ((g.stage === "debt") !== (g.debt !== null)) return false;
  if (g.debt && !(whole(g.debt.amount, 1, 1e6) && Array.isArray(g.debt.to) && g.debt.to.every((x) => ids.includes(x)))) return false;
  if ((g.stage === "over") !== g.winners.length > 0 || !g.winners.every((x) => ids.includes(x))) return false;
  if (g.stage !== "over" && g.players[g.turn].out) return false;
  const here = STOPS[g.players[g.turn].pos];
  if (g.stage === "buy" && !(R.isFree(g, here.id))) return false;
  if ((g.stage === "ferry" && here.kind !== "harbour") || (g.stage === "bus" && here.id !== "busstation") || (g.stage === "craftsmen" && here.id !== "craftsmen")) return false;
  if (![null, "buy", "ferry", "bus", "craftsmen"].includes(g.offer)) return false;
  return Array.isArray(g.log) && g.log.every((l) => text(l.k)) && Array.isArray(g.legs) && g.legs.every((l) => Array.isArray(l.path) && l.path.every((i) => whole(i, 0, STOPS.length - 1)));
}
