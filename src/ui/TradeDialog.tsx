import { useState } from "react";

import { GROUP_COLORS } from "../game/board";
import { deedsOf, inPlay, tradeProblem, type Game, type Trade } from "../game/rules";
import { useStore } from "../store";
import { Token } from "./bits";
import { useT } from "./shared";
import { Modal } from "./Modal";

/** The active player composes an offer; the other player then accepts or declines on the same screen. */
export function TradeDialog({ game, open, onClose }: { game: Game; open: boolean; onClose: () => void }) {
  const tr = useT();
  return (
    <Modal open={open} onClose={onClose} label={tr.t("trade.title")} wide>
      <TradeForm game={game} onClose={onClose} />
    </Modal>
  );
}

function TradeForm({ game, onClose }: { game: Game; onClose: () => void }) {
  const tr = useT();
  const doTrade = useStore((s) => s.trade);
  const me = game.players[game.turn];
  const others = inPlay(game).filter((p) => p.id !== me.id);
  const [to, setTo] = useState(others[0]?.id ?? "");
  const [giveCash, setGiveCash] = useState("0");
  const [takeCash, setTakeCash] = useState("0");
  const [give, setGive] = useState<string[]>([]);
  const [take, setTake] = useState<string[]>([]);
  const [asking, setAsking] = useState(false);
  const [declined, setDeclined] = useState(false);
  const other = game.players.find((p) => p.id === to);

  const offer: Trade = { from: me.id, to, giveCash: Number(giveCash) || 0, takeCash: Number(takeCash) || 0, give, take };
  const problem = tradeProblem(game, offer);
  const toggle = (list: string[], set: (l: string[]) => void, id: string) => set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  if (asking && other) {
    const items = (cash: number, ids: string[]) => [
      ...(cash > 0 ? [tr.money(cash)] : []),
      ...ids.map((id) => tr.tile(id)),
    ];
    return (
      <div className="trade-ask">
        <p className="kicker">{tr.t("trade.title")}</p>
        <h2 className="modal-title">{tr.t("trade.handOver", { name: other.name })}</h2>
        <div className="trade-cols">
          <div>
            <h3 className="section-h">{tr.t("trade.give", { name: me.name })}</h3>
            <ul>{items(offer.giveCash, give).map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
          <div>
            <h3 className="section-h">{tr.t("trade.take", { name: other.name })}</h3>
            <ul>{items(offer.takeCash, take).map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
        </div>
        <div className="actions">
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              doTrade(offer);
              onClose();
            }}
          >
            {tr.t("trade.accept")}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setAsking(false);
              setDeclined(true);
            }}
          >
            {tr.t("trade.decline")}
          </button>
        </div>
      </div>
    );
  }

  const side = (who: typeof me, cash: string, setCash: (v: string) => void, picked: string[], setPicked: (l: string[]) => void, heading: string) => {
    const deeds = deedsOf(game, who.id);
    return (
      <fieldset className="trade-side">
        <legend className="section-h">{heading}</legend>
        <label className="field">
          <span>{tr.t("trade.cash")}</span>
          <input type="number" inputMode="numeric" min={0} step={10} max={who.cash} value={cash} onChange={(e) => setCash(e.target.value)} />
        </label>
        {deeds.length === 0 ? (
          <p className="note">{tr.t("trade.nothing")}</p>
        ) : (
          <ul className="pick">
            {deeds.map((t) => (
              <li key={t.id}>
                <label style={{ "--band": GROUP_COLORS[t.group!] } as React.CSSProperties}>
                  <input type="checkbox" checked={picked.includes(t.id)} onChange={() => toggle(picked, setPicked, t.id)} />
                  <span className="swatch" aria-hidden="true" />
                  {tr.tile(t.id)}
                  {game.deeds[t.id].mortgaged && <em> · {tr.t("game.mortgaged").split(" ")[0]}</em>}
                </label>
              </li>
            ))}
          </ul>
        )}
      </fieldset>
    );
  };

  return (
    <form
      className="trade"
      onSubmit={(e) => {
        e.preventDefault();
        if (!problem) setAsking(true);
      }}
    >
      <p className="kicker">{tr.t("trade.title")}</p>
      <div className="trade-with">
        <Token id={me.token} color={me.color} size={36} />
        <label className="field">
          <span>{tr.t("trade.with")}</span>
          <select
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setTake([]);
              setTakeCash("0");
              setDeclined(false);
            }}
          >
            {others.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="trade-cols">
        {side(me, giveCash, setGiveCash, give, setGive, tr.t("trade.give", { name: me.name }))}
        {other && side(other, takeCash, setTakeCash, take, setTake, tr.t("trade.take", { name: other.name }))}
      </div>
      <p className="problem" role="status">
        {declined && other ? tr.t("trade.declined", { name: other.name }) : problem && problem !== "trade.empty" ? tr.t(problem) : " "}
      </p>
      <div className="actions">
        <button type="submit" className="btn primary" disabled={!!problem}>
          {tr.t("trade.propose")}
        </button>
        <button type="button" className="btn" onClick={onClose}>
          {tr.t("trade.cancel")}
        </button>
      </div>
    </form>
  );
}
