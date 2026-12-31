// Small things that come and go on the table: coins under way, and the flags of the owners.
import { BufferGeometry, Color, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3 } from "three";
import { clay } from "../scene/clay";
import { model } from "../scene/load";
import type { Stage } from "../scene/stage";
import type { Sounds } from "./sound";
import { ease, mix, type Time } from "./time";

const UP = new Vector3(0, 1, 0);
interface Coin { p: Vector3; q: Quaternion; s: number }
const MOST = 72;

/** Money is counted out coin by coin, so that one hears how much it is. */
export class Coins {
  private mesh!: InstancedMesh;
  private size = 1;
  private under = new Set<Coin[]>();
  private stage: Stage;
  private time: Time;
  private sounds: Sounds;
  private calm: () => boolean;
  constructor(stage: Stage, time: Time, sounds: Sounds, calm: () => boolean) {
    this.stage = stage;
    this.time = time;
    this.sounds = sounds;
    this.calm = calm;
  }
  async build() {
    const coin = (await model("coin")).parts.coin;
    this.mesh = new InstancedMesh(coin.geometry, clay(), MOST);
    this.mesh.count = 0;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.size = coin.userData.scale as number;
    this.stage.add(this.mesh);
  }
  clear() {
    this.under.clear();
    this.mesh.count = 0;
  }
  private place() {
    const m = new Matrix4();
    const v = new Vector3();
    let i = 0;
    for (const s of this.under) for (const c of s) if (i < MOST) this.mesh.setMatrixAt(i++, m.compose(c.p, c.q, v.setScalar(Math.max(0.0001, c.s) * this.size)));
    this.mesh.count = i;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  /** From one place on the board to another. `count` follows the coins as they come down, 0 to 1. */
  async pay(from: Vector3, to: Vector3, amount: number, count: (k: number) => void, most = 14) {
    const n = Math.max(3, Math.min(most, Math.round(amount / 22)));
    const coins: Coin[] = Array.from({ length: n }, () => ({ p: from.clone(), q: new Quaternion(), s: 0 }));
    this.under.add(coins);
    const turn = coins.map(() => ({ axis: new Vector3(Math.random() - 0.5, 0.2, Math.random() - 0.5).normalize(), ry: Math.random() * 6, dx: (Math.random() - 0.5) * 0.022, dz: (Math.random() - 0.5) * 0.022 }));
    const quick = this.calm() ? 0.2 : 1;
    const gap = 0.105 * quick;
    const fly = 0.42 * quick;
    const total = gap * (n - 1) + fly;
    // The longer the way, the higher the throw.
    const high = 1.32 + Math.min(1.6, from.distanceTo(to) * 0.12);
    const ry = new Quaternion();
    const probe = new Group();
    probe.position.copy(to);
    this.stage.add(probe);
    let down = 0;
    await this.time.run(total, (k) => {
      const t = k * total;
      coins.forEach((c, i) => {
        const u = Math.max(0, Math.min(1, (t - i * gap) / fly));
        c.s = u > 0 ? Math.min(1, u * 6) : 0;
        c.p.lerpVectors(from, to, u);
        c.p.x += turn[i].dx * u;
        c.p.z += turn[i].dz * u;
        c.p.y = mix(from.y + 0.3, to.y + i * 0.0225, u) + high * 4 * u * (1 - u) * 0.25;
        c.q.setFromAxisAngle(turn[i].axis, (1 - u) * 9).multiply(ry.setFromAxisAngle(UP, turn[i].ry));
        if (u >= 1 && down === i) {
          down += 1;
          this.sounds.play("coin", { gain: 0.62 + 0.3 * (i / n), rate: 0.98 + i * 0.012, pan: this.stage.panOf(probe) * 0.6 });
          count(down / n);
        }
      });
      this.place();
    });
    count(1);
    probe.removeFromParent();
    void this.time.wait(0.8).then(async () => {
      if (!this.under.has(coins)) return;
      this.sounds.play("purse", { gain: 0.5 });
      await this.time.run(0.28, (k) => { for (const c of coins) { c.s = 1 - k; c.p.y += 0.006; } this.place(); }, ease.in);
      this.under.delete(coins);
      this.place();
    });
    await this.time.wait(0.25);
  }
}

export interface Flag { group: Group; cloth: Mesh; open: number; colour: string }
const NX = 10;
const NY = 4;
export class Flags {
  all = new Map<string, Flag>();
  private stage: Stage;
  constructor(stage: Stage) {
    this.stage = stage;
  }
  drop(id: string) {
    const f = this.all.get(id);
    if (!f) return;
    f.group.removeFromParent();
    f.cloth.geometry.dispose();
    this.all.delete(id);
  }
  put(id: string, stop: number, colour: string, open: number): Flag {
    const old = this.all.get(id);
    if (old && old.colour === colour) return Object.assign(old, { open });
    this.drop(id);
    const t = this.stage.towns[stop];
    const group = new Group();
    group.position.copy(t.flag ?? new Vector3(0.5, 0.02, 0.72));
    void model("pole").then((m) => group.add(m.group));
    const geo = new BufferGeometry();
    const n = (NX + 1) * (NY + 1);
    const c = new Color(colour);
    c.convertLinearToSRGB();
    const fill = (v: number[]) => new Float32BufferAttribute(Array.from({ length: n }, () => v).flat(), v.length);
    geo.setAttribute("position", new Float32BufferAttribute(n * 3, 3));
    geo.setAttribute("normal", fill([0, 0, 1]));
    geo.setAttribute("aPaint", fill([c.r, c.g, c.b, 6 / 255]));
    geo.setAttribute("aLight", fill([1, 1, 1, 1]));
    geo.setAttribute("aStands", fill([1, 1, 1, 1]));
    geo.setAttribute("aEdge", fill([0]));
    const idx: number[] = [];
    for (let y = 0; y < NY; y += 1) for (let x = 0; x < NX; x += 1) { const q = y * (NX + 1) + x; idx.push(q, q + NX + 1, q + NX + 2, q, q + NX + 2, q + 1); }
    geo.setIndex(idx);
    const m = clay();
    m.side = 2;
    const cloth = new Mesh(geo, m);
    cloth.castShadow = cloth.receiveShadow = true;
    cloth.frustumCulled = false;
    group.add(cloth);
    t.group.add(group);
    const f = { group, cloth, open, colour };
    this.all.set(id, f);
    this.wave(f, 0, true);
    return f;
  }
  private wave({ cloth, open, group }: Flag, t: number, still: boolean) {
    const a = cloth.geometry.getAttribute("position") as Float32BufferAttribute;
    for (let y = 0; y <= NY; y += 1)
      for (let x = 0; x <= NX; x += 1) {
        const u = x / NX;
        const wave = still ? 0 : Math.sin(u * 5.5 - t * 4.2 + group.id) * 0.022 * u * open;
        // Furled it hangs down along the pole; open it stands off, with a swallow tail.
        const notch = u > 0.72 ? (0.5 - Math.abs(y / NY - 0.5)) * (u - 0.72) * 0.7 : 0;
        a.setXYZ(y * (NX + 1) + x, 0.008 + (0.27 * u - notch * 0.27) * mix(0.12, 1, open), 0.452 - (y / NY) * 0.16 * (1 - 0.12 * u) - (1 - open) * u * 0.16 - u * 0.012, wave);
      }
    a.needsUpdate = true;
    cloth.geometry.computeVertexNormals();
  }
  /** Only the flags on the two sides one can see are worth the trouble. */
  move(t: number, still: boolean, seen: (stop: Group) => boolean) {
    for (const f of this.all.values()) if (f.group.parent && seen(f.group.parent as Group)) this.wave(f, t, still);
  }
}
