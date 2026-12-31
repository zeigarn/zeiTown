// One pair of eyes over the table. They lean in and sit back; they never cut.
import { Vector3 } from "three";
import type { Stage } from "../scene/stage";

export interface Pose {
  at: Vector3;
  dist: number;
  /** Round the table and above it, in degrees. */
  az: number;
  el: number;
  /** Where the picture's middle goes, as a share of the window: makes room for a card. */
  right?: number;
  up?: number;
  blur?: number;
  /** Sharp this much behind (or before) the middle. */
  deep?: number;
}
const RAD = Math.PI / 180;
export class Camera {
  private now = { at: new Vector3(0, 0, 6), dist: 12, az: 0, el: 30, right: 0, up: 0, blur: 2.6, deep: -0.2 };
  goal: Pose = { at: new Vector3(0, 0, 6), dist: 12, az: 0, el: 30 };
  /** Seconds it takes to get most of the way. */
  pace = 0.5;
  pointer = { x: 0, y: 0 };
  private drift = { x: 0, y: 0 };
  spin = 0;
  /** Turned by hand, on top of where the game looks. */
  swing = 0;
  /** Hurries along with the clock. */
  rate = 1;
  /** Something that rides: the eyes stay on it, however the board turns meanwhile. */
  follow: { position: Vector3 } | null = null;
  private held = 0;
  private spun = 0;
  private speed = { at: new Vector3(), dist: 0, az: 0, el: 0, right: 0, up: 0, blur: 0, deep: 0, spin: 0 };
  private stage: Stage;
  private calm: () => boolean;
  constructor(stage: Stage, calm: () => boolean) {
    this.stage = stage;
    this.calm = calm;
    stage.ticks.push((dt, t) => this.move(dt, t));
  }
  jump() {
    Object.assign(this.now, { right: 0, up: 0, blur: 2.6, deep: -0.2, ...this.goal, at: this.goal.at.clone() });
    this.spun = this.spin;
  }
  /** Turn a point on the board to where it lies once the board has finished turning. */
  onTable = (p: Vector3) => p.clone().applyAxisAngle(new Vector3(0, 1, 0), this.spin);
  private spring(x: number, v: number, to: number, dt: number): [number, number] {
    // Critically damped, solved exactly, so it is the same at any frame rate.
    const w = 2 / this.pace;
    const d = x - to;
    const k = (v + w * d) * dt;
    const e = Math.exp(-w * dt);
    return [to + (d + k) * e, (v - w * k) * e];
  }
  private move(dt: number, t: number) {
    dt *= this.rate;
    const g = { right: 0, up: 0, blur: 2.6, deep: -0.2, ...this.goal };
    const n = this.now;
    const s = this.speed;
    for (const k of ["dist", "az", "el", "right", "up", "blur", "deep"] as const) [n[k], s[k]] = this.spring(n[k], s[k], g[k], dt);
    for (const k of ["x", "y", "z"] as const) [n.at[k], s.at[k]] = this.spring(n.at[k], s.at[k], g.at[k], dt);
    [this.spun, s.spin] = this.spring(this.spun, s.spin, this.spin + this.swing, dt);
    if (Math.abs(this.spun - this.stage.turntable.rotation.y) > 1e-5) this.stage.restless();
    this.stage.turntable.rotation.y = this.spun;
    this.held = this.follow ? Math.min(1, this.held + dt / 0.6) : 0;
    if (this.follow) {
      const p = this.follow.position.clone().applyAxisAngle(new Vector3(0, 1, 0), this.spun);
      n.at.lerp(p.setY(p.y + 0.2), 1 - Math.exp(-dt * (1 + 32 * this.held ** 2)));
      s.at.set(0, 0, 0);
    }
    const q = 1 - Math.exp(-dt * 3);
    this.drift.x += (this.pointer.x - this.drift.x) * q;
    this.drift.y += (this.pointer.y - this.drift.y) * q;
    const still = this.calm();
    const az = (n.az + (still ? 0 : this.drift.x * 3.2 + Math.sin(t * 0.21) * 0.7)) * RAD;
    const el = (n.el + (still ? 0 : -this.drift.y * 1.6 + Math.sin(t * 0.17 + 1) * 0.4)) * RAD;
    const cam = this.stage.camera;
    cam.position.set(n.at.x + Math.sin(az) * Math.cos(el) * n.dist, n.at.y + Math.sin(el) * n.dist, n.at.z + Math.cos(az) * Math.cos(el) * n.dist);
    if (this.stage.shake > 0.0002 && !still) {
      cam.position.y += Math.sin(t * 95) * this.stage.shake;
      this.stage.shake *= Math.exp(-dt * 13);
    }
    cam.lookAt(n.at);
    const { x: w, y: h } = this.stage.size;
    cam.setViewOffset(w, h, -n.right * w, n.up * h, w, h);
    this.stage.lens.focus = n.dist + n.deep;
    this.stage.lens.blur = n.blur;
  }
}
