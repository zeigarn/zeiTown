// The rules draw the number first. Then two dice are thrown for real, in the computer's head: they fall, knock
// against each other and the rim, and come to rest. A cube looks the same to physics whichever way its pips are
// painted, so the pips are put on such that the right face lies on top. Then we play back what happened.
import { Body, Box, ContactMaterial, Material, Plane, Quaternion as Q, Vec3, World } from "cannon-es";
import { Matrix4, Quaternion, Vector3 } from "three";

export const DIE = 0.4;
const RIM = 2.12;
export const FELT = 0.03;
export interface Knock {
  t: number;
  /** 0 to 1 */
  force: number;
  on: "felt" | "wood" | "die";
  who: number;
}
export interface Throw {
  /** 60 poses a second, for each die. */
  poses: { p: Vector3; q: Quaternion }[][];
  knocks: Knock[];
  seconds: number;
}
const FACES: Record<number, Vector3> = { 1: new Vector3(0, 1, 0), 6: new Vector3(0, -1, 0), 2: new Vector3(0, 0, 1), 5: new Vector3(0, 0, -1), 3: new Vector3(1, 0, 0), 4: new Vector3(-1, 0, 0) };
const AXES = Object.values(FACES);
const TURNS: Quaternion[] = [];
for (const x of AXES) for (const y of AXES) if (Math.abs(x.dot(y)) < 0.1) TURNS.push(new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, new Vector3().crossVectors(x, y))));

function attempt(rnd: () => number): { bodies: { p: Vector3; q: Quaternion }[][]; knocks: Knock[] } | null {
  const world = new World({ gravity: new Vec3(0, -16, 0) });
  world.allowSleep = false;
  const felt = new Material("felt");
  const wood = new Material("wood");
  const bone = new Material("die");
  world.addContactMaterial(new ContactMaterial(felt, bone, { friction: 0.42, restitution: 0.32 }));
  world.addContactMaterial(new ContactMaterial(wood, bone, { friction: 0.18, restitution: 0.55 }));
  world.addContactMaterial(new ContactMaterial(bone, bone, { friction: 0.12, restitution: 0.5 }));
  const ground = new Body({ mass: 0, material: felt, shape: new Plane() });
  ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  ground.position.y = FELT;
  world.addBody(ground);
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    const b = new Body({ mass: 0, material: wood, shape: new Box(new Vec3(0.3, 1.4, 0.2)) });
    b.position.set(Math.sin(a) * (RIM + 0.2), 1.1, Math.cos(a) * (RIM + 0.2));
    b.quaternion.setFromEuler(0, a, 0);
    world.addBody(b);
  }
  const knocks: Knock[] = [];
  let t = 0;
  const dice = [0, 1].map((i) => {
    const b = new Body({ mass: 0.3, material: bone, shape: new Box(new Vec3(DIE / 2, DIE / 2, DIE / 2)), linearDamping: 0.06, angularDamping: 0.12 });
    b.position.set((i - 0.5) * 0.62 + (rnd() - 0.5) * 0.1, 1.15 + rnd() * 0.25, 1.35 + (i ? 0.12 : 0));
    b.quaternion = new Q().setFromEuler(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28);
    b.velocity.set((rnd() - 0.5) * 1.6 - (i - 0.5) * 0.8, -0.6 + rnd(), -3.9 - rnd() * 1.4);
    b.angularVelocity.set(-9 - rnd() * 9, (rnd() - 0.5) * 9, (rnd() - 0.5) * 16);
    b.addEventListener("collide", (e: { body: Body; contact: { getImpactVelocityAlongNormal(): number } }) => {
      const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
      if (v < 0.16) return;
      const on = e.body.material === felt ? "felt" : e.body.material === wood ? "wood" : "die";
      if (on === "die" && i === 1) return;
      if (knocks.some((k) => k.who === i && k.on === on && t - k.t < 0.045)) return;
      knocks.push({ t, force: Math.min(1, v / 5.5), on, who: i });
    });
    world.addBody(b);
    return b;
  });
  const out: { p: Vector3; q: Quaternion }[][] = [[], []];
  let still = 0;
  for (let f = 0; f < 60 * 5; f += 1) {
    dice.forEach((b, i) => out[i].push({ p: new Vector3(b.position.x, b.position.y, b.position.z), q: new Quaternion(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w) }));
    for (let k = 0; k < 4; k += 1) {
      world.step(1 / 240);
      t += 1 / 240;
    }
    const calm = dice.every((b) => b.velocity.length() < 0.03 && b.angularVelocity.length() < 0.06);
    still = calm ? still + 1 : 0;
    if (still > 8) break;
  }
  if (still <= 8) return null;
  // Flat on the felt, apart from each other and off the rim.
  const [a, b] = dice;
  if (a.position.distanceTo(b.position) < DIE * 1.5) return null;
  for (const d of dice) if (d.position.y > FELT + DIE * 0.52 || Math.hypot(d.position.x, d.position.z) > RIM - 0.62) return null;
  return { bodies: out, knocks };
}
export function throwFor(dice: [number, number], rnd: () => number = Math.random): Throw {
  let r = null;
  for (let i = 0; i < 80 && !r; i += 1) r = attempt(rnd);
  if (!r) throw new Error("the dice would not lie still");
  const up = new Vector3(0, 1, 0);
  const poses = r.bodies.map((path, i) => {
    const last = path[path.length - 1].q;
    const top = AXES.reduce((m, a) => (a.clone().applyQuaternion(last).dot(up) > m.clone().applyQuaternion(last).dot(up) ? a : m));
    // Of the four ways to have that face on top, any will do.
    const fits = TURNS.filter((q) => FACES[dice[i]].clone().applyQuaternion(q).dot(top) > 0.9);
    const turn = fits[Math.floor(rnd() * fits.length)];
    return path.map(({ p, q }) => ({ p, q: q.clone().multiply(turn) }));
  });
  return { poses, knocks: r.knocks, seconds: poses[0].length / 60 };
}
/** What a die shows, read from how it lies. */
export const reads = (q: Quaternion) => Number(Object.entries(FACES).reduce((m, e) => (e[1].clone().applyQuaternion(q).y > m[1].clone().applyQuaternion(q).y ? e : m))[0]);
