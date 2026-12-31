// The figures. Each has its own weight and its own way of getting on: the kangal trots, the frog gathers itself and
// leaps, the bear rocks from one haunch to the other, the badger strides and looks at nobody, the orca dives, the pig
// trots with a clink inside, the coil glides, the tractor chugs.
// A figure is a few joints and one Pose, a handful of numbers. Steps, moods and gestures only change the numbers;
// once a frame the figure's `pose` turns them into joints. Nothing in there makes garbage.
import { Color, Group, MeshBasicMaterial, Object3D, Vector3, Vector4 } from "three";
import { clay } from "../scene/clay";
import { model } from "../scene/load";
import type { Stage } from "../scene/stage";
import type { Sounds, Take } from "./sound";
import { ease, mix, type Time } from "./time";

export const FIGURES = ["kangal", "frog", "bear", "badger", "orca", "pig", "coil", "tractor"] as const;
export type FigureId = (typeof FIGURES)[number];
export const COLOURS: Record<FigureId, string> = { kangal: "#a5301f", frog: "#d9981e", bear: "#1f5fa8", badger: "#e6dcc6", orca: "#1f8f86", pig: "#c65a86", coil: "#6c4aa0", tractor: "#4f8a34" };
export const SCALE = 0.42;
export type Mood = "pay" | "win" | "proud" | "sad";

/** Height of the walnut foot, and how far below the models lay what is seen only for a moment. */
const FOOT = 0.064;
const AWAY = 5;

interface Pose {
  /** Its own clock, and the beat of its tail, which hurries when it is glad. */
  s: number;
  beat: number;
  /** Where the head turns, and how far it is raised or lowered. */
  look: number;
  nod: number;
  /** 0 to 1: glad, low, walking. */
  joy: number;
  droop: number;
  go: number;
  /** Strides made; the legs swing by it. */
  stride: number;
  /** A leap on the spot. */
  leap: number;
  /** The gesture going on (-1: none), how far it has got, and how much of it is let through. */
  act: number;
  k: number;
  w: number;
  /** Closed eyes, 0 to 1. */
  shut: number;
  /** One ear, just now: 1 fading to 0. Above 0 the left. */
  twitch: number;
  /** The pig's coin: 0 in its slot, up to 1 above it. The coil's current, 0 to 1. */
  extra: number;
}
type Joints = Record<string, Object3D>;
type Knock = readonly [take: Take, gain: number, rate: number, delay?: number];
interface Way {
  /** What hangs on what; everything else stands on the foot. */
  hang?: Record<string, string>;
  /** Gestures: how long, and what is heard when. */
  acts: readonly { dur: number; heard?: readonly (readonly [at: number, take: Take, gain: number, rate: number])[] }[];
  pose: (j: Joints, r: Record<string, Vector3>, p: Pose) => void;
  /** One stop: seconds under way and at rest after it (the last one longer), strides, height, and how the piece leans. */
  dur: number;
  rest: number;
  end: number;
  strides: number;
  air: (k: number) => number;
  pace?: (k: number) => number;
  lean: (b: Object3D, p: Pose, k: number, side: number) => void;
  settle: (b: Object3D, p: Pose, k: number, side: number, last: boolean) => void;
  /** Heard under way, on landing, when it turns. */
  feet: readonly Knock[];
  land: readonly Knock[];
  turn: Knock;
  /** Height of a glad hop with foot and all; 0: it is glad in another way. */
  hop: number;
  heavy?: number;
}

const { sin, cos, abs, max, min, exp, PI } = Math;
const bow = (k: number) => sin(PI * min(1, max(0, k)));
const soft = (a: number, b: number, x: number) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** In over the first `a` of a gesture, held, and out again. */
const hold = (k: number, a = 0.2, b = a) => soft(0, a, k) * soft(1, 1 - b, k);
const flat = (b: Object3D) => { b.rotation.set(0, 0, 0); };
/** How much of gesture `n` there is now. */
const doing = (p: Pose, n: number) => (p.act === n ? p.w : 0);
const ears = (j: Joints, p: Pose, back: number, out: number) => {
  j.earL.rotation.set(-back, 0, out + max(0, p.twitch) * 0.5 * sin(p.twitch * 19));
  j.earR.rotation.set(-back, 0, -out + min(0, p.twitch) * 0.5 * sin(p.twitch * 19));
};
/** Diagonal pairs swing together. */
const trot = (j: Joints, p: Pose, reach: number) => {
  const a = sin(p.stride * PI * 2) * reach * p.go;
  j.frontL.rotation.x = j.hindR.rotation.x = a;
  j.frontR.rotation.x = j.hindL.rotation.x = -a;
  j.hindL.rotation.z = j.hindR.rotation.z = 0;
};

const WAYS: Record<FigureId, Way> = {
  kangal: {
    hang: { jaw: "head", earL: "head", earR: "head", lids: "head" },
    acts: [{ dur: 2.1, heard: [[0.3, "felt", 0.12, 1.7], [0.42, "felt", 0.1, 1.8], [0.54, "felt", 0.12, 1.7], [0.66, "felt", 0.08, 1.8]] }, { dur: 2.3 }, { dur: 1.1, heard: [[0.2, "cloth", 0.22, 1.5], [0.5, "cloth", 0.18, 1.6]] }],
    pose(j, _r, p) {
      const [scratch, yawn, shake] = [doing(p, 0) * hold(p.k, 0.18), doing(p, 1) * hold(p.k, 0.3), doing(p, 2) * hold(p.k, 0.15, 0.4)];
      const bob = p.go * abs(sin(p.stride * PI * 2));
      const rattle = sin(p.k * 1.1 * 58) * shake;
      j.all.position.y = FOOT + 0.035 * bob - 0.012 * yawn;
      j.all.rotation.set(0.1 * yawn + 0.03 * sin(p.stride * PI * 4) * p.go, -0.1 * scratch, 0.07 * scratch + rattle * 0.07);
      j.body.scale.set(1 + 0.012 * sin(p.s * 2.1), 1, 1);
      trot(j, p, 0.52);
      j.frontL.rotation.x -= 0.26 * yawn;
      j.frontR.rotation.x -= 0.26 * yawn;
      // The right hind leg: that is the side one sees.
      if (scratch > 0) j.hindR.rotation.set(-1.35 * scratch + 0.22 * sin(p.k * 62) * scratch, 0, -0.42 * scratch);
      j.head.rotation.set(0.04 * sin(p.s * 1.1) + p.nod + p.droop * 0.62 - 0.1 * p.joy - 0.42 * yawn + 0.16 * scratch - 0.08 * p.go + 0.05 * bob, p.look * (1 - p.go * 0.8) - 0.5 * scratch, p.look * 0.16 - 0.42 * scratch + rattle * 0.42);
      j.jaw.rotation.x = 0.62 * yawn + (0.2 + 0.07 * sin(p.s * 13)) * max(p.joy, p.go * 0.8) + 0.02;
      ears(j, p, 0.25 * p.go * sin(p.stride * PI * 4) + 0.2 * yawn, 0.3 * abs(rattle) * 2 - 0.12 * p.droop);
      if (yawn > 0.6) j.lids.visible = true;
      j.tail.rotation.set(-1.5 * p.droop, 0.12 * sin(p.s * 1.3), (0.05 + 0.42 * max(p.joy, 0.35 * p.go)) * sin(p.beat) - 0.1 * shake * sin(p.k * 60));
    },
    dur: 0.4, rest: 0.05, end: 0.24, strides: 1.5, air: (k) => 0.055 * bow(k), pace: (k) => mix(k, ease.soft(k), 0.6),
    lean(b, _p, k, side) { b.rotation.set(0.05 * sin(k * PI * 2), 0, side * 0.045 * bow(k)); },
    settle(b, _p, k, side, last) { b.rotation.set(0, 0, last ? side * 0.05 * cos(k * PI * 3) * (1 - k) : 0); },
    feet: [["tap", 0.5, 1.25, 0.02], ["tap", 0.4, 1.4, 0.15], ["tap", 0.5, 1.25, 0.28]], land: [["wood", 0.62, 1.1]], turn: ["wood", 0.3, 1.25], hop: 0.13,
  },
  frog: {
    hang: { lids: "body" },
    acts: [{ dur: 1.7, heard: [[0.12, "slip", 0.05, 0.7], [0.55, "slip", 0.05, 0.75]] }, { dur: 1.9, heard: [[0.14, "tile", 0.16, 1.2], [0.86, "tile", 0.14, 1.25]] }, { dur: 2.6 }],
    pose(j, _r, p) {
      const [puff, shift, doze] = [doing(p, 0) * hold(p.k, 0.1), doing(p, 1), doing(p, 2) * hold(p.k, 0.25)];
      // It only breathes, and sometimes gulps.
      const b = sin(p.s * 1.9) * 0.012 + max(0, sin(p.s * 0.7) - 0.96) * 0.6 + puff * 0.055 * (0.5 - 0.5 * cos(p.k * PI * 4)) - 0.012 * doze;
      const q = p.leap;
      const hop = shift * (bow(p.k / 0.16) + bow((p.k - 0.72) / 0.16));
      j.body.scale.set((1 + b * 0.8) * (1 + 0.55 * max(0, -q)) * (1 - 0.35 * max(0, q)), (1 - p.droop * 0.12 + b * 0.5) * (1 + q), (1 + b * 0.8) * (1 + 0.55 * max(0, -q)));
      j.body.rotation.set(p.droop * 0.06, p.look * 0.2 + shift * 0.5 * hold(p.k, 0.16), 0);
      j.body.position.y = 0.06 * hop;
      const lid = max(p.shut, doze * 0.62, p.droop * 0.5);
      j.lids.visible = lid > 0.03;
      j.lids.rotation.x = -1.75 * (1 - lid);
    },
    dur: 0.34, rest: 0.07, end: 0.34, strides: 0, air: (k) => 0.52 * 4 * k * (1 - k),
    lean(b, p, k) {
      p.leap = 0.16 * bow(k * 1.6) - 0.2 * max(0, 0.2 - k) * 5;
      b.rotation.x = mix(-0.42, 0.34, k) * bow(k) ** 0.5;
    },
    settle(b, p, k, _side, last) { b.rotation.x = 0; p.leap = -0.2 * exp(-4 * k) * cos(k * (last ? 13 : 7)) * (1 - k); },
    feet: [["slip", 0.12, 1.6]], land: [["tile", 1.15, 0.82], ["felt", 0.5, 0.8]], turn: ["tile", 0.32, 1.25], hop: 0.13, heavy: 0.012,
  },
  bear: {
    hang: { earL: "head", earR: "head", lids: "head" },
    acts: [{ dur: 2.4, heard: [[0.28, "cloth", 0.13, 0.9], [0.45, "cloth", 0.12, 0.95], [0.62, "cloth", 0.13, 0.9]] }, { dur: 2.9 }, { dur: 2.2, heard: [[0.3, "slip", 0.04, 1.9], [0.42, "slip", 0.04, 2]] }],
    pose(j, _r, p) {
      const [rub, stretch, sniff] = [doing(p, 0) * hold(p.k, 0.2), doing(p, 1) * hold(p.k, 0.32), doing(p, 2) * hold(p.k, 0.22)];
      const sway = sin(p.stride * PI) * p.go;
      const breath = 0.014 * sin(p.s * 1.25);
      j.all.position.y = FOOT;
      j.all.rotation.set(-0.07 * stretch + 0.05 * p.droop, 0.1 * sway, 0.02 * sin(p.s * 0.6) * (1 - p.go));
      j.body.scale.set(1 + breath, 1 + breath * 0.4, 1 + breath * 1.3);
      j.legL.rotation.x = -0.3 * max(0, sway) - 0.12 * stretch - 0.1 * p.joy * (0.5 + 0.5 * sin(p.s * 11));
      j.legR.rotation.x = -0.3 * max(0, -sway) - 0.12 * stretch - 0.1 * p.joy * (0.5 - 0.5 * sin(p.s * 11));
      // Arms: on the belly; swinging; one rubbing; both up and out in a stretch.
      const clap = p.joy * (0.5 + 0.5 * sin(p.s * 12));
      j.armL.rotation.set(-0.35 * sway - 1.8 * stretch - 0.5 * p.joy, 0.35 * clap, 0.7 * stretch + 0.1 * p.go);
      j.armR.rotation.set(0.35 * sway - 1.8 * stretch - 0.5 * p.joy + 0.14 * rub * sin(p.k * 34), -0.2 * rub - 0.35 * clap, -0.7 * stretch - 0.16 * rub * cos(p.k * 34) - 0.1 * p.go);
      j.head.rotation.set(0.03 * sin(p.s * 1.25) + p.nod * 0.8 + 0.5 * p.droop - 0.12 * p.joy - 0.4 * stretch + 0.2 * rub - 0.3 * sniff + 0.05 * sniff * sin(p.k * 48), p.look * 0.85 * (1 - 0.7 * p.go) + 0.3 * sniff * sin(p.k * 7), p.look * 0.1 - 0.16 * rub - 0.5 * sway * 0.2);
      ears(j, p, 0.35 * p.droop, 0.15 * p.droop);
      if (stretch > 0.5) j.lids.visible = true;
    },
    dur: 0.42, rest: 0.06, end: 0.34, strides: 1, air: (k) => 0.085 * bow(k), pace: ease.soft,
    lean(b, _p, k, side) { b.rotation.set(0.05 * sin(k * PI * 2), 0, side * 0.17 * bow(k ** 0.9)); },
    settle(b, _p, k, side, last) { b.rotation.set(0, 0, -side * (last ? 0.05 : 0.025) * sin(k * PI * (last ? 2 : 1)) * (1 - k)); },
    feet: [["cloth", 0.12, 0.8]], land: [["wood", 1, 0.72], ["felt", 0.8, 0.7]], turn: ["wood", 0.4, 0.8], hop: 0.07, heavy: 0.014,
  },
  badger: {
    hang: { earL: "head", earR: "head", lids: "head" },
    acts: [{ dur: 1.7, heard: [[0.2, "felt", 0.16, 1.6], [0.33, "felt", 0.14, 1.7], [0.46, "felt", 0.16, 1.6], [0.59, "felt", 0.13, 1.7], [0.72, "felt", 0.12, 1.6]] }, { dur: 2.6 }, { dur: 1, heard: [[0.2, "cloth", 0.14, 1.7]] }],
    pose(j, _r, p) {
      const [dig, stare, shake] = [doing(p, 0) * hold(p.k, 0.15), doing(p, 1) * hold(p.k, 0.14), doing(p, 2) * hold(p.k, 0.15, 0.4)];
      const swing = sin(p.stride * PI * 2) * p.go;
      const rattle = sin(p.k * 52) * shake;
      // It is seldom sorry.
      const low = p.droop * 0.45;
      j.all.position.y = FOOT + 0.02 * p.go * abs(swing);
      j.all.rotation.set(0.09 * dig - 0.05 * stare, 0.1 * swing + rattle * 0.05, 0.05 * swing + rattle * 0.08);
      j.body.scale.set(1 + 0.012 * sin(p.s * 2.4), 1, 1);
      trot(j, p, 0.62);
      j.frontL.rotation.x += dig * (-0.35 + 0.55 * sin(p.k * 40));
      j.frontR.rotation.x += dig * (-0.35 - 0.55 * sin(p.k * 40));
      j.head.rotation.set(0.03 * sin(p.s * 1.7) + p.nod * 0.7 + low * 0.6 + 0.3 * dig - 0.42 * stare - 0.16 * p.joy + 0.06 * p.go, p.look * (1 - p.go) * (1 - stare) - 0.16 * swing + 0.35 * low, rattle * 0.3 + 0.2 * stare * sin(p.k * 5));
      ears(j, p, 0.3 * p.go, 0);
      j.tail.rotation.set(-0.35 * p.go - 0.9 * low + 0.25 * stare + 0.2 * p.joy, 0, 0.1 * sin(p.s * 1.6) - 0.3 * swing + p.joy * 0.4 * sin(p.s * 12));
    },
    dur: 0.36, rest: 0.03, end: 0.2, strides: 1.5, air: (k) => 0.03 * bow(k), pace: (k) => mix(k, ease.soft(k), 0.35),
    lean(b, _p, k) { b.rotation.set(0.06 * sin(k * PI * 2), 0, 0); },
    settle(b, _p, k, _side, last) { b.rotation.set(last ? 0.07 * sin(k * PI * 2) * (1 - k) : 0, 0, 0); },
    feet: [["tap", 0.55, 1, 0.01], ["tap", 0.5, 1.1, 0.12], ["tap", 0.55, 1, 0.24]], land: [["wood", 0.66, 0.95]], turn: ["wood", 0.34, 1.05], hop: 0.09,
  },
  orca: {
    hang: { body: "swim", tail: "swim", finL: "swim", finR: "swim" },
    acts: [{ dur: 2.8, heard: [[0.8, "felt", 0.16, 1.3]] }, { dur: 1.7, heard: [[0.34, "tile", 0.18, 1.35], [0.62, "tile", 0.16, 1.4]] }, { dur: 2.4 }],
    pose(j, r, p) {
      const [roll, slap, peek] = [doing(p, 0) * hold(p.k, 0.3), doing(p, 1) * hold(p.k, 0.2), doing(p, 2) * hold(p.k, 0.3)];
      const swell = sin(p.s * 1.15);
      // leap: above 0 out of the water, below 0 into it.
      const q = p.leap + 0.35 * peek;
      const beat = sin(p.beat * 0.6) * (0.09 + 0.16 * p.joy);
      j.swim.position.y = r.swim.y + 0.018 * swell + 0.26 * q - 0.075 * p.droop;
      j.swim.rotation.set(0.035 * sin(p.s * 1.15 - 0.9) + p.nod * 0.5 + 0.3 * p.droop - 0.3 * peek + p.stride, p.look * 0.3 * (1 - p.go), 0.05 * sin(p.s * 0.83) - 0.75 * roll);
      j.tail.rotation.set(beat + 0.5 * slap * sin(p.k * PI * 7) - 0.4 * p.go * q, 0, 0);
      j.finL.rotation.set(0, 0, 0.1 * swell + 0.35 * p.go + 0.3 * p.joy * sin(p.s * 9));
      j.finR.rotation.set(0, 0, -0.1 * swell - 0.35 * p.go - 0.4 * roll * sin(p.k * 26) - 0.3 * p.joy * sin(p.s * 9));
      const w = 1 - 0.3 * max(0, q) - 0.75 * min(0, q) + 0.02 * sin(p.s * 1.15 + 1);
      j.wave.scale.set(1, w, 1);
    },
    dur: 0.44, rest: 0.09, end: 0.38, strides: 0, air: (k) => 0.12 * bow(k), pace: (k) => mix(k, ease.soft(k), 0.5),
    lean(b, p, k) {
      p.leap = 1.45 * 4 * k * (1 - k) - 0.3 * soft(0.8, 1, k);
      p.stride = mix(-0.85, 0.85, k) * bow(k) ** 0.6;
      b.rotation.x = 0.05 * sin(k * PI * 2);
    },
    settle(b, p, k, _side, last) { flat(b); p.stride = 0; p.leap = -0.3 * exp(-3 * k) * cos(k * (last ? 11 : 4)) * (1 - k); },
    feet: [["cloth", 0.2, 1.3]], land: [["felt", 0.8, 1.1], ["tile", 0.55, 1.05], ["cloth", 0.32, 1.1, 0.03]], turn: ["tile", 0.26, 1.1], hop: 0, heavy: 0.006,
  },
  pig: {
    acts: [{ dur: 1.5, heard: [[0.2, "coin", 0.1, 0.8], [0.42, "coin", 0.08, 0.85], [0.62, "coin", 0.08, 0.8]] }, { dur: 2.4, heard: [[0.3, "slip", 0.04, 1.7], [0.44, "slip", 0.04, 1.8], [0.58, "slip", 0.04, 1.7]] }, { dur: 1.3 }],
    pose(j, r, p) {
      const [rump, root, flick] = [doing(p, 0) * hold(p.k, 0.2), doing(p, 1) * hold(p.k, 0.25), doing(p, 2) * hold(p.k, 0.2)];
      const wag = sin(p.k * 38) * rump;
      const bob = p.go * abs(sin(p.stride * PI * 2));
      const b = 0.01 * sin(p.s * 2.3);
      j.all.position.y = FOOT + 0.03 * bob;
      j.all.rotation.set(0.15 * root + 0.1 * p.droop - 0.06 * p.joy, p.look * 0.16 * (1 - p.go) + 0.24 * wag, 0.05 * sin(p.stride * PI * 2) * p.go + 0.04 * wag);
      j.all.scale.set(1 + b, 1 - b - 0.03 * p.droop + 0.02 * bob, 1 + b);
      trot(j, p, 0.55);
      const sniff = max(root, soft(0.86, 0.95, sin(p.s * 0.9)) * 0.7);
      j.snout.position.set(r.snout.x, r.snout.y + 0.005 * sniff * sin(p.s * 21), r.snout.z + 0.006 * sniff * sin(p.s * 25));
      j.snout.scale.setScalar(1 + 0.05 * sniff * sin(p.s * 21));
      ears(j, p, -0.55 * p.droop + 0.25 * p.go * sin(p.stride * PI * 4) + 0.35 * flick * sin(p.k * 30), 0.12 * p.joy * sin(p.s * 10));
      // A spring of brass wire: it goes on trembling.
      j.tail.rotation.set(0.12 * sin(p.s * 3.1) + 0.25 * p.go * sin(p.s * 31), 0.3 * wag, 0.25 * sin(p.s * 1.4) + 1.6 * p.joy * sin(p.s * 7));
      j.tail.scale.set(1, 1, 1 + 0.18 * p.go * sin(p.s * 27) + 0.3 * p.joy + 0.35 * p.droop);
      j.coin.position.y = r.coin.y + 0.012 * bob + 0.42 * p.extra;
      j.coin.rotation.set(0, 0, 0.09 * sin(p.stride * PI * 4) * p.go + 0.08 * wag);
      j.lids.visible = p.shut > 0.5 || p.droop > 0.75;
    },
    dur: 0.38, rest: 0.05, end: 0.24, strides: 2, air: (k) => 0.05 * bow(k), pace: (k) => mix(k, ease.soft(k), 0.5),
    lean(b, _p, k) { b.rotation.set(0.05 * sin(k * PI * 2), 0, 0); },
    settle(b, _p, k, side, last) { b.rotation.set(0, 0, last ? side * 0.04 * cos(k * PI * 3) * (1 - k) : 0); },
    feet: [["tap", 0.34, 1.5, 0.02], ["tap", 0.3, 1.65, 0.11], ["tap", 0.34, 1.5, 0.2], ["tap", 0.3, 1.65, 0.29], ["coin", 0.09, 0.8, 0.12]], land: [["tile", 0.62, 1.12], ["coin", 0.16, 0.76, 0.03]], turn: ["tile", 0.26, 1.35], hop: 0.11,
  },
  coil: {
    hang: { spark1: "ring", spark2: "ring", spark3: "ring" },
    acts: [{ dur: 2.2, heard: [[0.5, "rim", 0.1, 1.9], [0.68, "rim", 0.08, 2]] }, { dur: 1.8, heard: [[0.12, "clack", 0.06, 2], [0.5, "clack", 0.05, 2]] }],
    pose(j, r, p) {
      const [charge, jump] = [doing(p, 0) * hold(p.k, 0.45, 0.15), doing(p, 1) * hold(p.k, 0.1)];
      const hum = p.extra;
      j.all.position.set(0.0022 * hum * sin(p.s * 71), FOOT, 0);
      j.all.rotation.set(0, 0, 0);
      j.ring.position.y = r.ring.y + 0.004 * sin(p.s * 1.7) + 0.03 * max(p.joy, charge) - 0.012 * p.droop;
      j.ring.rotation.set(0.07 * p.droop, p.s * 0.22 + p.stride, 0.09 * p.droop + 0.012 * hum * sin(p.s * 43));
      const v = min(1, max(0, 0.34 + 0.035 * sin(p.s * 2.3) + 0.02 * sin(p.s * 7.1) + p.look * 0.12 + 0.55 * hum + 0.3 * charge + 0.3 * jump * sin(p.k * 22) - 0.34 * p.droop));
      j.needle.quaternion.setFromAxisAngle(DIAL, 1.15 - 2.3 * v);
    },
    dur: 0.42, rest: 0.03, end: 0.26, strides: 0.4, air: (k) => 0.03 * hold(k, 0.25), pace: (k) => mix(k, ease.soft(k), 0.75),
    lean(b, p, k) { p.extra = max(p.extra, 0.6 * bow(k)); b.rotation.set(0.085 * sin(k * PI * 2), 0, 0); },
    settle(b, _p, k, _side, last) { b.rotation.set(last ? -0.04 * sin(k * PI * 2) * (1 - k) : 0, 0, 0); },
    feet: [["slip", 0.24, 0.62]], land: [["rim", 0.3, 0.9], ["wood", 0.3, 1.2]], turn: ["slip", 0.16, 0.8], hop: 0,
  },
  tractor: {
    hang: { pipe: "body", key: "body", wheel: "body", flap: "pipe" },
    acts: [{ dur: 1.9, heard: [[0.12, "felt", 0.2, 0.9], [0.24, "felt", 0.2, 1], [0.35, "felt", 0.22, 1.1], [0.45, "felt", 0.22, 1.2], [0.54, "felt", 0.22, 1.3], [0.63, "felt", 0.2, 1.3], [0.74, "felt", 0.16, 1.1], [0.88, "felt", 0.12, 0.9]] }, { dur: 2, heard: [[0.1, "clack", 0.05, 1.9], [0.2, "clack", 0.05, 2], [0.3, "clack", 0.05, 1.9], [0.4, "clack", 0.05, 2], [0.5, "clack", 0.05, 1.9], [0.6, "clack", 0.05, 2]] }, { dur: 2.2, heard: [[0.15, "felt", 0.14, 1.1], [0.6, "felt", 0.14, 1.1]] }],
    pose(j, _r, p) {
      const [rev, wind, shunt] = [doing(p, 0) * hold(p.k, 0.3), doing(p, 1) * hold(p.k, 0.15), doing(p, 2)];
      const work = min(1, rev + p.go + p.joy * 0.8);
      // Small thumps of one cylinder: slow when it idles, quick when it works.
      const beat = sin(p.s * 17 + sin(p.s * 0.9) * 0.8);
      const thump = max(0, beat) ** 3 * (0.35 + 0.9 * work) * (1 - 0.85 * p.droop);
      const there = shunt * 0.07 * sin(p.k * PI * 2) * hold(p.k, 0.15);
      j.all.position.set(0, FOOT, there);
      j.all.rotation.x = -0.24 * p.leap;
      j.body.position.y = 0.009 * thump - 0.012 * p.droop;
      j.body.rotation.set(0.05 * p.droop - 0.012 * thump, 0, 0.007 * sin(p.s * 23) * (0.3 + work));
      j.pipe.rotation.set(0.02 * thump, 0, 0.05 * thump * sin(p.s * 31));
      j.flap.rotation.x = -0.9 * thump - 0.1;
      const roll = p.stride + there * 4;
      j.rear.rotation.x = roll;
      j.front.rotation.x = roll * 1.85;
      j.wheel.rotation.y = 0.5 * p.look * (1 - p.go) + 0.3 * shunt * sin(p.k * 9);
      j.key.rotation.z = 0.6 + p.s * 0.35 + roll * 0.4 + wind * p.k * 9;
    },
    dur: 0.4, rest: 0.03, end: 0.3, strides: 7.4, air: () => 0, pace: (k) => mix(k, ease.soft(k), 0.6),
    lean(b, _p, k) { b.rotation.set(-0.055 * bow(k * 1.9) + 0.045 * bow((k - 0.6) / 0.4), 0, 0.012 * sin(k * 40)); },
    settle(b, _p, k, _side, last) { b.rotation.set(last ? 0.035 * cos(k * PI * 2.5) * (1 - k) : 0, 0, 0); },
    feet: [["felt", 0.42, 0.95, 0], ["felt", 0.36, 1.1, 0.09], ["felt", 0.42, 1.05, 0.18], ["felt", 0.36, 1.15, 0.27]], land: [["clack", 0.12, 0.85], ["felt", 0.5, 0.8]], turn: ["felt", 0.4, 1], hop: 0,
  },
};
/** The needle turns about the slanting face of the meter. */
const DIAL = new Vector3(0, cos(0.98), sin(0.98));
/** Joints that have no model of their own. */
const EXTRA: Partial<Record<FigureId, Record<string, [number, number, number]>>> = { orca: { swim: [0, 0.6, 0] } };
const SPARKS = ["spark1", "spark2", "spark3"];

export class Figure {
  group = new Group();
  /** Tilts and squashes about the foot. */
  body = new Group();
  private joints: Joints = {};
  private rest: Record<string, Vector3> = {};
  private p: Pose = { s: Math.random() * 90, beat: Math.random() * 6, look: 0, nod: 0, joy: 0, droop: 0, go: 0, stride: 0, leap: 0, act: -1, k: 0, w: 0, shut: 0, twitch: 0, extra: 0 };
  private way: Way;
  private lookGoal = 0;
  private nodGoal = 0;
  private joyGoal = 0;
  private droopGoal = 0;
  private hop = 0;
  /** Seconds until it looks elsewhere, blinks, moves an ear, does something, throws a spark. */
  private nextLook = 1 + Math.random() * 3;
  private nextBlink = 1 + Math.random() * 4;
  private nextTwitch = 2 + Math.random() * 6;
  private nextAct = 5 + Math.random() * 14;
  private nextZap = 3 + Math.random() * 5;
  private zap = 0;
  private flicker = 0;
  private busy = 0;
  private moods = 0;
  heading = 0;
  id: FigureId;
  private stage: Stage;
  private time: Time;
  private sounds: Sounds;
  private calm: () => boolean;
  constructor(id: FigureId, stage: Stage, time: Time, sounds: Sounds, calm: () => boolean) {
    this.id = id;
    this.way = WAYS[id];
    this.stage = stage;
    this.time = time;
    this.sounds = sounds;
    this.calm = calm;
  }
  async build() {
    const [f, s] = await Promise.all([model(this.id), model("stand", clay())]);
    const c = new Color(COLOURS[this.id]);
    s.material.u.uTint.value = new Vector4(c.r, c.g, c.b, 1);
    // Lamps burn from the start.
    f.material.u.uLit.value = 1;
    this.body.add(s.parts.body);
    const { hang = {} } = this.way;
    const at: Record<string, Vector3> = { all: new Vector3() };
    const joint = (name: string, p: Vector3) => {
      const g = new Group();
      if (p.y < -1) {
        p.y += AWAY;
        g.visible = false;
      }
      at[name] = p;
      this.joints[name] = g;
      return g;
    };
    this.body.add(joint("all", at.all));
    for (const [k, v] of Object.entries(EXTRA[this.id] ?? {})) joint(k, new Vector3(...v));
    for (const [k, m] of Object.entries(f.parts)) {
      joint(k, m.position.clone()).add(m);
      m.position.set(0, 0, 0);
    }
    for (const [k, g] of Object.entries(this.joints)) {
      if (k === "all") continue;
      const on = hang[k] ?? "all";
      this.joints[on].add(g);
      g.position.copy(at[k]).sub(at[on]);
      this.rest[k] = g.position.clone();
    }
    this.joints.all.position.y = FOOT;
    if (this.id === "coil")
      for (const k of SPARKS) {
        const m = f.parts[k];
        m.material = new MeshBasicMaterial({ color: new Color(5.2, 4.2, 8.5) });
        m.castShadow = m.receiveShadow = false;
      }
    this.group.add(this.body);
    this.group.scale.setScalar(SCALE);
    this.stage.add(this.group);
    this.breathe(0);
    this.stage.ticks.push(this.tick);
    return this;
  }
  private tick = (dt: number) => this.breathe(dt);
  /** Taken off the table for good, without a word. */
  remove() {
    this.group.removeFromParent();
    const at = this.stage.ticks.indexOf(this.tick);
    if (at >= 0) this.stage.ticks.splice(at, 1);
  }
  /** Once a frame: let the numbers drift to where they want to be, then set the joints. */
  private breathe(dt: number) {
    if (!this.group.visible) return;
    const { p } = this;
    const still = this.calm();
    // With reduced motion there is only slow breath.
    const run = still ? dt * 0.25 : dt;
    p.s += run;
    p.beat += run * (3 + 11 * soft(0.2, 0.6, max(p.joy, 0.35 * p.go)));
    this.nextLook -= dt;
    if (this.nextLook < 0) {
      this.nextLook = 1.6 + Math.random() * 3.4;
      const ahead = still || Math.random() < 0.35;
      this.lookGoal = ahead ? 0 : (Math.random() - 0.5) * 1.3;
      this.nodGoal = ahead ? 0 : (Math.random() - 0.6) * 0.24;
    }
    const q = 1 - exp(-dt * 7);
    p.look += (this.lookGoal - p.look) * q;
    p.nod += (this.nodGoal - p.nod) * q;
    p.joy += (this.joyGoal - p.joy) * q;
    p.droop += (this.droopGoal - p.droop) * q;
    p.go += ((this.busy && !still ? 1 : 0) - p.go) * (1 - exp(-dt * 16));
    this.nextBlink -= dt;
    if (this.nextBlink < -0.13) this.nextBlink = Math.random() < 0.2 ? 0.14 : 1.8 + Math.random() * 4.6;
    p.shut = this.nextBlink < 0 && !still ? bow(-this.nextBlink / 0.13) : 0;
    if (!still) this.stir(dt);
    else p.act = -1;
    if (this.joints.lids) this.joints.lids.visible = p.shut > 0.5;
    this.way.pose(this.joints, this.rest, p);
    if (this.id === "coil") this.sparkle(dt, still);
    this.body.position.y = this.hop;
  }
  /** Ears, and now and then a longer gesture. */
  private stir(dt: number) {
    const { p } = this;
    this.nextTwitch -= dt;
    if (this.nextTwitch < 0) {
      this.nextTwitch = 2.5 + Math.random() * 7;
      p.twitch = Math.random() < 0.5 ? 1 : -1;
    }
    p.twitch = p.twitch > 0 ? max(0, p.twitch - dt * 2.6) : min(0, p.twitch + dt * 2.6);
    const free = !this.busy && this.joyGoal === 0 && this.droopGoal === 0;
    if (p.act < 0) {
      if (free) this.nextAct -= dt;
      if (this.nextAct < 0) this.begin(Math.floor(Math.random() * this.way.acts.length));
      return;
    }
    const act = this.way.acts[p.act];
    const before = p.k;
    p.k += dt / act.dur;
    p.w = free ? p.w : max(0, p.w - dt * 9);
    if (act.heard && p.w > 0.5) for (let i = 0; i < act.heard.length; i += 1) {
      const h = act.heard[i];
      if (h[0] > before && h[0] <= p.k) this.sounds.play(h[1], { gain: h[2], rate: h[3], pan: this.pan() });
    }
    if (p.k >= 1 || p.w <= 0) p.act = -1;
  }
  private begin(n: number) {
    Object.assign(this.p, { act: n, k: 0, w: 1 });
    this.nextAct = 8 + Math.random() * 12;
  }
  /** The coil's sparks: a few crooked flashes in a third of a second. */
  private sparkle(dt: number, still: boolean) {
    const { p, joints } = this;
    p.extra = max(0, p.extra - dt * 1.9);
    this.nextZap -= dt;
    if (!still && (this.nextZap < 0 || (p.act === 0 && p.k > 0.45 && p.k < 0.8 && this.zap <= 0))) this.strike(0.26);
    if (this.zap <= 0) return;
    this.zap -= dt;
    this.flicker -= dt;
    if (this.flicker > 0 && this.zap > 0) return;
    this.flicker = 0.035 + Math.random() * 0.05;
    const on = this.zap > 0 ? Math.floor(Math.random() * 3.6) : 9;
    for (let i = 0; i < 3; i += 1) {
      const g = joints[SPARKS[i]];
      g.visible = i === on;
      if (i === on) {
        g.rotation.y = Math.random() * 6.283;
        g.scale.set(1, 0.8 + Math.random() * 0.4, 1);
      }
    }
  }
  private strike(dur: number) {
    this.zap = dur;
    this.flicker = 0;
    this.p.extra = 1;
    this.nextZap = 5 + Math.random() * 8;
    this.sounds.play("rim", { gain: 0.07, rate: 2, pan: this.pan() });
  }
  /** Position on the board without any walking. */
  put(p: Vector3, heading: number) {
    this.group.position.copy(p);
    this.heading = heading;
    this.group.rotation.y = heading;
  }
  private pan = () => this.stage.panOf(this.group);
  private knock(k: Knock, loud = 1) {
    this.sounds.play(k[0], { gain: k[1] * loud, rate: k[2], delay: k[3], pan: this.pan() });
  }
  async turn(to: number, dur = 0.3) {
    const from = this.heading;
    let d = (to - from) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    if (Math.abs(d) < 0.02) return;
    this.heading = to;
    const still = this.calm();
    const { p } = this;
    const strides = still || this.id === "orca" || this.id === "frog" ? 0 : Math.round(1 + Math.abs(d)) * (this.id === "tractor" ? 1.2 : 1);
    const s = p.stride;
    this.busy += 1;
    await this.time.run(dur, (k) => {
      this.group.rotation.y = from + d * k;
      if (still) return;
      this.body.rotation.z = Math.sin(k * Math.PI) * 0.06 * Math.sign(d);
      if (strides) p.stride = s + strides * k;
    }, ease.soft);
    this.busy -= 1;
    this.knock(this.way.turn);
  }
  /** One stop further. `last`: it stays here. */
  async step(to: Vector3, n: number, last: boolean) {
    const from = this.group.position.clone();
    const heading = Math.atan2(to.x - from.x, to.z - from.z);
    const { way, p, group: g, body: b } = this;
    if (this.calm()) {
      await this.time.wait(0.12);
      this.put(to, heading);
      this.knock(way.land[0], 0.7);
      return;
    }
    await this.turn(heading, 0.16);
    this.busy += 1;
    if (this.id === "frog") await this.time.run(0.1, (k) => { p.leap = -0.2 * k; }, ease.out);
    const side = n % 2 ? 1 : -1;
    // The bear puts down the haunch it leans on.
    const s = this.id === "bear" ? 1 - (n % 2) : p.stride;
    const pace = way.pace ?? ease.line;
    for (const k of way.feet) this.knock(k);
    await this.time.run(way.dur, (k) => {
      g.position.lerpVectors(from, to, pace(k));
      g.position.y = mix(from.y, to.y, k) + way.air(k);
      p.stride = s + way.strides * k;
      way.lean(b, p, k, side);
    });
    g.position.copy(to);
    for (const k of way.land) this.knock(k, last ? 1.3 : 1);
    if (way.heavy) this.stage.nudge(way.heavy);
    // On the last stop the legs stand still while the piece comes to rest.
    if (last) this.busy -= 1;
    await this.time.run(last ? way.end : way.rest, (k) => way.settle(b, p, k, side, last));
    if (!last) this.busy -= 1;
  }
  async feel(mood: Mood) {
    this.moods += 1;
    const mine = this.moods;
    const still = this.calm();
    const { way, p } = this;
    const glad = mood === "win" || mood === "proud";
    this.lookGoal = this.nodGoal = 0;
    this.nextLook = 2.4;
    this.joyGoal = glad ? 1 : 0;
    this.droopGoal = mood === "sad" ? 1 : mood === "pay" ? 0.6 : 0;
    if (!still && this.id === "pig" && !glad) void this.coin(false);
    if (!still && this.id === "pig" && mood === "win") void this.coin(true);
    if (glad && !still) {
      if (this.id === "coil") this.strike(mood === "proud" ? 0.75 : 0.45);
      for (let i = 0; i < (mood === "proud" ? 2 : 1); i += 1) {
        if (way.hop) await this.time.run(0.26, (k) => { this.hop = (way.hop / SCALE) * 4 * k * (1 - k); this.body.rotation.x = -0.14 * Math.sin(k * Math.PI) * (way.hop / 0.13); });
        else if (this.id !== "coil") await this.time.run(0.42, (k) => { p.leap = bow(k) * (1 - i * 0.3); });
        this.knock(way.land[0], 0.5);
        await this.time.wait(0.05);
      }
      this.hop = 0;
    }
    await this.time.wait(glad ? 0.8 : mood === "sad" ? 1.4 : 0.7);
    // Another feeling may have come meanwhile; then it is not over.
    if (mine === this.moods) this.joyGoal = this.droopGoal = 0;
    await this.time.wait(0.35);
  }
  /** The pig's coin: money taken falls into the slot; money paid comes out, and another shows itself. */
  private async coin(gained: boolean) {
    const { p } = this;
    const c = this.joints.coin;
    if (gained) {
      await this.time.run(0.34, (k) => { p.extra = 1 - k; }, ease.in);
      this.sounds.play("coin", { gain: 0.3, rate: 0.85, pan: this.pan() });
      await this.time.run(0.22, (k) => { p.extra = 0.12 * bow(k); });
    } else {
      await this.time.run(0.3, (k) => { p.extra = 0.8 * k; c.scale.setScalar(1 - soft(0.7, 1, k)); }, ease.out);
      await this.time.wait(0.5);
      c.scale.setScalar(1);
      await this.time.run(0.35, (k) => { p.extra = -0.3 * (1 - k); }, ease.soft);
      this.sounds.play("coin", { gain: 0.1, rate: 0.8, pan: this.pan() });
    }
    p.extra = 0;
  }
  /** Its player is out: it bows, is lifted off the board and is gone. */
  async leave() {
    this.moods += 1;
    this.joyGoal = 0;
    this.droopGoal = 1;
    this.lookGoal = this.nodGoal = 0;
    this.nextLook = 9;
    if (this.calm()) await this.time.wait(0.5);
    else {
      await this.time.run(0.3, (k) => { this.body.rotation.x = 0.24 * k; }, ease.soft);
      await this.time.wait(0.2);
      this.knock(this.way.turn);
      this.sounds.play("cloth", { gain: 0.3, rate: 0.9, pan: this.pan() });
      await this.time.run(0.5, (k) => {
        this.body.rotation.x = 0.24 * (1 - k);
        this.hop = 1.1 * k * k;
        this.group.scale.setScalar(SCALE * (1 - soft(0.45, 1, k) * 0.999));
      });
    }
    this.group.visible = false;
  }
}
