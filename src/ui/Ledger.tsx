import { GROUP_COLORS } from "../game/board";
import { deedsOf, netWorth, type Game, type LogEntry } from "../game/rules";
import { useStore } from "../store";
import { Token } from "./bits";
import { inkOn, useT } from "./shared";

/** Every player: cash, net worth and a chip per deed (a chip opens its deed). */
export function Ledger({ game }: { game: Game }) {
  const tr = useT();
  const select = useStore((s) => s.select);
  const selected = useStore((s) => s.selected);
  return (
    <section className="ledger" aria-labelledby="ledger-h">
      <h2 id="ledger-h" className="section-h">
        {tr.t("setup.count")}
      </h2>
      <ul>
        {game.players.map((p, i) => {
          const deeds = deedsOf(game, p.id);
          const isTurn = i === game.turn && game.stage !== "over";
          return (
            <li key={p.id} className={`seat${isTurn ? " is-turn" : ""}${p.out ? " is-out" : ""}`} aria-current={isTurn ? "true" : undefined}>
              <Token id={p.token} color={p.color} size={30} label={tr.token(p.token)} />
              <span className="seat-name">
                {p.name}
                {p.jailed && <em> · {tr.tile("city-hall")}</em>}
                {p.out && <em> · {tr.t("game.out")}</em>}
              </span>
              <span className="seat-cash num" title={`${tr.t("game.worth")}: ${tr.money(netWorth(game, p.id))}`}>
                {p.out ? "—" : tr.money(p.cash)}
              </span>
              {deeds.length > 0 && (
                <span className="chips" role="list" aria-label={tr.t("game.deeds")}>
                  {deeds.map((t) => {
                    const d = game.deeds[t.id];
                    return (
                      <button
                        key={t.id}
                        type="button"
                        role="listitem"
                        className={`chip${d.mortgaged ? " is-mortgaged" : ""}${selected === t.id ? " is-selected" : ""}`}
                        style={{ "--band": GROUP_COLORS[t.group!], color: inkOn(GROUP_COLORS[t.group!]) } as React.CSSProperties}
                        title={tr.tile(t.id)}
                        aria-label={`${tr.tile(t.id)}${d.mortgaged ? ` · ${tr.t("game.mortgaged")}` : ""}`}
                        onClick={() => select(t.id)}
                      >
                        {d.level > 0 ? d.level === 5 ? "L" : d.level : ""}
                      </button>
                    );
                  })}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Log({ game }: { game: Game }) {
  const tr = useT();
  // Group by turn: the newest turn first, each turn's lines in the order they happened.
  const turns: LogEntry[][] = [];
  for (const e of game.log) {
    if (e.k === "turn" || e.k === "start" || turns.length === 0) turns.push([]);
    turns[turns.length - 1].push(e);
  }
  const recent = turns.slice(-6).reverse();
  return (
    <section className="log" aria-labelledby="log-h">
      <h2 id="log-h" className="section-h">
        {tr.t("game.log")}
      </h2>
      {recent.map((lines, i) => (
        <ol key={game.log.length - i}>
          {lines.map((e, k) => (
            <li key={k} className={e.k === "turn" || e.k === "start" ? "is-turn" : undefined}>
              {tr.line(e)}
            </li>
          ))}
        </ol>
      ))}
    </section>
  );
}
