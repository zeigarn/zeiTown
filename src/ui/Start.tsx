import { useState } from "react";

import { GROUP_COLORS, TILES } from "../game/board";
import { CITY_HALL_FEE, START_BONUS } from "../game/rules";
import { useStore } from "../store";
import { TopBar } from "./TopBar";
import { useT } from "./shared";

const towns = TILES.filter((t) => t.type === "property");

export function StartScreen() {
  const tr = useT();
  const s = useStore();
  const [rules, setRules] = useState(false);
  const saved = s.game && s.game.stage !== "over" ? s.game : null;

  return (
    <div className="start">
      <TopBar home={false} />
      <main className="start-main">
        <section className="start-intro">
          <h1 className="wordmark big">ZeiTown</h1>
          <p className="tagline">{tr.t("tagline")}</p>
          <div className="actions">
            {saved && (
              <button type="button" className="btn primary" onClick={() => s.go("game")}>
                {tr.t("start.continue")}
              </button>
            )}
            <button type="button" className={`btn${saved ? "" : " primary"}`} onClick={() => s.go("setup")}>
              {tr.t("start.new")}
            </button>
            <button type="button" className="btn ghost" aria-expanded={rules} aria-controls="rules" onClick={() => setRules(!rules)}>
              {rules ? tr.t("start.hideRules") : tr.t("start.rules")}
            </button>
          </div>
          {saved && (
            <p className="note">
              {tr.t("start.saved", {
                names: saved.players.map((p) => p.name).join(", "),
                name: saved.players[saved.turn].name,
              })}
            </p>
          )}
          {rules && (
            <ol id="rules" className="rules">
              {tr.dict.rules.map((r, i) => (
                <li key={i}>{r.replace("{bonus}", tr.money(START_BONUS)).replace("{fee}", tr.money(CITY_HALL_FEE))}</li>
              ))}
            </ol>
          )}
        </section>
        <section className="price-list" aria-label={tr.t("game.deeds")}>
          <ol>
            {towns.map((t) => (
              <li key={t.id} style={{ "--band": GROUP_COLORS[t.group!] } as React.CSSProperties}>
                <span className="swatch" aria-hidden="true" />
                <span className="town">{tr.tile(t.id)}</span>
                <span className="leader" aria-hidden="true" />
                <span className="num">{tr.money(t.price ?? 0)}</span>
              </li>
            ))}
          </ol>
        </section>
      </main>
      <footer className="start-foot">
        <span>PolyForm Noncommercial</span>
      </footer>
    </div>
  );
}
