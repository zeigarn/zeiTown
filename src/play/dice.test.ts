import { describe, expect, it } from "vitest";
import { reads, throwFor } from "./dice";
import { rngFrom } from "./rng";

describe("the thrown dice", () => {
  it("always show what the rules have drawn", () => {
    const rnd = rngFrom(7);
    for (let a = 1; a <= 6; a += 1)
      for (let b = 1; b <= 6; b += 1) {
        const t = throwFor([a, b], rnd);
        expect(t.poses.map((p) => reads(p[p.length - 1].q))).toEqual([a, b]);
        expect(t.seconds).toBeLessThan(5);
        expect(t.knocks.length).toBeGreaterThan(3);
      }
  });
});
