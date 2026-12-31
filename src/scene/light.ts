// A room at night: one lamp with a linen shade over the left shoulder of the table, a dim window behind.
import { BackSide, BoxGeometry, Color, Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, Scene, SpotLight, type WebGLRenderer } from "three";
import { world } from "./clay";

export function room(gl: WebGLRenderer) {
  const s = new Scene();
  const walls = new Mesh(new BoxGeometry(30, 16, 30), new MeshBasicMaterial({ color: new Color(0.062, 0.05, 0.046), side: BackSide }));
  walls.position.y = 6;
  s.add(walls);
  const panel = (w: number, h: number, c: [number, number, number], at: [number, number, number]) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(...c), side: 2 }));
    m.position.set(...at);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panel(5.5, 5.5, [6.5, 4.4, 2.6], [-8, 9, 6]); // the lamp
  panel(3, 3, [5, 3.4, 1.9], [5.5, 7, -9]); // a second, further back
  for (const x of [-1.15, 1.15]) for (const y of [-1.5, 1.5]) panel(2, 2.7, [0.62, 0.95, 1.5], [13 + 0 * x, 6.5 + y, 3 + x]); // the window
  panel(22, 5, [0.20, 0.135, 0.085], [0, 9, 13]); // the wall behind you, lit by the lamp
  panel(26, 26, [0.05, 0.026, 0.014], [0, -1.5, 0]); // the table throws a little back
  const p = new PMREMGenerator(gl);
  const env = p.fromScene(s, 0.035, 0.1, 60).texture;
  p.dispose();
  return env;
}
export function lamp(size: number) {
  const l = new SpotLight(new Color(1, 0.79, 0.58), 640, 0, 0.62, 1, 1.75);
  l.position.set(-7.4, 9.8, 10.6);
  l.castShadow = true;
  l.shadow.mapSize.set(size, size);
  l.shadow.camera.near = 5;
  l.shadow.camera.far = 24;
  l.shadow.bias = -0.00006;
  l.shadow.normalBias = 0.012;
  world.uLamp.value.set(5, 24, 0.62, Math.tan(0.62));
  return l;
}
