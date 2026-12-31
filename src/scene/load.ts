import { BufferAttribute, BufferGeometry, Group, InterleavedBuffer, InterleavedBufferAttribute, Mesh, Sphere, Vector3 } from "three";
import { MeshoptDecoder } from "meshoptimizer/decoder";
import { clay, type Clay } from "./clay";

interface NodeInfo { name: string; group: number; at: [number, number, number]; ry: number; scale: number; verts: number; tris: number; v: [number, number]; i: [number, number] }
interface ModelInfo { flag: [number, number, number] | null; nodes: NodeInfo[] }
export interface Model { group: Group; parts: Record<string, Mesh>; material: Clay; flag: Vector3 | null }

const base = import.meta.env.BASE_URL + "models/";
let index: Promise<Record<string, ModelInfo>> | null = null;
const files = new Map<string, Promise<{ info: ModelInfo; geometry: Record<string, BufferGeometry> }>>();

function decode(raw: Uint8Array, n: NodeInfo): BufferGeometry {
  const v = new Uint8Array(n.verts * 24);
  MeshoptDecoder.decodeVertexBuffer(v, n.verts, 24, raw.subarray(n.v[0], n.v[0] + n.v[1]));
  const count = n.tris * 3;
  const small = n.verts < 65536;
  const idx = small ? new Uint16Array(count) : new Uint32Array(count);
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(idx.buffer), count, small ? 2 : 4, raw.subarray(n.i[0], n.i[0] + n.i[1]));
  const g = new BufferGeometry();
  const half = new InterleavedBuffer(new Int16Array(v.buffer), 12);
  const bytes = new InterleavedBuffer(v, 24);
  const signed = new InterleavedBuffer(new Int8Array(v.buffer), 24);
  g.setAttribute("position", new InterleavedBufferAttribute(half, 3, 0, true));
  g.setAttribute("normal", new InterleavedBufferAttribute(signed, 3, 8, true));
  g.setAttribute("aEdge", new InterleavedBufferAttribute(signed, 1, 11, true));
  g.setAttribute("aPaint", new InterleavedBufferAttribute(bytes, 4, 12, true));
  g.setAttribute("aLight", new InterleavedBufferAttribute(bytes, 4, 16, true));
  g.setAttribute("aStands", new InterleavedBufferAttribute(bytes, 4, 20, true));
  g.setIndex(new BufferAttribute(idx, 1));
  g.boundingSphere = new Sphere(new Vector3(), 1.75);
  return g;
}
export const loadModel = (name: string) => {
  if (!files.has(name))
    files.set(name, (async () => {
      index ??= fetch(`${base}index.json`).then((r) => r.json());
      const [all, raw] = await Promise.all([index, fetch(`${base}${name}.bin`).then((r) => r.arrayBuffer()), MeshoptDecoder.ready]);
      const info = all[name];
      const bytes = new Uint8Array(raw);
      return { info, geometry: Object.fromEntries(info.nodes.map((n) => [n.name, decode(bytes, n)])) };
    })());
  return files.get(name)!;
};
/** A model with a material of its own; the shapes are shared. */
export async function model(name: string, material: Clay = clay()): Promise<Model> {
  const { info, geometry } = await loadModel(name);
  const group = new Group();
  group.name = name;
  const parts: Record<string, Mesh> = {};
  for (const n of info.nodes) {
    const m = new Mesh(geometry[n.name], material);
    m.position.set(...n.at);
    m.rotation.y = n.ry;
    m.scale.setScalar(n.scale);
    m.castShadow = m.receiveShadow = true;
    m.userData = { group: n.group, at: n.at, ry: n.ry, scale: n.scale };
    m.name = n.name;
    parts[n.name] = m;
    group.add(m);
  }
  return { group, parts, material, flag: info.flag && new Vector3(...info.flag) };
}
