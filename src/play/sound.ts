// The table's sounds. Each touch is a short recorded take, never the same one twice running, a shade higher or
// lower and louder or softer each time, laid into one small room. Behind it the sea and the night, and a piano.
import counts from "./sounds.json";

export type Take = keyof typeof counts;
export interface Cue {
  gain?: number;
  /** 1 as recorded */
  rate?: number;
  /** -1 left, 1 right */
  pan?: number;
  delay?: number;
}
interface Logged extends Cue {
  t: number;
  name: Take;
  n: number;
}
const base = import.meta.env.BASE_URL + "sounds/";

/** Loudness of each kind beside the others, set by measuring the takes above 300 Hz: that is what small speakers and ears hear. */
const LEVEL: Record<Take, number> = { felt: 0.5, rim: 0.62, clack: 0.27, wood: 0.95, tile: 0.34, plank: 1, block: 1, coin: 0.56, purse: 0.16, paper: 0.37, slip: 0.42, stamp: 0.8, book: 0.3, cloth: 0.22, tea: 0.5, tap: 0.32, bell: 0.16, buzz: 0.19, coach: 0.6, flame: 0.8, goat: 0.4, horn: 0.26, ice: 0.09, key: 0.35, pen: 0.32, pour: 0.18, splash: 0.26 };
const BEDS = { sea: 0.05, night: 0.045 };
const TUNES = ["aria", "box", "slow", "canon"];
const MUSIC_LEVEL = 0.34;

export class Sounds {
  volume = 0.8;
  muted = false;
  music = true;
  /** Below 1 while somebody hurries on: many sounds at once are no pleasure. */
  hush = 1;
  /** Kept when a film is made, so the same sounds can be laid under it. */
  log: Logged[] = [];
  now: () => number = () => 0;
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private bus: AudioNode | null = null;
  private bytes = new Map<string, Promise<ArrayBuffer | null>>();
  private takes = new Map<string, AudioBuffer>();
  private last = new Map<string, number>();
  private piano: { el: HTMLAudioElement; gain: GainNode; tune: number; rest: number } | null = null;

  /** Fetch early, decode only once somebody has touched the page. A take that does not come is simply not heard. */
  fetch() {
    const get = (k: string) => this.bytes.set(k, fetch(`${base}${k}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null), () => null));
    for (const [name, n] of Object.entries(counts)) for (let i = 0; i < n; i += 1) get(`${name}-${i}`);
  }
  /** Call from the first press. */
  async start() {
    if (this.ctx) return void this.ctx.resume();
    this.ctx = new AudioContext({ latencyHint: "interactive" });
    this.out = this.ctx.createGain();
    this.out.gain.value = this.muted ? 0 : this.volume;
    this.bus = this.chain(this.ctx, this.out);
    this.out.connect(this.ctx.destination);
    void this.beds(this.ctx, this.out);
    this.tune();
    await this.decode(this.ctx);
  }
  set(volume: number, muted: boolean, music = this.music) {
    this.volume = volume;
    this.muted = muted;
    this.music = music;
    if (this.ctx && this.out) this.out.gain.setTargetAtTime(muted ? 0 : volume, this.ctx.currentTime, 0.04);
    this.tune();
  }
  sleep(on: boolean) {
    if (!this.ctx) return;
    void (on ? this.ctx.suspend() : this.ctx.resume());
    if (on) this.piano?.el.pause();
    else this.tune();
  }
  /** One piece after the other, with a silence between them. Loaded only when it is wanted. */
  private tune() {
    const { ctx } = this;
    if (!ctx) return;
    const want = this.music && !this.muted;
    if (!want) {
      const p = this.piano;
      if (!p) return;
      p.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
      clearTimeout(p.rest);
      p.rest = window.setTimeout(() => p.el.pause(), 900);
      return;
    }
    if (!this.piano) {
      const el = new Audio();
      el.preload = "none";
      const gain = ctx.createGain();
      gain.gain.value = 0;
      ctx.createMediaElementSource(el).connect(gain).connect(ctx.destination);
      const p = (this.piano = { el, gain, tune: 0, rest: 0 });
      el.src = `${import.meta.env.BASE_URL}music/${TUNES[0]}.mp3`;
      el.addEventListener("ended", () => {
        p.tune = (p.tune + 1) % TUNES.length;
        el.src = `${import.meta.env.BASE_URL}music/${TUNES[p.tune]}.mp3`;
        p.rest = window.setTimeout(() => { if (this.music && !this.muted) void el.play().catch(() => {}); }, 14000);
      });
    }
    clearTimeout(this.piano.rest);
    this.piano.gain.gain.setTargetAtTime(MUSIC_LEVEL * this.volume, ctx.currentTime, 0.8);
    void this.piano.el.play().catch(() => {});
  }
  private async bed(ctx: BaseAudioContext, name: string) {
    const r = await fetch(`${base}bed-${name}.mp3`);
    return ctx.decodeAudioData(await r.arrayBuffer());
  }
  /** The sea in the middle of the board and the night outside, both just there. */
  private async beds(ctx: BaseAudioContext, to: AudioNode, seconds?: number) {
    for (const [name, level] of Object.entries(BEDS)) {
      try {
        const src = ctx.createBufferSource();
        src.buffer = await this.bed(ctx, name);
        src.loop = true;
        // An mp3 has a breath of silence at both ends.
        src.loopStart = 0.06;
        src.loopEnd = src.buffer.duration - 0.06;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, ctx.currentTime);
        g.gain.linearRampToValueAtTime(level, ctx.currentTime + 3);
        src.connect(g).connect(to);
        src.start(0, 0.06);
        if (seconds) src.stop(seconds);
      } catch { /* a quiet room, then */ }
    }
  }
  private async decode(ctx: BaseAudioContext) {
    if (!this.bytes.size) this.fetch();
    await Promise.all([...this.bytes].map(async ([k, b]) => {
      const raw = await b;
      if (!raw) return;
      const a = await ctx.decodeAudioData(raw.slice(0));
      // An mp3 begins with a little silence; a touch must sound when it happens.
      const d = a.getChannelData(0);
      let i = 0;
      while (i < d.length - 1 && Math.abs(d[i]) < 0.02) i += 1;
      const from = Math.max(0, i - 40);
      const cut = ctx.createBuffer(1, d.length - from, a.sampleRate);
      cut.copyToChannel(d.subarray(from), 0);
      this.takes.set(k, cut);
    }));
  }
  /** Dry sound, a little of the room, and a limiter that is hardly ever needed. */
  private chain(ctx: BaseAudioContext, to: AudioNode): AudioNode {
    const bus = ctx.createGain();
    bus.gain.value = 1.7;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -9;
    comp.ratio.value = 5;
    comp.attack.value = 0.002;
    comp.release.value = 0.12;
    const room = ctx.createConvolver();
    const n = Math.floor(ctx.sampleRate * 0.42);
    const ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c += 1) {
      const d = ir.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < n; i += 1) {
        const k = i / n;
        lp += (Math.random() * 2 - 1 - lp) * (0.55 - 0.45 * k);
        d[i] = i < 180 ? 0 : lp * Math.exp(-7 * k) * 0.5;
      }
      for (const [ms, a] of [[4.1, 0.5], [7.7, 0.34], [11.3, 0.26], [17.9, 0.18]]) d[Math.floor(((ms + c * 0.9) / 1000) * ctx.sampleRate)] += a;
    }
    room.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.2;
    bus.connect(comp);
    bus.connect(room).connect(wet).connect(comp);
    // The very first instant of a knock is quicker than the limiter: round it off instead of cutting it.
    const half = ctx.createGain();
    half.gain.value = 0.4;
    const round = ctx.createWaveShaper();
    round.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh(((i - 1024) / 1024) * 2.5));
    round.oversample = "4x";
    comp.connect(half).connect(round).connect(to);
    return bus;
  }
  /** Glaze creeping over warm clay: something thick is poured, the crust ticks, small porcelain rings, higher and higher. */
  glaze(pan = 0) {
    this.play("pour", { gain: 0.9, rate: 0.62, pan });
    this.play("ice", { gain: 0.8, rate: 1.2, pan, delay: 0.5 });
    for (let i = 0; i < 13; i += 1) this.play("clack", { gain: 0.16 + 0.1 * Math.random(), rate: [1.5, 1.68, 1.89, 2.25, 2.52, 3][Math.min(5, Math.floor((i / 13) * 4.4 + Math.random() * 1.6))], pan: pan + (Math.random() - 0.5) * 0.5, delay: 0.3 + (i / 13) * 2.3 + Math.random() * 0.12 });
  }
  /** The flame under a balloon, twice. */
  burner(pan = 0) {
    this.play("flame", { gain: 1.1, rate: 0.6, pan });
    this.play("flame", { gain: 0.8, rate: 0.7, pan, delay: 1.5 });
  }
  play(name: Take, cue: Cue = {}) {
    const many = counts[name];
    const before = this.last.get(name) ?? -1;
    let n = Math.floor(Math.random() * (many - (before < 0 ? 0 : 1)));
    if (before >= 0 && n >= before) n += 1;
    n %= many;
    this.last.set(name, n);
    const c: Logged = { name, n, t: this.now() + (cue.delay ?? 0), gain: (cue.gain ?? 1) * this.hush * (0.86 + Math.random() * 0.28), rate: (cue.rate ?? 1) * (0.94 + Math.random() * 0.12), pan: Math.max(-0.8, Math.min(0.8, cue.pan ?? 0)) };
    this.log.push(c);
    if (this.log.length > 4000) this.log.splice(0, 2000);
    if (this.ctx && this.bus && this.ctx.state === "running") this.sound(this.ctx, this.bus, c, this.ctx.currentTime + (cue.delay ?? 0));
  }
  private sound(ctx: BaseAudioContext, bus: AudioNode, c: Logged, at: number) {
    const pan = ctx.createStereoPanner();
    pan.pan.value = c.pan!;
    pan.connect(bus);
    const buffer = this.takes.get(`${c.name}-${c.n}`);
    if (!buffer) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = c.rate!;
    const g = ctx.createGain();
    g.gain.value = c.gain! * LEVEL[c.name];
    src.connect(g).connect(pan);
    src.start(at);
  }
  /** The same sounds again, for a film: a WAV of `seconds`, from the log. */
  async render(from: number, seconds: number): Promise<Float32Array[]> {
    const ctx = new OfflineAudioContext(2, Math.ceil(48000 * seconds), 48000);
    this.takes.clear();
    await this.decode(ctx);
    const out = ctx.createGain();
    out.gain.value = 0.72;
    out.connect(ctx.destination);
    const bus = this.chain(ctx, out);
    await this.beds(ctx, out, seconds);
    if (this.music) {
      let t = 0.5;
      for (let i = 0; t < seconds; i += 1) {
        const r = await fetch(`${import.meta.env.BASE_URL}music/${TUNES[i % TUNES.length]}.mp3`);
        const src = ctx.createBufferSource();
        src.buffer = await ctx.decodeAudioData(await r.arrayBuffer());
        const g = ctx.createGain();
        g.gain.value = MUSIC_LEVEL;
        src.connect(g).connect(out);
        src.start(t);
        t += src.buffer.duration + 14;
      }
    }
    for (const c of this.log) if (c.t >= from && c.t < from + seconds) this.sound(ctx, bus, c, c.t - from);
    const b = await ctx.startRendering();
    return [b.getChannelData(0), b.getChannelData(1)];
  }
}
