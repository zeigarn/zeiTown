import { describe, expect, it } from "vitest";
import * as R from "../town/rules";
import { think, play } from "../town/minds";
import { rngFrom } from "./rng";
import { THROWS, midGame } from "./setup";
import { WORDS } from "./words";
import { STOPS } from "../town/board";

const sum = (g: R.Game) => g.bank + g.players.reduce((n, p) => n + p.cash, 0);
describe("the slice", () => {
  it("lets the visitor buy Göreme and be paid there", () => {
    let g = midGame(WORDS.en);
    expect(sum(g)).toBe(0);
    g = R.go(R.roll(g, THROWS[0]));
    expect(STOPS[g.players[0].pos].id).toBe("goreme");
    g = R.work(R.buy(g), "build", "goreme");
    expect(g.deeds.goreme).toMatchObject({ owner: "p1", level: 1 });
    g = R.endTurn(g);
    const before = g.players[0].cash;
    g = R.roll(g, THROWS[1]);
    const m = think(g, rngFrom(1));
    g = play(g, m, rngFrom(1));
    expect(STOPS[g.players[1].pos].id).toBe("goreme");
    expect(g.players[0].cash).toBe(before + 190); // one house, on market day
    expect(sum(g)).toBe(0);
  });
  it("has words for everything in both languages", () => {
    for (const w of [WORDS.en, WORDS.tr]) {
      for (const s of STOPS) expect(w.place(s.id)).toBeTruthy();
      for (const k of ["turn", "rolled", "arrived", "paid", "bought", "built", "landmark", "sold", "tea", "invited", "market", "sliceOver"]) {
        const line = w.line(k, { name: "A", other: "B", a: 1, b: 2, stop: "goreme", amount: 5, level: 1, count: 2, family: "rock" });
        expect(line, `${w.lang} ${k}`).toBeTruthy();
        expect(line).not.toMatch(/undefined|NaN/);
      }
    }
  });
});
