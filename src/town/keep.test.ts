import { describe, expect, it } from "vitest";
import { pack, unpack } from "./keep";
import type { Game } from "./rules";
import { playGame } from "./selfplay";

const FIGURES = ["kangal", "frog", "bear", "badger", "orca", "pig", "coil", "tractor"];
/** Games stopped at every step, with the figures of the real table. */
const steps: Game[] = [];
for (let s = 1; s <= 8; s += 1)
  playGame(s, 1 + s > 8 ? 8 : 1 + s, s % 2 ? "short" : "full", undefined, (g) => {
    const d = structuredClone(g);
    d.players.forEach((p, i) => { p.figure = FIGURES[i]; });
    steps.push(d);
  });
const meddle = (fn: (g: Game) => void) => {
  const d = structuredClone(steps[40]);
  fn(d);
  return unpack(pack(d), FIGURES);
};

describe("a kept game", () => {
  it("comes back as it was, from every step of eight whole games", () => {
    for (const g of steps) expect(unpack(pack(g), FIGURES)).toEqual(JSON.parse(JSON.stringify(g)));
  });
  it("is left alone when it is missing, cut off or of another version", () => {
    expect(unpack(null, FIGURES)).toBeNull();
    expect(unpack("", FIGURES)).toBeNull();
    expect(unpack("{}", FIGURES)).toBeNull();
    expect(unpack(pack(steps[40]).slice(0, 900), FIGURES)).toBeNull();
    expect(unpack(pack(steps[40]).replace('"v":1', '"v":0'), FIGURES)).toBeNull();
  });
  it("is refused when it could not stand on the table", () => {
    expect(meddle(() => {})).not.toBeNull();
    expect(meddle((g) => { g.players[0].cash += 500; })).toBeNull();
    expect(meddle((g) => { g.players[0].figure = "dragon"; })).toBeNull();
    expect(meddle((g) => { g.players[1].name = g.players[0].name; })).toBeNull();
    expect(meddle((g) => { g.players[0].pos = 32; })).toBeNull();
    expect(meddle((g) => { g.players[0].tea = 9; })).toBeNull();
    expect(meddle((g) => { g.turn = 7; })).toBeNull();
    expect(meddle((g) => { g.deeds.goreme = { owner: "p9", level: 0, pawned: false }; })).toBeNull();
    expect(meddle((g) => { g.stage = "over"; })).toBeNull();
    expect(meddle((g) => { delete (g.deeds as Record<string, unknown>).bodrum; })).toBeNull();
    expect(meddle((g) => { g.notices.order[0] = g.notices.order[1]; })).toBeNull();
  });
});
