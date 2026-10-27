import { GROUP_COLORS, TILES, TILE_INDEX, isDeed } from "../game/board";
import {
  MAX_LEVEL,
  START_BONUS,
  blocked,
  buildCost,
  mortgageValue,
  redeemCost,
  rentFor,
  sellValue,
  type DeedAction,
  type Game,
} from "../game/rules";
import { play } from "../sound";
import { useStore } from "../store";
import { Icon } from "./bits";
import { inkOn, useT } from "./shared";

/** The printed deed of the selected tile (or the tile the active player stands on), with its actions. */
export function Deed({ game }: { game: Game }) {
  const tr = useT();
  const s = useStore();
  const active = game.players[game.turn];
  const id = s.selected ?? TILES[active.pos].id;
  const tile = TILES[TILE_INDEX[id]];
  const deed = game.deeds[id];
  const owner = deed?.owner ? game.players.find((p) => p.id === deed.owner) : null;
  const money = tr.money;

  if (!isDeed(tile)) {
    return (
      <article className="deed is-plain" aria-label={tr.tile(id)}>
        <header className="deed-head">
          <Icon type={tile.type} size={28} />
          <h3>{tr.tile(id)}</h3>
        </header>
        <p className="deed-note">
          {tr.t(`kinds.${tile.type}`, { n: money(tile.type === "start" ? START_BONUS : tile.price ?? 0) })}
        </p>
      </article>
    );
  }

  const isMine = owner?.id === active.id && game.stage !== "over" && !s.busy;
  const button = (action: DeedAction, label: string, amount: string) => {
    const why = blocked(game, action, id);
    return (
      <button
        type="button"
        className="btn small"
        disabled={!!why}
        title={why ? tr.t(why) : undefined}
        onClick={() => {
          play("click", s.sound);
          s.act(action, id);
        }}
      >
        <span>{label}</span>
        <span className="num">{amount}</span>
        {why && <span className="why">{tr.t(why)}</span>}
      </button>
    );
  };

  const rows: [string, string][] = [];
  if (tile.type === "property") {
    rows.push([tr.t("game.rent"), money(tile.rent ?? 0)]);
    rows.push([tr.t("game.rentFull"), money((tile.rent ?? 0) * 2)]);
    tile.rentLevels!.forEach((r, k) =>
      rows.push([k === 4 ? tr.t("game.landmark") : k === 0 ? tr.t("game.house1") : tr.t("game.houses", { n: k + 1 }), money(r)]),
    );
  }

  return (
    <article
      className={`deed${deed.mortgaged ? " is-mortgaged" : ""}`}
      style={{ "--band": GROUP_COLORS[tile.group!], "--on-band": inkOn(GROUP_COLORS[tile.group!]) } as React.CSSProperties}
      aria-label={tr.tile(id)}
    >
      <header className="deed-head">
        {tile.type !== "property" && <Icon type={tile.type} size={26} />}
        <p className="kicker">{tile.type === "property" ? "" : tr.t(`kinds.${tile.type}`)}</p>
        <h3>{tr.tile(id)}</h3>
        <p className="deed-price num">{money(tile.price ?? 0)}</p>
      </header>
      {tile.type === "property" ? (
        <dl className="rent-table">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd className="num">{v}</dd>
            </div>
          ))}
          <div className="sep">
            <dt>{tr.t("game.houseCost")}</dt>
            <dd className="num">{money(tile.houseCost ?? 0)}</dd>
          </div>
          <div>
            <dt>{tr.t("game.landmarkCost")}</dt>
            <dd className="num">{money(buildCost(tile, MAX_LEVEL))}</dd>
          </div>
          <div>
            <dt>{tr.t("game.mortgage")}</dt>
            <dd className="num">{money(mortgageValue(tile))}</dd>
          </div>
        </dl>
      ) : (
        <dl className="rent-table">
          <div>
            <dt>{tile.type === "railway" ? tr.t("game.rails") : tr.t("game.utilities")}</dt>
            {tile.type === "railway" && <dd className="num">25 · 50 · 75 · 100</dd>}
          </div>
          <div className="sep">
            <dt>{tr.t("game.mortgage")}</dt>
            <dd className="num">{money(mortgageValue(tile))}</dd>
          </div>
        </dl>
      )}
      <footer className="deed-foot">
        <p>
          <span className="kicker">{tr.t("game.owner")}</span>{" "}
          {owner ? (
            <strong style={{ color: owner.color }}>{owner.name}</strong>
          ) : (
            <span>{tr.t("game.bank")}</span>
          )}
          {owner && !deed.mortgaged && tile.type !== "utility" && (
            <span className="num now-rent">
              {" · "}
              {tr.t("game.rent")} {money(rentFor(game, id, 7))}
            </span>
          )}
        </p>
        {tile.type === "property" && owner && (
          <p className="note">
            {deed.level === MAX_LEVEL ? tr.t("game.levelLandmark") : tr.t("game.level", { n: deed.level })}
          </p>
        )}
        {deed.mortgaged && <p className="note strong">{tr.t("game.mortgaged")}</p>}
      </footer>
      {isMine && (
        <div className="deed-actions">
          {tile.type === "property" &&
            button(
              "build",
              deed.level === MAX_LEVEL - 1 ? tr.t("game.buildLandmark") : tr.t("game.build"),
              money(buildCost(tile, Math.min(deed.level + 1, MAX_LEVEL))),
            )}
          {tile.type === "property" && button("sell", tr.t("game.sell"), "+" + money(sellValue(tile, Math.max(deed.level, 1))))}
          {deed.mortgaged
            ? button("redeem", tr.t("game.redeem"), money(redeemCost(tile)))
            : button("mortgage", tr.t("game.mortgageIt"), "+" + money(mortgageValue(tile)))}
        </div>
      )}
    </article>
  );
}
