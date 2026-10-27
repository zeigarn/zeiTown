import { useEffect, useRef, useState } from "react";

import { useStore } from "../store";
import { Board } from "./Board";
import { Deed } from "./Deed";
import { Ledger, Log } from "./Ledger";
import { Confirm } from "./Modal";
import { TopBar } from "./TopBar";
import { TradeDialog } from "./TradeDialog";
import { Dice, Turn } from "./Turn";
import { useRoll } from "./useRoll";
import { useT } from "./shared";

const WIDE = "(min-width: 900px)";

/** On wide screens the turn is printed in the middle of the board; on narrow ones it sits below. */
function useWide() {
  const [wide, setWide] = useState(() => matchMedia(WIDE).matches);
  useEffect(() => {
    const mq = matchMedia(WIDE);
    const on = () => setWide(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return wide;
}

export function GameScreen() {
  const tr = useT();
  const s = useStore();
  const game = s.game!;
  const { faces, start: roll } = useRoll();
  const [trading, setTrading] = useState(false);
  const [confirm, setConfirm] = useState<null | "new" | "finish">(null);
  const wide = useWide();
  const turn = <Turn game={game} faces={faces} onRoll={roll} onTrade={() => setTrading(true)} />;

  // R rolls or ends the turn, B buys, P passes: only when no dialog or field has focus.
  // Added once; the current roll and dialogs are read through a ref.
  const keys = useRef({ roll, blocked: trading || confirm !== null });
  keys.current = { roll, blocked: trading || confirm !== null };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || keys.current.blocked) return;
      const el = e.target as HTMLElement;
      if (el.closest("input, select, textarea, dialog")) return;
      const st = useStore.getState();
      const g = st.game;
      if (!g || st.busy) return;
      const k = e.key.toLowerCase();
      if (k === "r" && g.stage === "roll") keys.current.roll();
      else if (k === "r" && g.stage === "end") st.endTurn();
      else if (k === "b" && g.stage === "buy") st.buy();
      else if (k === "p" && g.stage === "buy") st.pass();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="game">
      <TopBar
        menu={[
          { label: tr.t("game.finish"), onClick: () => setConfirm("finish"), disabled: game.stage === "over" },
          { label: tr.t("game.newGame"), onClick: () => setConfirm("new") },
        ]}
      />
      <main className="table">
        <div className="table-board">
          <Board
            game={game}
            centre={
              wide ? (
                turn
              ) : (
                <div className="centre-mark">
                  <span className="wordmark">ZeiTown</span>
                  <Dice game={game} faces={faces} />
                </div>
              )
            }
          />
          {!wide && turn}
        </div>
        <aside className="side">
          <Ledger game={game} />
          <Deed game={game} />
          <Log game={game} />
        </aside>
      </main>
      <TradeDialog game={game} open={trading} onClose={() => setTrading(false)} />
      <Confirm
        open={confirm !== null}
        text={confirm === "finish" ? tr.t("game.finishConfirm") : tr.t("game.newConfirm")}
        yes={tr.t("game.yes")}
        no={tr.t("game.no")}
        onNo={() => setConfirm(null)}
        onYes={() => {
          if (confirm === "finish") s.finish();
          else s.go("setup");
          setConfirm(null);
        }}
      />
    </div>
  );
}
