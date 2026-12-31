// What is painted by hand on the board: a motif for each family on the glazed tiles, and the enamel street
// signs on the rail. Drawn once on a canvas, with our own lines.
import { CanvasTexture, LinearMipmapLinearFilter, SRGBColorSpace } from "three";
import { STOPS, type Family } from "../town/board";

type Motif = Family | "harbour" | "board";
export const MOTIFS: Motif[] = ["timber", "white", "rock", "stone", "marble", "castle", "highland", "harbour", "board"];
export const motifOf = (i: number) => {
  const s = STOPS[i];
  return s.kind === "corner" ? 0 : MOTIFS.indexOf(s.kind === "town" ? s.family : s.kind);
};
const CELL = 512;

/** Red: the dark contour. Green: white. Blue: the second colour. */
export function motifs(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = CELL * 3;
  c.height = CELL * 3;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, c.width, c.height);
  g.lineJoin = g.lineCap = "round";
  // Each channel is painted for itself, so white may lie beside the contour without mixing.
  const W = "#0f0";
  const A = "#00f";
  const L = "#f00";
  const TAU = Math.PI * 2;
  const shape = (d: string, fill: string | null, line = 5) => {
    const p = new Path2D(d);
    if (fill) {
      g.fillStyle = fill;
      g.fill(p);
    }
    if (line) {
      g.strokeStyle = L;
      g.lineWidth = line;
      g.stroke(p);
    }
  };
  const ring = (n: number, f: (i: number) => void, turn = 0) => {
    for (let i = 0; i < n; i += 1) {
      g.save();
      g.rotate((i / n) * TAU + turn);
      f(i);
      g.restore();
    }
  };
  const dot = (x: number, y: number, r: number, fill: string, line = 5) => shape(`M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`, fill, line);
  const star = (n: number, r1: number, r2: number) => "M" + Array.from({ length: n * 2 }, (_, i) => { const r = i % 2 ? r2 : r1; const a = (i / (n * 2)) * TAU - TAU / 4; return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; }).join("L") + "Z";
  const draw: Record<Motif, () => void> = {
    // Joiners' stars, as on a Safranbolu ceiling.
    timber() {
      ring(8, () => shape("M0-150L38-112L0-74L-38-112Z", A));
      ring(8, () => shape("M0-172L26-160L0-148L-26-160Z", W), TAU / 16);
      shape(star(8, 96, 62), W);
      shape(star(8, 56, 34), A);
      dot(0, 0, 14, W);
    },
    // Bougainvillea and a wave of whitewash.
    white() {
      ring(6, () => { shape("M0-34C44-70 44-128 0-160C-44-128-44-70 0-34Z", A); shape("M0-62L0-128", null, 4); });
      ring(6, () => { shape("M0-96C18-112 18-136 0-150C-18-136-18-112 0-96Z", W); dot(0, -172, 9, W, 4); }, TAU / 12);
      dot(0, 0, 30, W);
      dot(0, 0, 11, A);
    },
    // Chimneys standing round a pigeon house.
    rock() {
      ring(6, () => shape("M-26-58C-22-96-14-116-12-130C-30-132-34-148 0-168C34-148 30-132 12-130C14-116 22-96 26-58Z", W));
      ring(6, () => shape("M0-150L16-128L0-106L-16-128Z", A), TAU / 12);
      ring(6, () => dot(0, -92, 7, A, 4));
      shape(star(6, 46, 27), A);
      dot(0, 0, 12, W);
    },
    // Stonecutters' lace of Mardin.
    stone() {
      ring(4, () => shape("M-52-66C-52-120-30-136 0-172C30-136 52-120 52-66C30-84-30-84-52-66Z", W));
      ring(4, () => { shape("M-18-92C-18-118-10-126 0-140C10-126 18-118 18-92Z", A, 4); });
      ring(4, () => shape("M0-172C34-150 34-110 0-84C-34-110-34-150 0-172Z", A), TAU / 8);
      ring(4, () => dot(0, -128, 10, W, 4), TAU / 8);
      shape(star(4, 62, 40), W);
      dot(0, 0, 15, A);
    },
    // Fluted drum of a column with palmettes.
    marble() {
      ring(16, () => shape("M-17-104C-17-128 17-128 17-104L12-66L-12-66Z", W, 4));
      ring(8, () => shape("M0-172C22-160 20-138 0-128C-20-138-22-160 0-172Z", A, 4));
      dot(0, 0, 60, A);
      ring(8, () => shape("M0-16C12-30 10-44 0-54C-10-44-12-30 0-16Z", W, 4));
      dot(0, 0, 10, W, 4);
    },
    // Battlements seen from above, with a wind rose in the court.
    castle() {
      ring(8, () => shape("M-46-118L-46-160L-20-160L-20-142L20-142L20-160L46-160L46-118Z", W, 4));
      ring(8, () => shape("M0-112L20-66L0-44L-20-66Z", A, 4));
      shape(star(4, 60, 18), W, 4);
      g.save();
      g.rotate(TAU / 8);
      shape(star(4, 40, 14), A, 4);
      g.restore();
    },
    // Ram's horns from a kilim.
    highland() {
      ring(4, () => { shape("M-12-44L-12-96L-52-96L-52-132L-30-132L-30-116L-12-116L-12-170L12-170L12-116L30-116L30-132L52-132L52-96L12-96L12-44Z", W, 4); });
      ring(4, () => { shape("M0-172L30-142L0-112L-30-142Z", A, 4); shape("M0-156L14-142L0-128L-14-142Z", W, 3); shape("M0-100L20-80L0-60L-20-80Z", A, 4); }, TAU / 8);
      shape("M-40-40L40-40L40 40L-40 40Z", A, 4);
      shape("M0-28L28 0L0 28L-28 0Z", W, 4);
    },
    // Waves running round a compass.
    harbour() {
      ring(10, () => shape("M-54-112C-34-172 26-176 34-138C36-122 16-116 12-130C2-120 14-104 34-108C10-88-34-92-54-112Z", W, 4));
      ring(16, () => dot(0, -78, 6, A, 3));
      shape(star(4, 62, 16), W, 4);
      dot(0, 0, 9, A, 4);
    },
    // Carnations and tulips: the notice board hangs where people stop.
    board() {
      ring(4, () => { shape("M0-20L0-96", null, 6); shape("M0-88C-44-104-40-150-24-168C-18-150-8-146 0-172C8-146 18-150 24-168C40-150 44-104 0-88Z", W, 4); shape("M0-100C-14-116-10-132 0-146C10-132 14-116 0-100Z", A, 3); });
      ring(4, () => { shape("M0-30C30-60 30-100 0-134C-30-100-30-60 0-30Z", A, 4); shape("M0-48L0-112", null, 4); dot(0, -152, 11, W, 4); }, TAU / 8);
      dot(0, 0, 24, W, 4);
      dot(0, 0, 9, A, 3);
    },
  };
  MOTIFS.forEach((m, i) => {
    g.save();
    g.translate((i % 3) * CELL + CELL / 2, Math.floor(i / 3) * CELL + CELL / 2);
    g.beginPath();
    g.rect(-CELL / 2, -CELL / 2, CELL, CELL);
    g.clip();
    // The frame every tile has: a white band between two contours, and a leaf in each corner.
    g.strokeStyle = L;
    g.lineWidth = 17;
    g.strokeRect(-216, -216, 432, 432);
    g.strokeStyle = W;
    g.lineWidth = 8;
    g.strokeRect(-216, -216, 432, 432);
    ring(4, () => { shape("M196-196C196-150 178-128 146-128C146-162 160-190 196-196Z", W, 4); shape("M186-186L158-146", null, 3); dot(134, -178, 9, A, 3); dot(178, -134, 9, A, 3); });
    g.scale(1.14, 1.14);
    draw[m]();
    g.restore();
  });
  const t = new CanvasTexture(c);
  t.flipY = false;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = 8;
  return t;
}

const GROUND: Record<Motif, string> = { timber: "#7a4a2c", white: "#e9e4d6", rock: "#d08a63", stone: "#c99a4a", marble: "#8fb0a8", castle: "#3f6f93", highland: "#55793f", harbour: "#1c5f6e", board: "#a83a2a" };
export const SECOND: Record<Motif, number> = { timber: 0xc98a2e, white: 0x2f6f9f, rock: 0x7d2f24, stone: 0x2c5b58, marble: 0x23566b, castle: 0xd9a441, highland: 0xb23a2c, harbour: 0xd9a441, board: 0x1f5f7a };
const pictures = new Map<Motif, string>();
let sheet: HTMLCanvasElement | null = null;
/** The same tile as a small picture for cards and lists. */
export function motifPicture(m: Motif): string {
  const old = pictures.get(m);
  if (old) return old;
  sheet ??= motifs().image as HTMLCanvasElement;
  const S = 152;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  const i = MOTIFS.indexOf(m);
  g.drawImage(sheet, (i % 3) * CELL + 26, Math.floor(i / 3) * CELL + 26, CELL - 52, CELL - 52, 0, 0, S, S);
  const d = g.getImageData(0, 0, S, S);
  const rgb = (h: number) => [h >> 16, (h >> 8) & 255, h & 255];
  const base = rgb(parseInt(GROUND[m].slice(1), 16));
  const two = rgb(SECOND[m]);
  for (let k = 0; k < d.data.length; k += 4) {
    const [r, w, b] = [d.data[k] / 255, d.data[k + 1] / 255, d.data[k + 2] / 255];
    for (let j = 0; j < 3; j += 1) {
      let v = base[j] + (two[j] - base[j]) * b;
      v += ([236, 230, 214][j] - v) * w;
      v += ([58, 42, 36][j] - v) * r;
      d.data[k + j] = v;
    }
    d.data[k + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  const url = c.toDataURL();
  pictures.set(m, url);
  return url;
}

const PW = 512;
const PH = 160;
export const SIGN = { w: 1.14, h: 1.14 * (PH / PW), cols: 4, rows: 8 };
export interface SignText {
  name: string;
  note: string;
}
/** All the signs on one sheet. Call `write` again when the language changes. */
export function signs() {
  const c = document.createElement("canvas");
  c.width = PW * SIGN.cols;
  c.height = PH * SIGN.rows;
  const g = c.getContext("2d")!;
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.flipY = false;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = 16;
  return {
    texture: t,
    write(texts: SignText[]) {
      texts.forEach(({ name, note }, i) => {
        const s = STOPS[i];
        const x = (i % SIGN.cols) * PW;
        const y = Math.floor(i / SIGN.cols) * PH;
        g.save();
        g.translate(x, y);
        g.beginPath();
        g.rect(0, 0, PW, PH);
        g.clip();
        const ground = s.kind === "town" ? "#123a7c" : s.kind === "harbour" ? "#0c5a5f" : "#8c2318";
        g.fillStyle = ground;
        g.fillRect(0, 0, PW, PH);
        g.strokeStyle = "#f1ede0";
        g.lineWidth = 6;
        g.beginPath();
        g.roundRect(13, 13, PW - 26, PH - 26, 14);
        g.stroke();
        g.fillStyle = "#f4f0e4";
        g.textAlign = "center";
        g.textBaseline = "alphabetic";
        let size = 66;
        do g.font = `700 ${size}px "Zeigarn", sans-serif`;
        while (g.measureText(name).width > PW - 110 && (size -= 2) > 30);
        const lone = !note;
        g.fillText(name, PW / 2, lone ? PH / 2 + size * 0.35 : 82);
        if (note) {
          g.font = `600 34px "Zeigarn Text", sans-serif`;
          g.fillText(note, PW / 2, 127);
        }
        g.restore();
      });
      t.needsUpdate = true;
    },
  };
}
