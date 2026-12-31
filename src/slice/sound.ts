// The table's sounds. Each touch is a short recorded take, never the same one twice running, a shade higher or
// lower and louder or softer each time, laid into one small room. What runs or breathes is computed here.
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
type Made = "glaze" | "burner" | "sea";
interface Logged extends Cue {
  t: number;
  name: Take | Made;
  n: number;
}
const base = import.meta.env.BASE_URL + "sounds/";

/** Loudness of each kind beside the others, set by measuring the takes above 300 Hz: that is what small speakers and ears hear. */
const LEVEL: Record<Take, number> = { felt: 0.5, rim: 0.62, clack: 0.27, wood: 0.95, tile: 0.34, plank: 1, block: 1, coin: 0.56, purse: 0.16, paper: 0.37, slip: 0.42, stamp: 0.8, book: 0.3, cloth: 0.22, tea: 0.5, tap: 0.32 };

export class Sounds {
  volume = 0.8;
  muted = false;
  /** Kept when a film is made, so the same sounds can be laid under it. */
  log: Logged[] = [];
  now: () => number = () => 0;
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private bus: AudioNode | null = null;
  private bytes = new Map<string, Promise<ArrayBuffer>>();
  private takes = new Map<string, AudioBuffer>();
  private last = new Map<string, number>();

  /** Fetch early, decode only once somebody has touched the page. */
  fetch() {
    for (const [name, n] of Object.entries(counts)) for (let i = 0; i < n; i += 1) this.bytes.set(`${name}-${i}`, fetch(`${base}${name}-${i}.mp3`).then((r) => r.arrayBuffer()));
  }
  /** Call from the first press. */
  async start() {
    if (this.ctx) return void this.ctx.resume();
    this.ctx = new AudioContext({ latencyHint: "interactive" });
    this.out = this.ctx.createGain();
    this.out.gain.value = this.muted ? 0 : this.volume;
    this.bus = this.chain(this.ctx, this.out);
    this.out.connect(this.ctx.destination);
    this.hum(this.ctx, this.bus, 0);
    await this.decode(this.ctx);
  }
  set(volume: number, muted: boolean) {
    this.volume = volume;
    this.muted = muted;
    if (this.ctx && this.out) this.out.gain.setTargetAtTime(muted ? 0 : volume, this.ctx.currentTime, 0.04);
  }
  sleep(on: boolean) {
    if (this.ctx) void (on ? this.ctx.suspend() : this.ctx.resume());
  }
  private async decode(ctx: BaseAudioContext) {
    if (!this.bytes.size) this.fetch();
    await Promise.all([...this.bytes].map(async ([k, b]) => {
      const a = await ctx.decodeAudioData((await b).slice(0));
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
  private noise(ctx: BaseAudioContext, s: number) {
    const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * s), ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = b;
    return src;
  }
  /** A quiet room at night, and the sea in the middle of the board. */
  private hum(ctx: BaseAudioContext, to: AudioNode, at: number, length?: number) {
    const air = this.noise(ctx, 7.3);
    air.loop = true;
    const low = ctx.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 240;
    const ag = ctx.createGain();
    ag.gain.setValueAtTime(0, at);
    ag.gain.linearRampToValueAtTime(0.016, at + 2);
    air.connect(low).connect(ag).connect(to);
    const wash = this.noise(ctx, 5.9);
    wash.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 620;
    band.Q.value = 0.5;
    const wg = ctx.createGain();
    wg.gain.value = 0.003;
    const swell = ctx.createOscillator();
    swell.frequency.value = 0.13;
    const depth = ctx.createGain();
    depth.gain.value = 0.0022;
    swell.connect(depth).connect(wg.gain);
    wash.connect(band).connect(wg).connect(to);
    for (const n of [air, wash, swell]) {
      n.start(at);
      if (length) n.stop(at + length);
    }
  }
  play(name: Take | Made, cue: Cue = {}) {
    let n = 0;
    if (name in counts) {
      const many = counts[name as Take];
      const before = this.last.get(name) ?? -1;
      n = Math.floor(Math.random() * (many - (before < 0 ? 0 : 1)));
      if (before >= 0 && n >= before) n += 1;
      n %= many;
      this.last.set(name, n);
    }
    const c: Logged = { name, n, t: this.now() + (cue.delay ?? 0), gain: (cue.gain ?? 1) * (0.86 + Math.random() * 0.28), rate: (cue.rate ?? 1) * (0.94 + Math.random() * 0.12), pan: Math.max(-0.8, Math.min(0.8, cue.pan ?? 0)) };
    this.log.push(c);
    if (this.log.length > 4000) this.log.splice(0, 2000);
    if (this.ctx && this.bus && this.ctx.state === "running") this.sound(this.ctx, this.bus, c, this.ctx.currentTime + (cue.delay ?? 0));
  }
  private sound(ctx: BaseAudioContext, bus: AudioNode, c: Logged, at: number) {
    const pan = ctx.createStereoPanner();
    pan.pan.value = c.pan!;
    pan.connect(bus);
    if (c.name === "glaze") return this.glaze(ctx, pan, at, c.gain!);
    if (c.name === "burner") return this.burner(ctx, pan, at, c.gain!);
    if (c.name === "sea") return;
    const buffer = this.takes.get(`${c.name}-${c.n}`);
    if (!buffer) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = c.rate!;
    const g = ctx.createGain();
    g.gain.value = c.gain! * LEVEL[c.name as Take];
    src.connect(g).connect(pan);
    src.start(at);
  }
  /** Molten glass creeping over warm clay: a hiss that opens and closes, and small glass bells in a mode of our own. */
  private glaze(ctx: BaseAudioContext, to: AudioNode, at: number, gain: number) {
    const hiss = this.noise(ctx, 3.2);
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = 0.9;
    band.frequency.setValueAtTime(900, at);
    band.frequency.exponentialRampToValueAtTime(5200, at + 1.7);
    band.frequency.exponentialRampToValueAtTime(2400, at + 3);
    const hg = ctx.createGain();
    hg.gain.setValueAtTime(0, at);
    hg.gain.linearRampToValueAtTime(0.05 * gain, at + 0.7);
    hg.gain.linearRampToValueAtTime(0.035 * gain, at + 1.8);
    hg.gain.linearRampToValueAtTime(0, at + 3);
    hiss.connect(band).connect(hg).connect(to);
    hiss.start(at);
    for (let i = 0; i < 26; i += 1) {
      const t = at + 0.25 + (i / 26) * 2.3 + Math.random() * 0.1;
      const f = [587, 659, 784, 880, 1047, 1175, 1319, 1568][Math.min(7, Math.floor((i / 26) * 6 + Math.random() * 2.5))] * 2 * (1 + (Math.random() - 0.5) * 0.004);
      for (const [r, a, d] of [[1, 1, 0.5], [2.76, 0.32, 0.2], [5.4, 0.12, 0.08]]) {
        const o = ctx.createOscillator();
        o.frequency.value = f * r;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.02 * a * gain * (0.5 + Math.random() * 0.6), t + 0.002);
        g.gain.exponentialRampToValueAtTime(0.00001, t + d * (0.7 + Math.random() * 0.6));
        o.connect(g).connect(to);
        o.start(t);
        o.stop(t + d * 1.4);
      }
    }
  }
  /** The gas flame under a balloon, twice. */
  private burner(ctx: BaseAudioContext, to: AudioNode, at: number, gain: number) {
    for (const [s, d, k] of [[0, 0.7, 1], [1.3, 0.95, 0.8]]) {
      const n = this.noise(ctx, d + 0.2);
      const low = ctx.createBiquadFilter();
      low.type = "lowpass";
      low.frequency.setValueAtTime(500, at + s);
      low.frequency.linearRampToValueAtTime(1500, at + s + 0.12);
      low.frequency.linearRampToValueAtTime(380, at + s + d);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, at + s);
      g.gain.linearRampToValueAtTime(0.16 * gain * k, at + s + 0.06);
      g.gain.setTargetAtTime(0, at + s + d * 0.6, d * 0.14);
      n.connect(low).connect(g).connect(to);
      n.start(at + s);
    }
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
    this.hum(ctx, bus, 0, seconds);
    for (const c of this.log) if (c.t >= from && c.t < from + seconds) this.sound(ctx, bus, c, c.t - from);
    const b = await ctx.startRendering();
    return [b.getChannelData(0), b.getChannelData(1)];
  }
}
