import { useMemo } from "react";

import { translator } from "../i18n";
import { useStore } from "../store";

export const TOKENS = ["dog", "orca", "tractor", "frog", "bear", "honey-badger", "pig", "tesla-coil"] as const;

/** One colour per seat, picked to stay apart from the district colours. */
export const PLAYER_COLORS = ["#c8432d", "#2b58b8", "#2e7448", "#b8861c", "#74418a", "#1c7f80", "#26231e", "#94512b"];

export const useT = () => {
  const lang = useStore((s) => s.lang);
  return useMemo(() => translator(lang), [lang]);
};

export const tokenUrl = (id: string) => `${import.meta.env.BASE_URL}tokens/${id}.webp`;

// ---------- board geometry: 11 × 11 cells, corners `C` times wider than the others ----------

export const CORNER = 1.6;
const UNITS = 9 + 2 * CORNER;

/** Row and column of a tile index, clockwise from the bottom-left corner. */
export function cellOf(i: number): { row: number; col: number; side: "corner" | "left" | "top" | "right" | "bottom" } {
  if (i === 0) return { row: 10, col: 0, side: "corner" };
  if (i < 10) return { row: 10 - i, col: 0, side: "left" };
  if (i === 10) return { row: 0, col: 0, side: "corner" };
  if (i < 20) return { row: 0, col: i - 10, side: "top" };
  if (i === 20) return { row: 0, col: 10, side: "corner" };
  if (i < 30) return { row: i - 20, col: 10, side: "right" };
  if (i === 30) return { row: 10, col: 10, side: "corner" };
  return { row: 10, col: 40 - i, side: "bottom" };
}

const centreOf = (k: number) => (k === 0 ? CORNER / 2 : k === 10 ? CORNER + 9 + CORNER / 2 : CORNER + k - 0.5);

/** Where tokens stand on a tile, in percent of the board: towards the outer edge, clear of the name. */
export function tileCentre(i: number) {
  const { row, col, side } = cellOf(i);
  const out = (CORNER * 0.2 * 100) / UNITS;
  const dx = side === "left" ? -out : side === "right" ? out : 0;
  const dy = side === "top" ? -out : side === "bottom" || side === "corner" ? out * 1.4 : 0;
  return { x: (centreOf(col) / UNITS) * 100 + dx, y: (centreOf(row) / UNITS) * 100 + dy };
}

/** Ink or paper, whichever reads better on a district colour. */
export function inkOn(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? "var(--ink)" : "var(--sheet)";
}

export const INNER = { start: (CORNER / UNITS) * 100, size: (9 / UNITS) * 100 };
