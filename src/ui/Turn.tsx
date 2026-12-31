import { useEffect, useRef } from "react";

import { TILES } from "../game/board";
import { CITY_HALL_FEE, MAX_CITY_HALL_TRIES, netWorth, type Game } from "../game/rules";
import { play } from "../sound";
import { useStore } from "../store";
import { Die, Token } from "./bits";
import { useT } from "./shared";

export function Dice({ game, faces }: { game: Game; faces: [number, number] | null }) {
  const [a, b] = faces ?? game.dice ?? [1, 1];
  return (
    <div className={`dice${game.dice || faces ? "" : " is-idle"}`}>
      <Die value={a} rolling={!!faces} />
      <Die value={b} rolling={!!faces} />
    </div>
  );
}

/** The log of the current turn, newest last. */
const thisTurn = (game: Game) => {
  let from = game.log.length - 1;
  while (from > 0 && game.log[from].k !== "turn" && game.log[from].k !== "start") from -= 1;
  return game.log.slice(from + 1).slice(-5);
};

export function Turn({ game, faces, onRoll, onTrade }: { game: Game; faces: [number, number] | null; onRoll: () => void; onTrade: () => void }) {
  const tr = useT();
  const s = useStore();
  const p = game.players[game.turn];
  const busy = s.busy;
  const primary = useRef<HTMLButtonElement>(null);
  const click = () => play("click", s.sound);

  // Keep keyboard focus on the turn's main button as the buttons change.
  useEffect(() => {
    if (document.activeElement === document.body || !document.activeElement?.isConnected) primary.current?.focus({ preventScroll: true });
  }, [game.stage, busy]);

  if (game.stage === "over") {
    const w = game.players.find((q) => q.id === game.winner);
    const byWorth = game.log.at(-1)?.k === "wonOnWorth";
    return (
      <section className="turn is-over" aria-live="polite">
        {w && <Token id={w.token} color={w.color} size={72} />}
        <h2 className="turn-name">{w ? tr.t("game.winner", { name: w.name }) : tr.t("game.tie")}</h2>
        <p className="turn-note">{!w ? tr.line(game.log.at(-1)!) : byWorth ? tr.t("game.winnerWorth", { amount: tr.money(netWorth(game, w?.id ?? "")) }) : tr.t("game.lastStanding")}</p>
        <div className="actions">
          <button ref={primary} type="button" className="btn primary" onClick={() => s.go("setup")}>
            {tr.t("game.newGame")}
          </button>
        </div>
      </section>
    );
  }

  const tile = TILES[p.pos];
  const story = busy ? [] : thisTurn(game);
  const card = !busy && game.card ? tr.card(game.card.deck, game.card.id) : null;

  let actions;
  if (busy) {
    actions = (
      <button ref={primary} type="button" className="btn primary" disabled>
        {tr.t("game.rolling")}
      </button>
    );
  } else if (game.stage === "buy") {
    const price = tile.price ?? 0;
    const short = p.cash < price;
    actions = (
      <>
        <p className="offer">{short ? tr.t("game.cantAfford") : tr.t("game.offer", { tile: tr.tile(tile.id) })}</p>
        <button ref={primary} type="button" className="btn primary" disabled={short} onClick={() => (click(), s.buy())} aria-keyshortcuts="B">
          {tr.t("game.buy", { price: tr.money(price) })}
        </button>
        <button type="button" className="btn" onClick={() => (click(), s.pass())} aria-keyshortcuts="P">
          {tr.t("game.pass")}
        </button>
      </>
    );
  } else if (game.stage === "roll" && p.jailed) {
    actions = (
      <>
        <p className="offer">{tr.t("game.inCityHall", { n: p.jailTries + 1, max: MAX_CITY_HALL_TRIES })}</p>
        <button ref={primary} type="button" className="btn primary" onClick={onRoll} aria-keyshortcuts="R">
          {tr.t("game.rollForDoubles")}
        </button>
        <button type="button" className="btn" disabled={p.cash < CITY_HALL_FEE} onClick={() => (click(), s.payToLeave())}>
          {tr.t("game.payToLeave", { fee: tr.money(CITY_HALL_FEE) })}
        </button>
        {p.permits > 0 && (
          <button type="button" className="btn" onClick={() => (click(), s.usePermit())}>
            {tr.t("game.usePermit")}
          </button>
        )}
      </>
    );
  } else if (game.stage === "roll") {
    actions = (
      <button ref={primary} type="button" className="btn primary" onClick={onRoll} aria-keyshortcuts="R">
        {game.again ? tr.t("game.rollAgain") : tr.t("game.roll")}
      </button>
    );
  } else {
    actions = (
      <button ref={primary} type="button" className="btn primary" onClick={() => (click(), s.endTurn())} aria-keyshortcuts="R">
        {tr.t("game.endTurn")}
      </button>
    );
  }

  return (
    <section className="turn" aria-labelledby="turn-name">
      <header className="turn-head">
        <Token id={p.token} color={p.color} size={52} />
        <div>
          <p className="kicker">{tr.t("game.now")}</p>
          <h2 id="turn-name" className="turn-name">{p.name}</h2>
        </div>
        <p className="turn-cash">
          <span className="kicker">{tr.t("game.cash")}</span>
          <span className="num">{tr.money(p.cash)}</span>
        </p>
      </header>
      <Dice game={game} faces={faces} />
      <ol className="story" aria-live="polite">
        {story.map((e, i) => (
          <li key={`${game.log.length}-${i}`}>{tr.line(e)}</li>
        ))}
      </ol>
      {card && game.card && (
        <article className={`card is-${game.card.deck}`}>
          <p className="card-deck">{tr.dict.decks[game.card.deck]}</p>
          <h3 className="card-title">{card[0]}</h3>
          <p className="card-text">{card[1]}</p>
        </article>
      )}
      <div className="actions">{actions}</div>
      <div className="actions minor">
        <button type="button" className="btn ghost" onClick={onTrade} disabled={busy || game.stage === "buy"}>
          {tr.t("game.trade")}
        </button>
        {p.permits > 0 && !p.jailed && <span className="note">{tr.t("game.permits", { n: p.permits })}</span>}
      </div>
    </section>
  );
}
