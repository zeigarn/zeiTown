// The table: takes the moves of a game, asks the rules what comes of them, and then lets it be seen and heard.
// What is shown follows the rules' own log, line by line, so it can never tell a different story than they do.
import { Group, Mesh, Vector2, Vector3, Vector4, Raycaster, Plane } from "three";
import { model, type Model } from "../scene/load";
import { stopAt as placeOf, type Stage } from "../scene/stage";
import { FAMILY_TOWNS, STOPS, STOP_INDEX, isDeed, noticeById, type Family } from "../town/board";
import { accepts, play, think, type Move } from "../town/minds";
import * as R from "../town/rules";
import { Camera, type Pose } from "./camera";
import { DIE, FELT, throwFor } from "./dice";
import { COLOURS, Figure, type FigureId, type Mood } from "./figures";
import { Coins, Flags } from "./props";
import type { Sounds } from "./sound";
import type { Words } from "./words";
import { Time, ease, mix } from "./time";

export interface View {
  game: R.Game | null;
  /** What has been seen so far; it runs a little behind the game while things are still under way. */
  cash: Record<string, number>;
  tea: Record<string, number>;
  turn: number;
  week: Family[];
  day: number;
  busy: boolean;
  /** The last things that happened, for the caption and for screen readers. */
  lines: (R.Line & { n: number })[];
  over: boolean;
  /** The notice on the board, until somebody has read it. */
  notice: string | null;
  /** What a computer player offers to a person. */
  ask: R.Trade | null;
  /** A computer player has just turned an offer down. */
  refused: number;
}
export interface Options {
  stage: Stage;
  sounds: Sounds;
  calm: () => boolean;
  rnd: () => number;
  save: (g: R.Game) => void;
}
type Shot = "title" | "guests" | "figure" | "tray" | "town" | "over";
const UP = new Vector3(0, 1, 0);
/** Where up to eight figures stand on one stop: the first ones side by side, on the tile and on the round place of a corner. */
const ON_TILE = [[-0.27, 0.06], [0.28, 0.09], [0.0, -0.36], [0.01, 0.44], [-0.46, -0.34], [0.46, -0.33], [-0.47, 0.44], [0.48, 0.45]];
const ON_CORNER = [[-0.28, 0.42], [0.3, 0.46], [-0.62, 0.02], [0.02, -0.06], [0.56, -0.02], [-0.32, -0.44], [0.32, -0.48], [-0.02, 0.86]];
const modelOf = (i: number) => (STOPS[i].kind === "board" ? "notice" : STOPS[i].id);

export class Table {
  view: View = { game: null, cash: {}, tea: {}, turn: 0, week: [], day: 1, busy: true, lines: [], over: false, notice: null, ask: null, refused: 0 };
  time: Time;
  camera: Camera;
  phone = false;
  /** How fast the players want it, and how fast a watched turn goes. */
  pace = 1;
  /** Throws laid down beforehand, for pictures and tests. */
  throws: [number, number][] = [];
  private card = false;
  private figures: Figure[] = [];
  private at: number[] = [];
  private slot: number[] = [];
  private flags: Flags;
  private coins: Coins;
  private dice: Mesh[] = [];
  private stalls: Group[] = [];
  private ride: Record<"coach" | "ship", Group> | null = null;
  private listeners = new Set<() => void>();
  private count = 0;
  private words: Words | null = null;
  private shot: Shot = "title";
  private shotStop = 0;
  private hurried = false;
  /** Counts games: whatever belongs to an earlier one stops. */
  private round = 0;
  private answer: ((yes: boolean) => void) | null = null;
  private o: Options;
  ready: Promise<void> = Promise.resolve();
  constructor(o: Options) {
    this.o = o;
    this.time = new Time(o.stage);
    this.camera = new Camera(o.stage, o.calm);
    this.flags = new Flags(o.stage);
    this.coins = new Coins(o.stage, this.time, o.sounds, o.calm);
  }
  subscribe = (f: () => void) => {
    this.listeners.add(f);
    return () => void this.listeners.delete(f);
  };
  snapshot = () => this.view;
  private set(v: Partial<View>) {
    this.view = { ...this.view, ...v };
    this.listeners.forEach((f) => f());
  }
  private say(l: R.Line) {
    this.count += 1;
    this.set({ lines: [...this.view.lines.slice(-7), { ...l, n: this.count }] });
  }
  private get g() {
    return this.view.game!;
  }

  // ---------- setting the table ----------

  signs(w: Words) {
    this.words = w;
    const g = this.view.game;
    this.o.stage.signs.write(STOPS.map((s) => ({ name: w.place(s.id), note: !isDeed(s) ? "" : !g || !g.deeds[s.id].owner ? w.money(s.price) : g.deeds[s.id].pawned ? w.pawned : w.rent(R.rentOf(g, s.id)) })));
  }
  /** The side in front first, then what else the title shows. The rest waits until somebody leaves the title,
   *  so that the first load stays small. `ready` tells when all are here. */
  more: () => void = () => {};
  async build() {
    const { stage } = this.o;
    const leaving = new Promise<void>((r) => { this.more = r; });
    await stage.build(STOPS.map((_, i) => (i <= 6 ? modelOf(i) : null)));
    const die = await model("die");
    for (let i = 0; i < 2; i += 1) {
      const d = i ? die.parts.die.clone() : die.parts.die;
      d.scale.setScalar(die.parts.die.userData.scale * DIE);
      d.position.set(i * 0.7 - 0.5, FELT + DIE / 2, 0.3 - i * 0.35);
      d.rotation.y = 0.4 + i;
      stage.scene.add(d);
      this.dice.push(d);
    }
    for (const m of await Promise.all([model("stall"), model("stall"), model("stall"), this.coins.build()])) {
      if (!m) continue;
      m.group.visible = false;
      this.stalls.push(m.group);
      stage.add(m.group);
    }
    stage.ticks.push((dt, t) => {
      this.alive(t);
      if (this.shot === "over" && this.view.over && !this.o.calm()) this.camera.swing -= dt * 0.07;
    });
    this.dream();
    this.camera.jump();
    this.ready = (async () => {
      const fill = async (seen: (i: number) => boolean) => {
        const left = STOPS.map((_, i) => i).filter((i) => !stage.towns[i] && seen(i)).sort((a, b) => Math.min(a, 32 - a) - Math.min(b, 32 - b));
        await Promise.all(Array.from({ length: 6 }, async () => {
          for (let i = left.shift(); i !== undefined; i = left.shift()) {
            await stage.place(i, modelOf(i));
            this.sync(i);
          }
        }));
      };
      // An upright phone shows the front side only; a wide picture all but the near right corner.
      if (innerWidth > innerHeight) await fill((i) => i < 7 || i > 13);
      await leaving;
      await fill(() => true);
      const [coach, ship] = await Promise.all([model("omnibus"), model("ayvalik")]);
      const boat = new Group();
      const hull = ship.parts.ferry;
      hull.position.set(0, 0, 0);
      hull.rotation.set(0, 0, 0);
      boat.add(hull);
      hull.material = coach.material;
      this.ride = { coach: coach.group, ship: boat };
      for (const r of [coach.group, boat]) {
        r.visible = false;
        stage.add(r);
      }
    })();
  }
  /** Behind the title: a table somebody has played at. */
  private dream() {
    const levels: Record<string, number> = { safranbolu: 4, alacati: 4, goreme: 4, ayvalik: 0, bodrum: 2, assos: 3 };
    STOPS.forEach((s, i) => {
      if (isDeed(s)) this.o.stage.set(i, levels[s.id] ?? 0, true);
    });
  }
  /** Back to the title. */
  rest() {
    this.clear();
    this.guests([]);
    this.set({ game: null, busy: true, over: false });
    this.dream();
    if (this.words) this.signs(this.words);
    this.aim("title");
  }
  private clear() {
    this.round += 1;
    this.answer = null;
    this.time.clear();
    this.time.rate = this.camera.rate = 1;
    this.time.paused = false;
    this.hurried = false;
    this.camera.swing = 0;
    this.camera.follow = null;
    this.coins.clear();
    if (this.ride) this.ride.coach.visible = this.ride.ship.visible = false;
    for (const id of [...this.flags.all.keys()]) this.flags.drop(id);
    for (const s of this.stalls) s.visible = false;
    this.set({ lines: [], notice: null, ask: null, refused: 0 });
  }
  /** The figures that sit down, as they are chosen: they come and go on the square. */
  private seated: { id: FigureId; f: Figure }[] = [];
  private seating = 0;
  guests(ids: FigureId[]) {
    const now = (this.seating += 1);
    const { stage, sounds, calm } = this.o;
    for (const s of [...this.seated]) if (!ids.includes(s.id)) {
      s.f.remove();
      this.seated.splice(this.seated.indexOf(s), 1);
      if (ids.length) sounds.play("slip", { gain: 0.5 });
    }
    void Promise.all(ids.map(async (id, i) => {
      let s = this.seated.find((x) => x.id === id);
      if (!s) {
        const f = await new Figure(id, stage, this.time, sounds, calm).build();
        if (now !== this.seating && !this.wanted.includes(id)) return void f.remove();
        if (this.seated.some((x) => x.id === id)) return void f.remove();
        s = { id, f };
        this.seated.push(s);
        const p = this.spot(0, i);
        f.put(p, this.facing(0));
        void this.time.run(0.26, (k) => { f.group.position.y = p.y + (1 - k) * 0.8; }, ease.in).then(() => {
          sounds.play("wood", { gain: 0.9, rate: 0.9 + i * 0.03, pan: stage.panOf(f.group) });
          sounds.play("felt", { gain: 0.5 });
        });
      } else s.f.put(this.spot(0, i), this.facing(0));
    }));
    this.wanted = ids;
  }
  private wanted: FigureId[] = [];

  /** Sit down to a game, new or kept. */
  async start(g: R.Game) {
    this.clear();
    const mine = this.round;
    const fresh = g.day === 1 && g.turn === 0 && g.stage === "roll" && g.players.every((p) => p.pos === 0);
    this.set({ game: g, ...this.seen(g), busy: true, over: false });
    this.more();
    await this.ready;
    const { stage, sounds, calm } = this.o;
    const ids = g.players.map((p) => p.figure as FigureId);
    this.guests([]);
    for (const f of this.figures) f.remove();
    const figures = await Promise.all(ids.map((id) => new Figure(id, stage, this.time, sounds, calm).build()));
    if (mine !== this.round) return void figures.forEach((f) => f.remove());
    this.figures = figures;
    this.at = g.players.map((p) => p.pos);
    this.slot = [];
    g.players.forEach((p, i) => {
      this.slot[i] = this.free(p.pos, i);
      figures[i].put(this.spot(p.pos, this.slot[i]), this.facing(p.pos));
      if (p.out) figures[i].group.visible = false;
    });
    this.seated = [];
    for (let i = 0; i < 32; i += 1) this.sync(i);
    this.market(true);
    if (this.words) this.signs(this.words);
    this.camera.pace = 0.95;
    this.aim("figure");
    if (g.dice) this.dice.forEach((d, i) => d.quaternion.copy(throwFor(g.dice!, this.o.rnd).poses[i].slice(-1)[0].q));
    this.o.save(g);
    this.say({ k: fresh ? "start" : "again", p: { name: R.active(g).name } });
    await this.time.wait(fresh ? 1.5 : 1.1);
    this.camera.pace = 0.5;
    if (g.stage === "over") return this.finish();
    if (fresh) this.say({ k: "turn", p: { name: R.active(g).name } });
    await this.drive();
  }
  private seen(g: R.Game) {
    return { cash: Object.fromEntries(g.players.map((p) => [p.id, p.cash])), tea: Object.fromEntries(g.players.map((p) => [p.id, p.tea])), turn: g.turn, week: g.calendar, day: g.day };
  }
  /** A stop as the game has it, without any show. */
  private sync(i: number) {
    const g = this.view.game;
    const s = STOPS[i];
    if (!g || !isDeed(s)) return void this.o.stage.set(i, 0, true);
    const d = g.deeds[s.id];
    this.o.stage.set(i, d.level, !!d.owner, !!d.owner && !d.pawned);
    const t = this.o.stage.towns[i];
    if (!t) return;
    // The glaze comes in from the road.
    const road = placeOf(i);
    t.uniforms.uFrom.value.set(mix(road.x, t.group.position.x, 0.42), mix(road.z, t.group.position.z, 0.42));
    if (d.owner) this.flags.put(s.id, i, this.colour(d.owner), d.pawned ? 0 : 1);
    else this.flags.drop(s.id);
  }
  private colour = (id: string) => COLOURS[R.playerById(this.g, id)!.figure as FigureId];
  private free(stop: number, who: number) {
    const taken = this.at.flatMap((p, i) => (p === stop && i !== who && this.slot[i] !== undefined && !this.g.players[i].out ? [this.slot[i]] : []));
    return [0, 1, 2, 3, 4, 5, 6, 7].find((k) => !taken.includes(k)) ?? 0;
  }
  private spot(stop: number, slot: number) {
    const p = placeOf(stop);
    const [x, z] = (p.corner ? ON_CORNER : ON_TILE)[slot];
    return new Vector3(x, 0.002, z).applyAxisAngle(UP, p.ry).add(new Vector3(p.x, 0, p.z));
  }
  /** Figures look a little towards you, along the road. */
  private facing = (i: number) => placeOf(i).ry + 0.75;

  /** What moves by itself: sails, boats, mist, a bell, a balloon, flags. */
  private alive(t: number) {
    const still = this.o.calm();
    const near = (m: Group) => {
      // The board turns; what lies on the far side is out of the picture.
      const a = this.o.stage.turntable.rotation.y;
      return -m.position.x * Math.sin(a) + m.position.z * Math.cos(a) > -2.5;
    };
    this.o.stage.towns.forEach((m) => {
      if (!near(m.group)) return;
      const p = m.parts;
      const own = m.uniforms.uGlaze.value > 0.5;
      if (p.wheel?.visible && !still) p.wheel.rotation.z = -t * 0.55;
      if (p.balloon?.visible) {
        const at = p.balloon.userData.at as number[];
        const lift = (p.balloon.userData.lift as number | undefined) ?? 1;
        p.balloon.position.set(at[0] + (still ? 0 : Math.sin(t * 0.23) * 0.12 * lift), mix(at[1] - 0.62, at[1] + (still ? 0 : Math.sin(t * 0.5) * 0.05), lift), at[2] + (still ? 0 : Math.cos(t * 0.19) * 0.07 * lift));
        p.balloon.rotation.y = still ? 0 : t * 0.12;
      }
      for (const [k, b] of [["boat1", 0], ["boat2", 2], ["ferry", 4]] as const)
        if (p[k]) {
          const at = p[k].userData.at as number[];
          p[k].position.y = at[1] + (still || !own ? 0 : Math.sin(t * 1.1 + b) * 0.006);
          p[k].rotation.z = still || !own ? 0 : Math.sin(t * 0.9 + b * 2) * (k === "ferry" ? 0.012 : 0.05);
        }
      if (still) return;
      if (p.mist1?.visible) for (const [k, s] of [["mist1", 1], ["mist2", -1]] as const) p[k].position.x = (p[k].userData.at as number[])[0] + s * 0.045 * Math.sin((t * Math.PI * 2) / 14);
      if (p.bell?.visible) p.bell.rotation.x = 0.25 * Math.sin((t * Math.PI * 2) / 1.7);
      if (p.basket && own) p.basket.position.x = 0.05 + 0.15 * Math.sin((t * Math.PI * 2) / 26);
    });
    this.flags.move(t, still, near);
  }

  // ---------- looking ----------

  private get who() {
    return this.view.turn;
  }
  private aim(shot: Shot, stop = this.shotStop) {
    this.shot = shot;
    this.shotStop = stop;
    const cam = this.camera;
    const ph = this.phone;
    let pose: Pose;
    if (shot === "title") {
      this.side(0);
      pose = ph ? { at: new Vector3(-1.75, 0.25, 5.2), dist: 13.5, az: -9, el: 29, up: 0.1, blur: 2.2 } : { at: new Vector3(-0.35, 0.3, 5.6), dist: 11.6, az: -13, el: 23, right: 0.15, blur: 2 };
    } else if (shot === "guests") {
      this.side(0);
      const p = placeOf(0);
      pose = ph ? { at: new Vector3(p.x + 0.1, 0.2, p.z + 0.1), dist: 9.6, az: 8, el: 34, up: 0.31, blur: 1.5 } : { at: new Vector3(p.x + 0.2, 0.25, p.z - 0.1), dist: 7.2, az: 12, el: 27, right: -0.17, blur: 1.4 };
    } else if (shot === "tray") pose = { at: new Vector3(0, 0, ph ? -0.3 : -0.55), dist: ph ? 12.6 : 7.6, az: 0, el: 55, up: ph ? 0.07 : 0.05, blur: 1.6 };
    else if (shot === "over") {
      // The finished board, slowly turning; it starts where the winner stands.
      this.side(Math.floor(this.at[this.g.players.findIndex((p) => p.id === this.g.winners[0])] / 8));
      pose = { at: new Vector3(0, 0.3, 5.3), dist: ph ? 15 : 11.4, az: 0, el: ph ? 30 : 25, right: ph ? 0 : -0.17, up: ph ? 0.27 : 0, blur: 1.5 };
    } else {
      const i = shot === "town" ? stop : (this.at[this.who] ?? 0);
      const place = placeOf(i);
      this.side(Math.floor(i / 8));
      const m = this.o.stage.towns[i].group.position;
      const at = cam.onTable(shot === "town" && !place.corner ? m.clone().lerp(new Vector3(place.x, 0, place.z), 0.25) : new Vector3(place.x, 0, place.z).lerp(m, 0.2));
      at.x = place.corner ? at.x + (ph ? 0.05 : 0.5) : mix(at.x, 0, 0.06);
      at.y = shot === "town" ? 0.32 : 0.26;
      const right = this.card && !ph ? -0.16 : 0;
      const up = ph ? (this.card ? 0.235 : shot === "town" ? 0.08 : 0.1) : shot === "town" ? 0.02 : 0.095;
      pose = shot === "town" ? { at, dist: ph ? 9.6 : 6, az: at.x * -2 + 10, el: 25, right, up, blur: 2 } : { at, dist: ph ? 9.6 : 7.2, az: at.x * -2.4 - 6, el: ph ? 31 : 26, right, up, blur: 1.15, deep: 0.25 };
    }
    cam.goal = pose;
  }
  /** Turn the board the short way so that this side lies in front. */
  private side(s: number) {
    const to = -(s * Math.PI) / 2;
    const c = this.camera;
    c.swing = 0;
    c.spin = to + Math.round((c.spin - to) / (Math.PI * 2)) * Math.PI * 2;
  }
  layout(phone: boolean, jump = false) {
    this.phone = phone;
    this.aim(this.shot);
    if (jump) this.camera.jump();
  }
  /** Which picture the title, the seats and the cards want. */
  look(at: "title" | "guests") {
    this.camera.pace = 0.8;
    this.aim(at);
  }
  /** A card lies on the right (or below, on a phone), and this is the town it speaks of. */
  setCard(on: boolean, stop: number | null = null) {
    if (!this.view.game || this.shot === "over") return;
    const town = stop !== null;
    if (this.card === on && (!town || (this.shot === "town" && this.shotStop === stop)) && (town || this.shot !== "town")) return;
    this.card = on;
    this.camera.pace = 0.6;
    this.aim(town ? "town" : "figure", stop ?? 0);
  }
  /** Which stop lies under this point of the window. */
  under(x: number, y: number): number | null {
    const ray = new Raycaster();
    const { stage } = this.o;
    ray.setFromCamera(new Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), stage.camera);
    const hit = ray.intersectObjects(stage.towns.filter(Boolean).map((t) => t.group), true)[0];
    if (hit) for (let o: Group | null = hit.object as Group; o; o = o.parent as Group | null) { const i = stage.towns.findIndex((t) => t?.group === o); if (i >= 0) return i; }
    const p = ray.ray.intersectPlane(new Plane(UP, 0), new Vector3());
    if (!p) return null;
    stage.turntable.worldToLocal(p);
    let best: number | null = null;
    let near = 1.1;
    for (let i = 0; i < 32; i += 1) {
      const s = placeOf(i);
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      if (d < near) { near = d; best = i; }
    }
    return best;
  }
  /** Turn the board by hand; it comes back with the next move. */
  turnBoard(by: number) {
    this.camera.pace = 0.35;
    this.camera.swing += by;
  }

  // ---------- playing ----------

  /** A move of the person at the table. */
  async move(m: Move) {
    const { view } = this;
    if (view.busy || view.over || !view.game || R.active(view.game).mind) return;
    const mine = this.round;
    this.set({ busy: true });
    if (m.do === "offer") {
      const other = R.playerById(this.g, m.trade.to)!;
      if (other.mind && !accepts(this.g, m.trade)) {
        this.o.sounds.play("slip", { gain: 0.6 });
        this.say({ k: "declined", p: { name: other.name } });
        void this.feel(this.g.players.indexOf(other), "sad");
        this.set({ busy: false, refused: this.view.refused + 1 });
        return;
      }
      await this.apply(R.trade(this.g, m.trade));
    } else await this.show(m);
    if (mine === this.round) await this.drive();
  }
  /** Computer players go on until it is a person's turn. */
  private async drive() {
    const mine = this.round;
    let asked = 0;
    let turn = -1;
    while (mine === this.round && !this.view.over && R.active(this.g).mind) {
      this.setRate(true);
      if (turn !== this.g.turn) {
        turn = this.g.turn;
        asked = 0;
        await this.time.wait(0.45);
      }
      const m = think(this.g, this.o.rnd, asked);
      if (m.do === "offer") {
        asked += 1;
        const to = R.playerById(this.g, m.trade.to)!;
        if (!to.mind) {
          this.say({ k: "offers", p: { name: R.active(this.g).name, other: to.name } });
          this.o.sounds.play("paper");
          this.setRate(false);
          const yes = await new Promise<boolean>((done) => { this.answer = done; this.set({ ask: m.trade }); });
          this.setRate(true);
          if (yes) await this.apply(R.trade(this.g, m.trade));
          else this.o.sounds.play("slip", { gain: 0.6 });
        } else if (accepts(this.g, m.trade)) await this.apply(R.trade(this.g, m.trade));
      } else if (m.do === "work" && m.what === "pawn") await this.show(m);
      else await this.show(m);
      if (mine !== this.round) return;
      await this.time.wait(m.do === "roll" ? 0.3 : m.do === "end" ? 0.1 : 0.4);
    }
    if (mine !== this.round) return;
    this.hurried = false;
    this.setRate(false);
    if (!this.view.over) this.set({ busy: false });
  }
  /** The person's answer to an offer. */
  reply(yes: boolean) {
    const f = this.answer;
    this.answer = null;
    this.set({ ask: null });
    f?.(yes);
  }
  private onRead: (() => void) | null = null;
  /** The notice has been read. */
  read() {
    const f = this.onRead;
    this.onRead = null;
    f?.();
  }
  /** Turns one only watches go by faster, the more so the fuller the table; and at a run if somebody asks. */
  private setRate(watching: boolean) {
    const minds = this.g.players.filter((p) => p.mind && !p.out).length;
    const r = this.pace * (watching ? 1.15 + 0.08 * minds : 1) * (this.hurried ? 4.5 : 1);
    this.time.rate = r;
    this.camera.rate = Math.min(3, Math.max(1, r * 0.85));
    this.o.sounds.hush = this.hurried ? 0.45 : 1;
  }
  hurry() {
    if (!this.view.busy || !this.view.game) return;
    this.hurried = true;
    this.setRate(!!R.active(this.g).mind);
    if (this.view.notice) this.read();
  }
  setPace(p: number) {
    this.pace = p;
    if (this.view.game) this.setRate(this.view.busy && !!R.active(this.g).mind);
  }

  private async show(m: Move) {
    if (m.do === "roll") return this.apply(R.roll(this.g, this.throws.shift() ?? R.throwDice(this.o.rnd)));
    return this.apply(play(this.g, m, this.o.rnd));
  }
  /** From one state of the game to the next. It is kept at once; what follows is only the telling. */
  private async apply(b: R.Game) {
    const a = this.g;
    if (a === b) return;
    const mine = this.round;
    this.o.save(b);
    const last = a.log[a.log.length - 1];
    const lines = b.log.slice(b.log.lastIndexOf(last) + 1);
    const legs = b.legs.slice(b.turn === a.turn && lines[0]?.k !== "rolled" ? a.legs.length : 0);
    const who = a.turn;
    this.set({ game: b });
    const next = { lines, legs, who, a, b };
    // On foot straight from the throw: the step a glass of tea bought comes first.
    if (a.stage === "walk") {
      while (/^step/.test(lines[0]?.k ?? "")) await this.tell(lines.shift()!, next);
      await this.journey(next);
    }
    while (lines.length && mine === this.round) await this.tell(lines.shift()!, next);
    if (mine !== this.round) return;
    this.set(this.seen(b));
    if (this.words && Object.keys(b.deeds).some((k) => a.deeds[k] !== b.deeds[k])) this.signs(this.words);
    if (b.stage === "over") await this.finish();
  }
  /** The next leg of the way, with what is paid on it. */
  private async journey(n: Told) {
    const leg = n.legs.shift();
    if (!leg) return;
    const f = this.figures[n.who];
    this.camera.pace = 0.42;
    const { sounds } = this.o;
    const ride = leg.by === "foot" ? null : leg.by === "ferry" ? this.ride?.ship : this.ride?.coach;
    let from = f.group.position.clone();
    const follow = (r: Group, dist: number) => {
      this.camera.follow = r;
      this.camera.goal = { ...this.camera.goal, dist: this.phone ? dist * 1.4 : dist, az: -6, el: this.phone ? 32 : 28, right: 0, up: this.phone ? 0.1 : 0.05, blur: 1.2, deep: 0 };
    };
    const place = (stop: number) => {
      this.at[n.who] = stop;
      this.slot[n.who] = this.free(stop, n.who);
      return this.spot(stop, this.slot[n.who]);
    };
    if (leg.by === "ferry" && ride) {
      const stop = leg.path[0];
      sounds.play("horn", { pan: this.o.stage.panOf(f.group) });
      ride.visible = true;
      ride.scale.setScalar(1.25);
      const to = place(stop);
      ride.position.copy(from);
      ride.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
      const deck = 0.17;
      await this.time.run(0.35, (k) => { f.group.position.y = 0.002 + Math.sin(k * Math.PI) * 0.35 + deck * k; ride.scale.setScalar(0.001 + 1.25 * k); }, ease.soft);
      sounds.play("splash", { gain: 0.8 });
      this.camera.pace = 0.7;
      follow(ride, 6.6);
      let round = false;
      await this.time.run(this.o.calm() ? 0.4 : 3.4, (k) => {
        ride.position.lerpVectors(from, to, k);
        ride.position.y = Math.sin(k * Math.PI) * 0.75 + Math.sin(k * 14) * 0.02;
        ride.rotation.z = Math.sin(k * 11) * 0.05;
        f.group.position.copy(ride.position);
        f.group.position.y += deck;
        f.group.rotation.y = ride.rotation.y;
        if (k > 0.35 && !round) {
          round = true;
          this.side(Math.floor(stop / 8));
        }
      }, ease.both);
      this.camera.follow = null;
      this.aim("figure");
      sounds.play("splash");
      sounds.play("wood", { gain: 0.7, delay: 0.05 });
      await this.time.run(0.35, (k) => { f.group.position.y = 0.002 + deck * (1 - k) + Math.sin(k * Math.PI) * 0.25; ride.scale.setScalar(0.001 + 1.25 * (1 - k)); }, ease.soft);
      ride.visible = false;
      f.put(to, f.group.rotation.y);
    } else if (leg.by === "bus" && ride) {
      ride.visible = true;
      sounds.play("coach");
      const seat = 0.3;
      ride.position.copy(from);
      const first = placeOf(leg.path[0]);
      ride.rotation.y = Math.atan2(first.x - from.x, first.z - from.z);
      await this.time.run(0.4, (k) => { ride.scale.setScalar(0.001 + 1.3 * k); f.group.position.y = 0.002 + seat * 1.3 * k + Math.sin(k * Math.PI) * 0.3; f.group.scale.setScalar(0.42 * (1 - 0.35 * k)); }, ease.soft);
      let turned = ride.rotation.y;
      for (const [k0, stop] of leg.path.entries()) {
        const end = k0 === leg.path.length - 1;
        this.at[n.who] = stop;
        const to = end ? place(stop) : new Vector3(placeOf(stop).x, 0.002, placeOf(stop).z);
        this.side(Math.floor(stop / 8));
        follow(ride, 7);
        let d = (Math.atan2(to.x - from.x, to.z - from.z) - turned) % (Math.PI * 2);
        if (d > Math.PI) d -= Math.PI * 2;
        if (d < -Math.PI) d += Math.PI * 2;
        const was = turned;
        const start = from;
        await this.time.run(this.o.calm() ? 0.04 : 0.23 + (k0 === 0 || end ? 0.16 : 0), (k) => {
          ride.position.lerpVectors(start, to, k);
          ride.position.y = 0.004 + Math.abs(Math.sin(k * Math.PI)) * 0.012;
          ride.rotation.y = was + d * Math.min(1, k * 2);
          f.group.position.copy(ride.position);
          f.group.position.y += seat * 1.3;
          f.group.rotation.y = ride.rotation.y;
        });
        turned = was + d;
        from = to;
        if (stop === 0) await this.passed(n);
        if (k0 % 6 === 5) sounds.play("coach", { gain: 0.7 });
      }
      this.camera.follow = null;
      this.aim("figure");
      await this.time.run(0.4, (k) => { ride.scale.setScalar(0.001 + 1.3 * (1 - k)); f.group.position.y = 0.002 + seat * 1.3 * (1 - k) + Math.sin(k * Math.PI) * 0.3; f.group.scale.setScalar(0.42 * (0.65 + 0.35 * k)); }, ease.soft);
      ride.visible = false;
      f.put(from, f.group.rotation.y);
      sounds.play("wood");
    } else {
      let i = 0;
      const forward = leg.path.length < 2 ? true : (leg.path[1] - leg.path[0] + 32) % 32 === 1;
      for (const stop of leg.path) {
        i += 1;
        const to = place(stop);
        this.aim("figure");
        await f.step(to, i, i === leg.path.length);
        if (stop === 0 && forward) await this.passed(n);
      }
    }
    void f.turn(this.facing(leg.path[leg.path.length - 1]), 0.3);
    await this.time.wait(0.12);
    this.camera.pace = 0.5;
    this.say({ k: "arrived", p: { name: n.b.players[n.who].name, stop: STOPS[this.at[n.who]].id } });
    if (!this.o.calm()) await this.time.wait(0.25);
  }
  /** Over the square: the allowance, without stopping for it. */
  private async passed(n: Told) {
    if (n.lines[0]?.k !== "allowance") return;
    const l = n.lines.shift()!;
    this.say(l);
    const p = this.figures[n.who].group.position.clone();
    void this.coins.pay(this.beside(0, 0.7, -0.5), p.add(new Vector3(0.26, 0, 0.2)), Number(l.p!.amount), this.counting(n.who, Number(l.p!.amount)), 7);
    await this.time.wait(0.3);
  }

  // ---------- telling, line by line ----------

  private person = (name: string | number | undefined) => this.g.players.findIndex((p) => p.name === name);
  /** A place on the stop, before its plot: where money goes and comes from. */
  private beside(stop: number, x = 0.04, z = 0.36) {
    const p = placeOf(stop);
    return new Vector3(x, 0.002, z).applyAxisAngle(UP, p.ry).add(new Vector3(p.x, 0, p.z));
  }
  /** The purse follows the coins: from what it shows now, by this much. */
  private counting(who: number, by: number) {
    const id = this.g.players[who].id;
    const had = this.view.cash[id];
    let gone = 0;
    return (k: number) => {
      const now = Math.round(by * k);
      this.set({ cash: { ...this.view.cash, [id]: (this.view.cash[id] ?? had) + now - gone } });
      gone = now;
    };
  }
  private async feel(who: number, mood: Mood) {
    await this.figures[who]?.feel(mood);
  }
  private near = (who: number) => this.figures[who].group.position.clone().add(new Vector3(0.24, 0, 0.24).applyAxisAngle(UP, placeOf(this.at[who]).ry));
  /** From one purse to another; null is the bank, which sits where one stands. */
  private async pay(from: number | null, to: number | null, amount: number) {
    if (amount <= 0) return;
    const at = this.at[from ?? to ?? this.who];
    const a = from === null ? this.beside(at, 0.1, -0.5) : this.figures[from].group.position.clone();
    let b = to === null ? this.beside(at) : this.near(to);
    // Whoever is paid may be far away: then the coins go onto the plot, under the flag.
    if (from !== null && to !== null && a.distanceTo(b) > 3) b = this.o.stage.towns[at].group.localToWorld(new Vector3(0.12, 0.03, 0.72)).applyMatrix4(this.o.stage.turntable.matrixWorld.clone().invert());
    const out = from === null ? null : this.counting(from, -amount);
    const into = to === null ? null : this.counting(to, amount);
    if (from !== null) void this.feel(from, "pay");
    await this.coins.pay(a, b, amount, (k) => { out?.(k); into?.(k); });
    if (to !== null) void this.feel(to, "win");
  }
  private pour(who: number, to: number) {
    const id = this.g.players[who].id;
    if (this.view.tea[id] === to) return;
    this.o.sounds.play("tea", { gain: 0.9 });
    if (to > this.view.tea[id]) this.o.sounds.play("pour", { gain: 0.8, rate: 1.15 });
    this.set({ tea: { ...this.view.tea, [id]: to } });
  }
  private async tell(l: R.Line, n: Told) {
    const { sounds } = this.o;
    const p = l.p ?? {};
    const amount = Number(p.amount ?? 0);
    const who = p.name === undefined ? n.who : this.person(p.name);
    const other = this.person(p.other);
    const stop = p.stop === undefined ? this.at[who] : STOP_INDEX.get(String(p.stop))!;
    const id = STOPS[stop]?.id;
    if (l.k === "rolled") return this.roll(l, n.b.dice!);
    if (l.k !== "turn" && l.k !== "day") this.say(l);
    switch (l.k) {
      case "stepMore":
      case "stepLess":
        this.pour(who, this.view.tea[n.b.players[who].id] - 1);
        return this.time.wait(0.25);
      case "allowance":
        return this.pay(null, who, amount);
      case "teagarden":
        sounds.play("pour");
        this.pour(who, n.b.players[who].tea);
        void this.feel(who, "proud");
        return this.time.wait(1.2);
      case "notice":
        return this.notice(String(p.notice), who, n);
      case "paid":
        return this.pay(who, null, amount);
      case "paidTo":
        return this.pay(who, other, amount);
      case "treated": {
        const rest = this.g.players.map((_, i) => i).filter((i) => i !== who && !n.a.players[i].out);
        await Promise.all(rest.map((i) => this.pay(who, i, amount / rest.length)));
        return;
      }
      case "rent":
        await this.pay(who, other, amount);
        return this.time.wait(0.4);
      case "settled": {
        const to = n.a.debt?.to ?? [];
        if (!to.length) await this.pay(who, null, amount);
        else await Promise.all(to.map((t) => this.pay(who, this.g.players.findIndex((q) => q.id === t), amount / to.length)));
        return this.time.wait(0.3);
      }
      case "short":
      case "owes":
        void this.feel(who, "sad");
        return this.time.wait(1.2);
      case "raised": {
        // Houses are lifted out, deeds go to the pawnbroker.
        const mine = Object.keys(n.b.deeds).filter((k) => n.a.deeds[k].owner === this.g.players[who].id && (n.b.deeds[k].level < n.a.deeds[k].level || (n.b.deeds[k].pawned && !n.a.deeds[k].pawned)));
        await Promise.all(mine.map((k) => (n.b.deeds[k].level < n.a.deeds[k].level ? this.lower(STOP_INDEX.get(k)!, n.b.deeds[k].level) : this.dim(k, false))));
        sounds.play("purse");
        this.counting(who, amount)(1);
        return this.time.wait(0.4);
      }
      case "out":
      case "outTo": {
        void this.feel(who, "sad");
        await this.time.wait(0.7);
        const mine = Object.keys(n.a.deeds).filter((k) => n.a.deeds[k].owner === this.g.players[who].id);
        await Promise.all(mine.map((k) => this.lower(STOP_INDEX.get(k)!, 0)));
        for (const k of mine) this.sync(STOP_INDEX.get(k)!);
        await this.figures[who].leave();
        this.set({ cash: { ...this.view.cash, ...Object.fromEntries(n.b.players.map((q) => [q.id, q.cash])) } });
        return this.time.wait(0.5);
      }
      case "bought":
        void this.figures[who].turn(placeOf(stop).ry + Math.PI * 0.9, 0.35);
        await this.pay(who, null, amount);
        await this.awaken(stop, id, this.g.players[who].id);
        break;
      case "build":
      case "landmark":
        void this.pay(who, null, amount);
        await this.time.wait(0.35);
        await this.raise(stop, n.b.deeds[id].level);
        break;
      case "sell":
        await this.lower(stop, n.b.deeds[id].level);
        return this.pay(null, who, amount);
      case "pawn":
        await this.dim(id, false);
        return this.pay(null, who, amount);
      case "redeem":
        await this.pay(who, null, amount);
        await this.dim(id, true);
        return;
      case "ferry":
      case "bus":
        await this.pay(who, null, amount);
        return this.journey(n);
      case "passed":
        sounds.play("slip", { gain: 0.5 });
        return this.time.wait(0.2);
      case "invited": {
        this.pour(who, n.b.players[who].tea);
        sounds.play("pen", { delay: 0.3 });
        this.set({ week: n.b.calendar });
        await this.time.wait(0.6);
        await this.pay(null, who, amount);
        return this.time.wait(0.3);
      }
      case "marketMoves":
        this.set({ week: n.b.calendar });
        this.market();
        return this.time.wait(0.8);
      case "traded": {
        const moved = Object.keys(n.b.deeds).filter((k) => n.b.deeds[k].owner !== n.a.deeds[k].owner);
        const by = n.b.players[who].cash - n.a.players[who].cash;
        sounds.play("pen");
        sounds.play("stamp", { delay: 0.7 });
        await this.time.wait(0.8);
        if (moved.length) {
          this.aim("town", STOP_INDEX.get(moved[0])!);
          await this.time.wait(0.5);
        }
        sounds.play("cloth");
        for (const k of moved) this.sync(STOP_INDEX.get(k)!);
        this.signs(this.words!);
        void this.feel(who, "win");
        void this.feel(other, "win");
        if (by) await this.pay(by > 0 ? other : who, by > 0 ? who : other, Math.abs(by));
        await this.time.wait(0.9);
        this.aim("figure");
        return;
      }
      case "imece":
        sounds.play("bell", { gain: 0.6 });
        await this.pay(null, who, amount);
        this.pour(who, n.b.players[who].tea);
        return this.time.wait(0.5);
      case "rests":
        void this.feel(who, "sad");
        return this.time.wait(1);
      case "day":
        this.set({ day: n.b.day, week: n.b.calendar });
        this.market();
        if (this.words) this.signs(this.words);
        this.say(l);
        return this.time.wait(0.9);
      case "turn":
        sounds.play("slip", { gain: 0.35 });
        this.set({ turn: n.b.turn });
        this.aim("figure");
        this.say(l);
        return this.time.wait(0.4);
      default:
        return this.time.wait(0.3);
    }
    void this.feel(who, "proud");
    this.signs(this.words!);
    await this.time.wait(0.3);
    this.aim("figure");
  }
  /** The board beside the road: somebody reads what is pinned there, and then it happens. */
  private async notice(id: string, who: number, n: Told) {
    const { sounds } = this.o;
    sounds.play("paper");
    sounds.play("tap", { gain: 0.5, delay: 0.2 });
    this.set({ notice: id });
    const person = !this.g.players[who].mind;
    await new Promise<void>((done) => {
      this.onRead = done;
      if (!person) void this.time.wait(2.6).then(() => this.read());
    });
    this.set({ notice: null });
    const what = noticeById(id);
    if (what.do === "money" && what.amount > 0) await this.pay(null, who, what.amount);
    if (id === "lost-goat") sounds.play("goat");
    if (what.do === "tea") {
      this.pour(who, n.b.players[who].tea);
      void this.feel(who, "win");
      await this.time.wait(0.9);
    }
    if (what.do === "rest") void this.feel(who, "sad");
    if (what.do === "walk" || what.do === "goto" || what.do === "harbour") await this.journey(n);
  }

  private async roll(l: R.Line, dice: [number, number]) {
    const t = throwFor(dice, this.o.rnd);
    const { sounds } = this.o;
    this.aim("tray");
    // Picked up …
    const from = this.dice.map((d) => ({ p: d.position.clone(), q: d.quaternion.clone() }));
    sounds.play("clack", { gain: 0.5, rate: 1.2 });
    sounds.play("clack", { gain: 0.35, rate: 1.1, delay: 0.11 });
    await this.time.run(this.o.calm() ? 0.15 : 0.42, (k) => this.dice.forEach((d, i) => { d.position.lerpVectors(from[i].p, t.poses[i][0].p, k); d.position.y += Math.sin(k * Math.PI) * 0.35; d.quaternion.slerpQuaternions(from[i].q, t.poses[i][0].q, k); }), ease.soft);
    if (!this.o.calm()) {
      // … shaken once in the hand …
      for (const s of [0, 0.12, 0.22]) sounds.play("clack", { gain: 0.4, rate: 1.15, delay: s });
      await this.time.run(0.3, (k) => this.dice.forEach((d, i) => { d.position.copy(t.poses[i][0].p); d.position.x += Math.sin(k * 25 + i * 2) * 0.05 * (1 - k); d.position.y += Math.cos(k * 31 + i) * 0.04 * (1 - k); }));
      // … and thrown.
      let next = 0;
      await this.time.run(t.seconds, (k) => {
        const f = Math.min(t.poses[0].length - 1, k * t.seconds * 60);
        const a = Math.floor(f);
        const b = Math.min(a + 1, t.poses[0].length - 1);
        this.dice.forEach((d, i) => { d.position.lerpVectors(t.poses[i][a].p, t.poses[i][b].p, f - a); d.quaternion.slerpQuaternions(t.poses[i][a].q, t.poses[i][b].q, f - a); });
        for (; next < t.knocks.length && t.knocks[next].t <= k * t.seconds; next += 1) {
          const h = t.knocks[next];
          const pan = this.dice[h.who].position.x * 0.3;
          const g = 0.12 + h.force * 0.95;
          if (h.on === "felt") { sounds.play("felt", { gain: g, rate: 1.12, pan }); sounds.play("clack", { gain: g * 0.4, rate: 0.72, pan }); }
          else if (h.on === "wood") { sounds.play("rim", { gain: g, rate: 0.92, pan }); sounds.play("felt", { gain: g * 0.3, pan }); }
          else sounds.play("clack", { gain: g * 1.3, rate: 1.1, pan });
        }
      });
    } else {
      this.dice.forEach((d, i) => { const e = t.poses[i][t.poses[i].length - 1]; d.position.copy(e.p); d.quaternion.copy(e.q); });
      sounds.play("felt", { gain: 0.8 });
    }
    // Lean in to read them.
    const lie = this.dice[0].position.clone().add(this.dice[1].position).multiplyScalar(0.5);
    const apart = this.dice[0].position.distanceTo(this.dice[1].position);
    this.camera.goal = { ...this.camera.goal, at: new Vector3(lie.x, 0.1, lie.z), dist: this.phone ? 8.6 + apart * 1.6 : 5.2 + apart * 0.7, el: 60 };
    this.say(l);
    await this.time.wait(0.95);
    this.aim("figure");
    await this.time.wait(R.active(this.g).mind ? 0.5 : 0.9);
  }
  /** Bought: the raw clay is glazed, the lamps go on, the flag goes up. */
  private async awaken(i: number, id: string, owner: string) {
    const { stage, sounds } = this.o;
    const u = stage.towns[i].uniforms;
    this.camera.pace = 0.8;
    this.aim("town", i);
    await this.time.wait(0.45);
    sounds.glaze();
    this.camera.goal = { ...this.camera.goal, deep: 0.4, blur: 1.7 };
    await this.time.run(this.o.calm() ? 0.4 : 2.9, (k) => { u.uGlaze.value = Math.min(0.9985, k); }, ease.soft);
    u.uGlaze.value = 1;
    const f = this.flags.put(id, i, this.colour(owner), 0);
    const y = f.group.position.y;
    f.group.position.y = y + 0.7;
    void this.time.run(0.9, (k) => { u.uLit.value = k; }, ease.soft);
    await this.time.run(0.2, (k) => { f.group.position.y = y + 0.7 * (1 - k); }, ease.in);
    sounds.play("block", { gain: 0.7, rate: 1.5 });
    sounds.play("coin", { gain: 0.25, rate: 1.5 });
    void this.time.wait(0.1).then(() => sounds.play("cloth", { gain: 0.8 }));
    await this.time.run(0.7, (k) => { f.open = k; }, (k) => 1 - Math.exp(-5 * k) * Math.cos(k * 9) * (1 - k));
    f.open = 1;
    this.camera.pace = 0.5;
  }
  /** Pawned: the lamps go out and the flag is furled. Redeemed: both again. */
  private async dim(id: string, on: boolean) {
    const i = STOP_INDEX.get(id)!;
    const u = this.o.stage.towns[i].uniforms;
    const f = this.flags.all.get(id);
    this.o.sounds.play("cloth", { gain: 0.6, rate: on ? 1.1 : 0.8 });
    this.o.sounds.play("slip", { gain: 0.6, delay: 0.1 });
    await this.time.run(0.6, (k) => { const v = on ? k : 1 - k; u.uLit.value = v; if (f) f.open = v; }, ease.soft);
    this.sync(i);
  }
  /** Built: the piece comes from above, finds its socket and clicks. */
  private async raise(i: number, level: number) {
    const { stage, sounds } = this.o;
    const t = stage.towns[i];
    const u = t.uniforms;
    const great = level === R.LANDMARK;
    this.camera.pace = 0.7;
    this.aim("town", i);
    this.camera.goal = { ...this.camera.goal, deep: great ? 0.95 : 0.35, blur: 1.6 };
    await t.rest().catch(() => {});
    if (!t.parts.house1) return void sounds.play("plank", { gain: 0.4 });
    const parts = Object.values(t.parts).filter((p) => p.userData.group === level && p.name !== "balloon");
    const own = (m: Mesh) => m.userData.scale as number;
    const stands = u.uStands.value as Vector4;
    const key = (["x", "y", "z", "w"] as const)[level - 1];
    const high = great ? 1.5 : 1.05;
    const at = (h: number, s: number) => parts.forEach((p) => { p.visible = true; p.position.y = (p.userData.at as number[])[1] + h; p.scale.setScalar(own(p) * s); });
    at(high, 0.001);
    sounds.play("slip", { gain: 0.4 });
    await this.time.run(0.4, (k) => at(high, k), ease.out);
    await this.time.run(great ? 0.8 : 0.42, (k) => { at(mix(high, great ? 0.5 : 0.36, k), 1); stands[key] = 0.25 * k; }, ease.both);
    await this.time.wait(0.12);
    await this.time.run(great ? 0.2 : 0.15, (k) => { at(mix(great ? 0.5 : 0.36, 0, k), 1); stands[key] = 0.25 + 0.75 * k; }, ease.in);
    const pan = stage.panOf(t.group);
    sounds.play("plank", { gain: 1, rate: great ? 0.72 : 1, pan });
    sounds.play("block", { gain: great ? 1 : 0.75, rate: great ? 0.7 : 1.12, pan, delay: 0.012 });
    sounds.play("coin", { gain: 0.16, rate: 1.7, pan, delay: 0.03 });
    if (great) sounds.play("stamp", { gain: 0.9, rate: 0.7 });
    stage.nudge(great ? 0.05 : 0.018);
    const others = Object.values(t.parts).filter((p) => p.visible && (p.userData.group as number) > 0 && (p.userData.group as number) < level);
    await this.time.run(0.4, (k) => {
      const b = Math.exp(-5 * k) * Math.abs(Math.sin(k * Math.PI * 3)) * (great ? 0.05 : 0.03);
      at(b, 1);
      if (great) others.forEach((p) => { p.position.y = (p.userData.at as number[])[1] + b * 0.6; });
    });
    at(0, 1);
    if (great && t.parts.bell) sounds.play("bell", { gain: 0.7, rate: 1.4, pan });
    const balloon = great ? t.parts.balloon : null;
    if (balloon) {
      balloon.visible = true;
      balloon.userData.lift = 0;
      balloon.scale.setScalar(0.001);
      sounds.burner(pan);
      await this.time.run(0.7, (k) => balloon.scale.setScalar(own(balloon) * k), ease.out);
      await this.time.run(this.o.calm() ? 0.3 : 2.6, (k) => { balloon.userData.lift = k; }, ease.soft);
    }
    this.sync(i);
    await this.time.wait(0.35);
    this.camera.pace = 0.5;
  }
  /** Sold back: the houses are lifted out of their sockets. */
  private async lower(i: number, level: number) {
    const t = this.o.stage.towns[i];
    const parts = Object.values(t.parts).filter((p) => p.visible && (p.userData.group as number) > level);
    if (!parts.length) return;
    this.o.sounds.play("block", { gain: 0.6, rate: 1.3, pan: this.o.stage.panOf(t.group) });
    const v = t.uniforms.uStands.value as Vector4;
    await this.time.run(0.7, (k) => { for (const p of parts) { p.position.y = (p.userData.at as number[])[1] + k * 1.2; p.scale.setScalar((p.userData.scale as number) * (1 - 0.999 * Math.max(0, k * 2 - 1))); } (["x", "y", "z", "w"] as const).forEach((c, n) => { if (n >= level) v[c] = Math.min(v[c], 1 - k); }); }, ease.both);
    for (const p of parts) { p.visible = false; p.position.y = (p.userData.at as number[])[1]; p.scale.setScalar(p.userData.scale as number); }
  }
  /** The stalls stand where the market is today. */
  private market(now = false) {
    const to = FAMILY_TOWNS[this.g.calendar[0]].map((s) => STOP_INDEX.get(s.id)!);
    this.stalls.forEach((s, k) => {
      const t: Model = this.o.stage.towns[to[k]];
      const from = s.position.clone();
      const p = new Vector3(-0.4, 0.03, 0.76).applyAxisAngle(UP, t.group.rotation.y).add(t.group.position);
      const place = () => { s.visible = true; s.position.copy(p); s.rotation.y = t.group.rotation.y + 0.16; s.scale.setScalar(0.86); };
      if (now) return place();
      void this.time.run(0.45, (q) => { s.position.y = from.y + q * 1.4; s.scale.setScalar(0.86 * (1 - q * 0.999)); }, ease.in).then(async () => {
        place();
        await this.time.run(0.5, (q) => { s.position.y = p.y + (1 - q) * 1.4; s.scale.setScalar(0.86 * (0.001 + q * 0.999)); }, ease.in);
        this.o.sounds.play("plank", { gain: 0.3, rate: 1.2 + k * 0.08, pan: this.o.stage.panOf(s) });
      });
    });
  }
  /** The last day is over. */
  private async finish() {
    this.setRate(false);
    this.camera.pace = 1.1;
    this.aim("over");
    this.o.sounds.play("bell");
    await this.time.wait(1.4);
    this.g.winners.forEach((id) => void this.feel(this.g.players.findIndex((p) => p.id === id), "proud"));
    this.set({ over: true, busy: false });
  }
}
interface Told {
  lines: R.Line[];
  legs: R.Game["legs"];
  who: number;
  a: R.Game;
  b: R.Game;
}
