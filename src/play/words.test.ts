import { describe, expect, it } from "vitest";
import rules from "../town/rules.ts?raw";
import minds from "../town/minds.ts?raw";
import { NOTICES, STOPS, WEEK } from "../town/board";
import { playGame } from "../town/selfplay";
import { FIGURES } from "./figures";
import { WORDS } from "./words";

const both = Object.entries(WORDS);
/** The same shape in both languages: what one says, the other says too. */
const shape = (x: unknown): unknown => (x && typeof x === "object" ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, shape(v)])) : typeof x);

describe("the words", () => {
  it("say the same things in Turkish and English", () => expect(shape(WORDS.tr)).toEqual(shape(WORDS.en)));
  it.each(both)("%s: every reason the rules can give has a text", (_, w) => {
    const why = [...new Set([...(rules + minds).matchAll(/"((?:why|trade)\.[A-Za-z]+)"/g)].map((m) => m[1]))];
    expect(why.length).toBeGreaterThan(8);
    for (const k of why) expect((w.why as Record<string, string>)[k], k).toBeTruthy();
  });
  it.each(both)("%s: every notice, stop, family and figure has a name", (_, w) => {
    for (const x of NOTICES) expect(JSON.stringify((w.notices as Record<string, unknown>)[x.id]) ?? "", x.id).not.toBe("");
    for (const s of STOPS) expect(w.place(s.id), s.id).toBeTruthy();
    for (const f of WEEK) expect(w.family[f]).toBeTruthy();
    for (const f of FIGURES) expect(w.figures[f]).toBeTruthy();
  });
  it.each(both)("%s: every line of forty whole games can be read out", (_, w) => {
    const seen = new Set<string>();
    for (let s = 1; s <= 40; s += 1)
      playGame(s, 2 + (s % 7), s % 2 ? "full" : "short", undefined, (g) => {
        for (const l of g.log) {
          if (seen.has(l.k)) continue;
          seen.add(l.k);
          const text = w.line(l.k, l.p ?? {});
          expect(text, l.k).toBeTruthy();
          expect(text, l.k).not.toMatch(/undefined|NaN|\[object|^\w+$/);
        }
      });
    expect(seen.size).toBeGreaterThan(25);
  });
});
