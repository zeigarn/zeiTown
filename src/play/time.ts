// Everything that moves is moved by the stage's own clock, so a slow machine, a recording and reduced motion
// all see the same thing happen.
import type { Stage } from "../scene/stage";

export type Ease = (t: number) => number;
export const ease = {
  line: (t: number) => t,
  in: (t: number) => t * t * t,
  out: (t: number) => 1 - (1 - t) ** 3,
  both: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2),
  soft: (t: number) => t * t * (3 - 2 * t),
};
interface Job { t: number; dur: number; f: (k: number) => void; done: () => void }
export class Time {
  private jobs: Job[] = [];
  /** Above 1 everything hurries: a visitor who has seen it wants to get on. */
  rate = 1;
  paused = false;
  constructor(stage: Stage) {
    stage.ticks.push((dt) => {
      if (this.paused) return;
      const now = this.jobs;
      if (now.length) stage.restless(1);
      this.jobs = [];
      for (const j of now) {
        j.t += dt * this.rate;
        const k = j.dur <= 0 ? 1 : Math.min(1, j.t / j.dur);
        j.f(k);
        if (k < 1) this.jobs.push(j);
        else j.done();
      }
    });
  }
  run(dur: number, f: (k: number) => void, e: Ease = ease.line): Promise<void> {
    return new Promise((done) => this.jobs.push({ t: 0, dur, f: (k) => f(e(k)), done }));
  }
  /** Whatever is under way is dropped where it is; nobody who waits for it hears of it again. */
  clear() {
    this.jobs = [];
  }
  wait = (s: number) => this.run(s, () => {});
}
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
