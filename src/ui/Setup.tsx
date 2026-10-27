import { useState } from "react";

import { useStore } from "../store";
import { TopBar } from "./TopBar";
import { Token } from "./bits";
import { PLAYER_COLORS, TOKENS, useT } from "./shared";

const MIN = 2;
const MAX = 8;

export function SetupScreen() {
  const tr = useT();
  const start = useStore((s) => s.start);
  const go = useStore((s) => s.go);
  const [count, setCount] = useState(2);
  const [names, setNames] = useState<string[]>(Array(MAX).fill(""));
  const [tokens, setTokens] = useState<string[]>([...TOKENS]);

  const pick = (seat: number, token: string) => {
    // Tokens are unique: taking one that another seat holds swaps the two.
    const next = [...tokens];
    const other = next.indexOf(token);
    if (other !== -1 && other !== seat) next[other] = next[seat];
    next[seat] = token;
    setTokens(next);
  };

  const seats = Array.from({ length: count }, (_, i) => i);

  return (
    <div className="setup">
      <TopBar />
      <main className="setup-main">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            start(
              seats.map((i) => ({
                name: names[i].trim() || tr.t("setup.player", { n: i + 1 }),
                color: PLAYER_COLORS[i],
                token: tokens[i],
              })),
            );
          }}
        >
          <h1 className="setup-title">{tr.t("setup.title")}</h1>
          <fieldset className="count">
            <legend className="section-h">{tr.t("setup.count")}</legend>
            <div className="count-row">
              {Array.from({ length: MAX - MIN + 1 }, (_, k) => k + MIN).map((n) => (
                <label key={n} className="count-opt">
                  <input type="radio" name="count" value={n} checked={count === n} onChange={() => setCount(n)} />
                  <span>{n}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <ol className="seats">
            {seats.map((i) => (
              <li key={i} className="seat-setup" style={{ "--seat": PLAYER_COLORS[i] } as React.CSSProperties}>
                <span className="seat-no num" aria-hidden="true">
                  {i + 1}
                </span>
                <input
                  className="seat-input"
                  aria-label={tr.t("setup.name", { n: i + 1 })}
                  placeholder={tr.t("setup.player", { n: i + 1 })}
                  maxLength={16}
                  value={names[i]}
                  onChange={(e) => setNames(names.map((v, k) => (k === i ? e.target.value : v)))}
                />
                <div className="token-pick" role="radiogroup" aria-label={tr.t("setup.token", { n: i + 1 })}>
                  {TOKENS.map((t) => {
                    const holder = tokens.indexOf(t);
                    const takenBy = holder !== i && holder < count ? holder : -1;
                    return (
                      <label key={t} className={`token-opt${takenBy >= 0 ? " is-taken" : ""}`} title={tr.token(t)}>
                        <input type="radio" name={`token-${i}`} checked={tokens[i] === t} onChange={() => pick(i, t)} aria-label={tr.token(t)} />
                        <Token id={t} color={takenBy >= 0 ? "var(--rule)" : PLAYER_COLORS[i]} size={30} />
                      </label>
                    );
                  })}
                </div>
              </li>
            ))}
          </ol>
          <div className="actions">
            <button type="submit" className="btn primary">
              {tr.t("setup.play")}
            </button>
            <button type="button" className="btn ghost" onClick={() => go("start")}>
              {tr.t("setup.back")}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
