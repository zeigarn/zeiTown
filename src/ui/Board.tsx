import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { GROUP_COLORS, TILES, isDeed, type Tile } from "../game/board";
import { MAX_LEVEL, type Game } from "../game/rules";
import { useStore } from "../store";
import { Icon, Token } from "./bits";
import { cellOf, tileCentre, useT } from "./shared";

const STEP_MS = 110;
const reducedMotion = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Where each token is drawn. After a roll the active token walks the path one tile at a time. */
function useShownPositions(game: Game) {
  const setBusy = useStore((s) => s.setBusy);
  const [shown, setShown] = useState<Record<string, number>>(() =>
    Object.fromEntries(game.players.map((p) => [p.id, p.pos])),
  );
  const lastMove = useRef(game.moveId);

  useEffect(() => {
    const actual = Object.fromEntries(game.players.map((p) => [p.id, p.pos]));
    if (game.moveId === lastMove.current) {
      setShown(actual);
      return;
    }
    lastMove.current = game.moveId;
    const walkerId = game.mover ?? "";
    const path = game.path;
    if (path.length === 0 || reducedMotion()) {
      setShown(actual);
      setBusy(false);
      return;
    }
    let i = 0;
    const timer = window.setInterval(() => {
      if (i < path.length) {
        const pos = path[i];
        setShown((s) => ({ ...s, [walkerId]: pos }));
        i += 1;
      } else {
        window.clearInterval(timer);
        setShown(actual);
        setBusy(false);
      }
    }, STEP_MS);
    return () => {
      window.clearInterval(timer);
      setShown(actual);
      setBusy(false);
    };
  }, [game, setBusy]);

  return shown;
}

export function Board({ game, centre }: { game: Game; centre: ReactNode }) {
  const tr = useT();
  const selected = useStore((s) => s.selected);
  const select = useStore((s) => s.select);
  const shown = useShownPositions(game);
  const activeId = game.players[game.turn]?.id;
  const here = shown[activeId] ?? -1;

  const label = (tile: Tile) => {
    const parts = [tr.tile(tile.id)];
    if (tile.price && isDeed(tile)) parts.push(tr.money(tile.price));
    const deed = game.deeds[tile.id];
    const owner = deed?.owner ? game.players.find((p) => p.id === deed.owner) : null;
    if (owner) parts.push(`${tr.t("game.owner")}: ${owner.name}`);
    if (deed?.mortgaged) parts.push(tr.t("game.mortgaged"));
    const on = game.players.filter((p) => !p.out && shown[p.id] === TILES.indexOf(tile)).map((p) => p.name);
    if (on.length) parts.push(on.join(", "));
    return parts.join(" · ");
  };

  return (
    <div className="board" role="group" aria-label="ZeiTown">
      <div className="board-grid">
        {/* First in the DOM so Tab reaches the turn's buttons before the forty tiles. */}
        <div className="board-centre">{centre}</div>
        {TILES.map((tile, i) => {
          const { row, col, side } = cellOf(i);
          const deed = game.deeds[tile.id];
          const owner = deed?.owner ? game.players.find((p) => p.id === deed.owner) : null;
          const style: CSSProperties & Record<string, string | number> = { gridRow: row + 1, gridColumn: col + 1 };
          if (tile.group) style["--band"] = GROUP_COLORS[tile.group];
          if (owner) style["--owner"] = owner.color;
          const classes = [
            "tile",
            `is-${side}`,
            `t-${tile.type}`,
            owner && "is-owned",
            deed?.mortgaged && "is-mortgaged",
            i === here && "is-here",
            selected === tile.id && "is-selected",
          ];
          return (
            <button
              key={tile.id}
              type="button"
              className={classes.filter(Boolean).join(" ")}
              style={style}
              aria-label={label(tile)}
              aria-pressed={selected === tile.id}
              onClick={() => select(selected === tile.id ? null : tile.id)}
            >
              {tile.type === "property" && (
                <span className="band">
                  {deed.level > 0 && deed.level < MAX_LEVEL && Array.from({ length: deed.level }, (_, k) => <i key={k} className="house" />)}
                  {deed.level === MAX_LEVEL && <i className="landmark" />}
                </span>
              )}
              <span className="tile-body">
                {tile.type !== "property" && <Icon type={tile.type} />}
                <span className="tile-name">{tr.tile(tile.id)}</span>
                {tile.price ? <span className="tile-price num">{tr.money(tile.price)}</span> : null}
              </span>
              {owner && <span className="owner-mark" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
      <div className="tokens" aria-hidden="true">
        {game.players
          .filter((p) => !p.out)
          .map((p) => {
            const pos = shown[p.id] ?? p.pos;
            const mates = game.players.filter((q) => !q.out && (shown[q.id] ?? q.pos) === pos);
            const j = mates.findIndex((q) => q.id === p.id);
            const { x, y } = tileCentre(pos);
            const spread = (j - (mates.length - 1) / 2) * 0.9;
            return (
              <span
                key={p.id}
                className={`piece${p.id === activeId ? " is-active" : ""}`}
                style={{ left: `${x}%`, top: `${y}%`, "--dx": spread } as CSSProperties}
              >
                <Token id={p.token} color={p.color} />
              </span>
            );
          })}
      </div>
    </div>
  );
}
