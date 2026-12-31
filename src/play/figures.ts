// The figures. Each has its own weight and its own way of getting on: the kangal is light wood and trots,
// setting down one edge of its foot and then the other; the frog is a lump of glazed clay, gathers itself and leaps.
import { Color, Group, Mesh, Vector3, Vector4 } from "three";
import { clay } from "../scene/clay";
import { model } from "../scene/load";
import type { Stage } from "../scene/stage";
import type { Sounds } from "./sound";
import { ease, mix, type Time } from "./time";

export const FIGURES = ["kangal", "frog", "bear", "badger", "orca", "pig", "coil", "tractor"] as const;
export type FigureId = (typeof FIGURES)[number];
export const COLOURS: Record<FigureId, string> = { kangal: "#a5301f", frog: "#d9981e", bear: "#1f5fa8", badger: "#e6dcc6", orca: "#1f8f86", pig: "#c65a86", coil: "#6c4aa0", tractor: "#4f8a34" };
export const SCALE = 0.42;
export type Mood = "pay" | "win" | "proud" | "sad";

export class Figure {
  group = new Group();
  /** Tilts and squashes about the foot. */
  body = new Group();
  private parts: Record<string, Mesh> = {};
  private stand!: Mesh;
  private phase = Math.random() * 9;
  private wag = 0.5;
  private droop = 0;
  private look = 0;
  private lookGoal = 0;
  private nextLook = 2;
  private busy = 0;
  heading = 0;
  id: FigureId;
  private stage: Stage;
  private time: Time;
  private sounds: Sounds;
  private calm: () => boolean;
  constructor(id: FigureId, stage: Stage, time: Time, sounds: Sounds, calm: () => boolean) {
    this.id = id;
    this.stage = stage;
    this.time = time;
    this.sounds = sounds;
    this.calm = calm;
  }
  async build() {
    const [f, s] = await Promise.all([model(this.id), model("stand", clay())]);
    const c = new Color(COLOURS[this.id]);
    s.material.u.uTint.value = new Vector4(c.r, c.g, c.b, 1);
    this.stand = s.parts.body;
    this.body.add(this.stand);
    for (const [k, m] of Object.entries(f.parts)) {
      m.position.y += 0.064;
      this.parts[k] = m;
      this.body.add(m);
    }
    this.group.add(this.body);
    this.group.scale.setScalar(SCALE);
    this.stage.add(this.group);
    this.stage.ticks.push((dt, t) => this.breathe(dt, t));
    return this;
  }
  private breathe(dt: number, t: number) {
    const s = this.phase + t;
    this.nextLook -= dt;
    if (this.nextLook < 0) {
      this.nextLook = 1.6 + Math.random() * 3.4;
      this.lookGoal = Math.random() < 0.4 ? 0 : (Math.random() - 0.5) * 1.1;
    }
    const q = 1 - Math.exp(-dt * 7);
    this.look += (this.lookGoal - this.look) * q;
    if (this.id === "kangal") {
      this.parts.head.rotation.set(0.05 * Math.sin(s * 1.1) + this.droop * 0.55, this.look, this.look * 0.12);
      this.parts.tail.rotation.set(-this.droop * 0.7, 0, 0.42 * this.wag * Math.sin(s * (5 + this.wag * 9)));
    } else if (!this.busy) {
      // It only breathes, and sometimes gulps.
      const b = Math.sin(s * 1.9) * 0.012 + Math.max(0, Math.sin(s * 0.7) - 0.96) * 0.6;
      this.parts.body.scale.set(1 + b * 0.8, 1 - this.droop * 0.12 + b * 0.5, 1 + b * 0.8);
      this.parts.body.rotation.y = this.look * 0.2;
    }
  }
  /** Position on the board without any walking. */
  put(p: Vector3, heading: number) {
    this.group.position.copy(p);
    this.heading = heading;
    this.group.rotation.y = heading;
  }
  private pan = () => this.stage.panOf(this.group);
  async turn(to: number, dur = 0.3) {
    const from = this.heading;
    let d = (to - from) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    if (Math.abs(d) < 0.02) return;
    this.heading = to;
    await this.time.run(dur, (k) => {
      this.group.rotation.y = from + d * k;
      this.body.rotation.z = Math.sin(k * Math.PI) * 0.06 * Math.sign(d);
    }, ease.soft);
    this.sounds.play(this.id === "frog" ? "tile" : "wood", { gain: 0.32, rate: 1.25, pan: this.pan() });
  }
  /** One stop further. `last`: it stays here. */
  async step(to: Vector3, n: number, last: boolean) {
    const from = this.group.position.clone();
    const heading = Math.atan2(to.x - from.x, to.z - from.z);
    if (this.calm()) {
      await this.time.wait(0.12);
      this.put(to, heading);
      this.sounds.play("wood", { gain: 0.6, pan: this.pan() });
      return;
    }
    await this.turn(heading, 0.16);
    this.busy += 1;
    const g = this.group;
    const b = this.body;
    if (this.id === "kangal") {
      const lean = n % 2 ? 1 : -1;
      await this.time.run(0.33, (k) => {
        const e = ease.soft(k);
        g.position.lerpVectors(from, to, e);
        g.position.y = from.y + 0.2 * Math.sin(Math.PI * k ** 0.85);
        b.rotation.set(0.16 * Math.sin(k * Math.PI * 2 - 0.5) * (1 - k * 0.5), 0, lean * 0.17 * Math.sin(k * Math.PI * 0.94));
        this.parts.head.rotation.x -= 0.18 * Math.sin(k * Math.PI);
      });
      g.position.copy(to);
      this.sounds.play("wood", { gain: last ? 1 : 0.72, rate: 1.06 + (n % 2) * 0.05, pan: this.pan() });
      this.sounds.play("tile", { gain: 0.5, rate: 1.15, pan: this.pan() });
      const tilt = b.rotation.z;
      // The foot comes down on its edge and rocks flat.
      const settle = this.time.run(last ? 0.36 : 0.07, (k) => { b.rotation.x = 0; b.rotation.z = (tilt * 0.8 + lean * 0.05) * Math.cos(k * Math.PI * (last ? 3.5 : 0.5)) * (1 - k); });
      if (last) this.sounds.play("wood", { gain: 0.22, rate: 1.4, delay: 0.09, pan: this.pan() });
      await settle;
    } else {
      const m = this.parts.body;
      await this.time.run(0.17, (k) => { m.scale.set(1 + 0.1 * k, 1 - 0.2 * k, 1 + 0.1 * k); }, ease.out);
      this.sounds.play("slip", { gain: 0.12, rate: 1.6, pan: this.pan() });
      await this.time.run(0.36, (k) => {
        g.position.lerpVectors(from, to, k);
        g.position.y = from.y + 0.52 * 4 * k * (1 - k);
        const s = Math.sin(Math.min(1, k * 1.6) * Math.PI);
        m.scale.set(1 - 0.06 * s, 1 + 0.16 * s - 0.2 * Math.max(0, 0.2 - k) * 5, 1 + 0.06 * s);
        b.rotation.x = mix(-0.42, 0.34, k) * Math.sin(k * Math.PI) ** 0.5;
      });
      g.position.copy(to);
      b.rotation.x = 0;
      this.sounds.play("tile", { gain: last ? 1.5 : 1.15, rate: 0.82, pan: this.pan() });
      this.sounds.play("felt", { gain: 0.5, rate: 0.8, pan: this.pan() });
      this.stage.nudge(0.012);
      await this.time.run(last ? 0.42 : 0.13, (k) => { const s = Math.exp(-4 * k) * Math.cos(k * (last ? 15 : 7)) * (1 - k); m.scale.set(1 + 0.12 * s, 1 - 0.2 * s, 1 + 0.12 * s); });
    }
    this.busy -= 1;
  }
  async feel(mood: Mood) {
    const g = this.group;
    const y = g.position.y;
    this.lookGoal = 0;
    this.nextLook = 2.4;
    if (mood === "win" || mood === "proud") {
      this.wag = 1.7;
      if (!this.calm())
        for (let i = 0; i < (mood === "proud" ? 2 : 1); i += 1) {
          await this.time.run(0.26, (k) => { g.position.y = y + 0.13 * 4 * k * (1 - k); this.body.rotation.x = -0.14 * Math.sin(k * Math.PI); });
          this.sounds.play(this.id === "frog" ? "tile" : "wood", { gain: 0.5, rate: 1.1, pan: this.pan() });
          await this.time.wait(0.05);
        }
      g.position.y = y;
      await this.time.wait(0.9);
      this.wag = 0.5;
    } else {
      this.wag = 0.05;
      await this.time.run(0.3, (k) => { this.droop = k; }, ease.out);
      await this.time.wait(1);
      await this.time.run(0.6, (k) => { this.droop = 1 - k; }, ease.soft);
      this.wag = 0.5;
    }
  }
}
