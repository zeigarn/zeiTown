import { describe, expect, it } from "vitest";
import { TILES, groupTiles } from "./board";
import * as R from "./rules";
import type { Game } from "./rules";

const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const setup = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `P${i}`, color: "#000", token: "dog" }));
const arrange = (g: Game, fn: (g: Game) => void) => { const d = structuredClone(g); fn(d); return d; };
const own = (g: Game, p: string, ...ids: string[]) => ids.forEach((id) => (g.deeds[id].owner = p));

describe("audit of the rules, 2026-12-31", () => {
  it("forced sale: undeveloped deeds should go before houses", () => {
    let g = arrange(R.newGame(setup(2), seeded(1)), (d) => {
      own(d, "p1", "golcuk", "fethiye", "marmaris", "kalkan", "assos");
      ["golcuk", "fethiye", "marmaris"].forEach((i) => (d.deeds[i].level = 3));
      d.players[0].cash = 100; d.players[0].pos = 0;
    });
    g = R.roll(g, [1, 3]); // tax 200
    expect(["golcuk", "fethiye", "marmaris"].map((i) => g.deeds[i].level)).toEqual([3, 3, 3]);
  });
  it("the log tells what was really paid by a bankrupt", () => {
    let g = arrange(R.newGame(setup(3), seeded(1)), (d) => { own(d, "p2", "avanos", "goreme"); d.deeds.avanos.level = 5; d.players[0].cash = 100; d.players[0].pos = 37; });
    g = R.roll(g, [1, 1]);
    expect(g.log.some((e) => e.k === "rent")).toBe(false);
    const short = g.log.find((e) => e.k === "paidShort")!;
    expect(short.p).toMatchObject({ amount: g.players[1].cash - R.START_CASH, owed: 2000 });
  });
  it("impossible dice are refused", () => {
    const g = R.newGame(setup(2), seeded(1));
    for (const d of [[0, 0], [7, 1], [1.5, 2], [NaN, 1]] as [number, number][]) expect(R.roll(g, d)).toBe(g);
  });
  it("a tie on worth is not given to whoever sits first", () => {
    const g = R.finish(R.newGame(setup(2), seeded(1)));
    expect(g.winner).toBeNull();
  });
  it("a permit held by a player is not drawn again", () => {
    let g = R.newGame(setup(2), seeded(1));
    g = arrange(g, (d) => (d.decks.chest = { order: ["release-permit", "coop-dividend"], next: 0 }));
    g = R.roll(g, [1, 1]); expect(g.players[0].permits).toBe(1);
    g = arrange(g, (d) => { d.players[0].pos = 0; d.stage = "roll"; d.decks.chest.next = 0; });
    g = R.roll(g, [1, 1]); expect(g.players[0].permits).toBe(1);
  });
  it("one player alone, nine players, are refused", () => {
    expect(() => R.newGame(setup(1), seeded(1))).toThrow();
    expect(() => R.newGame(setup(9), seeded(1))).toThrow();
  });
  it("holds its laws over 60 random games: ledger at zero, no debt left standing, no broken group", () => {
    for (let s = 1; s <= 60; s++) {
      const r = seeded(s);
      const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
      let g = R.newGame(setup(2 + (s % 7)), seeded(s * 7));
      for (let k = 0; k < 2500 && g.stage !== "over"; k++) {
        const before = g;
        const p = R.active(g);
        const mine = R.deedsOf(g, p.id);
        const x = r();
        if (x < 0.25 && mine.length) g = R.act(g, pick(["build", "build", "build", "sell", "mortgage", "redeem"] as const), pick(mine).id);
        else if (x < 0.3) {
          const o = pick(R.inPlay(g).filter((q) => q.id !== p.id));
          const theirs = R.deedsOf(g, o.id);
          g = R.trade(g, { from: p.id, to: o.id, giveCash: Math.floor(r() * 200), takeCash: Math.floor(r() * 200), give: mine.length ? [pick(mine).id] : [], take: theirs.length ? [pick(theirs).id] : [] });
        } else if (g.stage === "roll") {
          if (p.jailed && r() < 0.3) g = r() < 0.5 ? R.payToLeave(g) : R.usePermit(g);
          else g = R.roll(g, R.rollDice(r), r);
        } else if (g.stage === "buy") {
          g = r() < 0.9 ? R.buy(g) : R.pass(g);
          if (g.stage === "buy") g = R.pass(g);
        } else g = R.endTurn(g);
        if (g === before) continue;
        const broken: string[] = [];
        if (g.players.reduce((n, q) => n + q.cash, g.bank) !== 0) broken.push("ledger");
        if (g.players.some((q) => q.cash < 0 || !Number.isInteger(q.cash))) broken.push("cash");
        if (g.players[g.turn].out && g.stage !== "over") broken.push("turn of someone out");
        for (const t of TILES) {
          const d = g.deeds[t.id];
          if (!d) continue;
          if (d.level > 0 && d.mortgaged) broken.push(`${t.id} built and mortgaged`);
          if (d.owner && R.playerById(g, d.owner)!.out) broken.push(`${t.id} owned by someone out`);
          if (d.level > 0 && !R.ownsGroup(g, d.owner!, t)) broken.push(`${t.id} built without its group`);
          if (t.type === "property") {
            const levels = groupTiles(t.group!).map((q) => g.deeds[q.id].level);
            if (Math.max(...levels) - Math.min(...levels) > 1) broken.push(`${t.group} uneven`);
          }
        }
        if (broken.length) expect({ seed: s, step: k, broken }).toEqual(null);
      }
    }
  }, 60000);
});
