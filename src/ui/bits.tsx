import type { TileType } from "../game/board";
import { tokenUrl } from "./shared";

/** A player's token: the silhouette printed in their colour. */
export function Token({ id, color, size, label }: { id: string; color: string; size?: number; label?: string }) {
  const url = `url("${tokenUrl(id)}")`;
  return (
    <span
      className="token"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{ width: size, height: size, backgroundColor: color, WebkitMaskImage: url, maskImage: url }}
    />
  );
}

const PIPS: Record<number, [number, number][]> = {
  1: [[2, 2]],
  2: [[1, 3], [3, 1]],
  3: [[1, 3], [2, 2], [3, 1]],
  4: [[1, 1], [1, 3], [3, 1], [3, 3]],
  5: [[1, 1], [1, 3], [2, 2], [3, 1], [3, 3]],
  6: [[1, 1], [1, 2], [1, 3], [3, 1], [3, 2], [3, 3]],
};

export function Die({ value, rolling }: { value: number; rolling?: boolean }) {
  return (
    <svg className={`die${rolling ? " is-rolling" : ""}`} viewBox="0 0 40 40" role="img" aria-label={String(value)}>
      <rect x="1" y="1" width="38" height="38" rx="5" />
      {PIPS[value]?.map(([c, r], i) => <circle key={i} cx={c * 10} cy={r * 10} r="3.6" />)}
    </svg>
  );
}

/** Line icons for the tiles that are not deeds, drawn on a 24 grid. */
const ICONS: Partial<Record<TileType, string>> = {
  start: "M4 12h14M13 7l5 5-5 5M4 6v12",
  chance: "M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 17.5v.5",
  chest: "M4 9h16v10H4zM4 9l2-4h12l2 4M10 13h4",
  tax: "M12 4v16M16 7.5c-.8-1-2.2-1.5-4-1.5-2.2 0-4 1.1-4 3s1.8 2.5 4 3 4 1.2 4 3-1.8 3-4 3c-1.9 0-3.4-.6-4.2-1.7",
  jail: "M4 20h16M5 10h14M12 4l8 6H4zM7 10v8M12 10v8M17 10v8",
  parking: "M7 20V4h6a4 4 0 0 1 0 8H7",
  gotojail: "M5 12h11M12 7l5 5-5 5M20 5v14",
  railway: "M7 4h10a2 2 0 0 1 2 2v9H5V6a2 2 0 0 1 2-2zM5 11h14M8 15l-2 4M16 15l2 4M9 7.5h6",
  utility: "M13 3L6 13h5l-1 8 7-10h-5z",
};

export function Icon({ type, size = 24 }: { type: TileType; size?: number }) {
  const d = ICONS[type];
  if (!d) return null;
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export function SoundIcon({ on }: { on: boolean }) {
  return (
    <svg className="icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 9h4l5-4v14l-5-4H4z" />
      {on ? <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /> : <path d="M17 9l5 6M22 9l-5 6" />}
    </svg>
  );
}
