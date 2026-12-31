import { create } from "zustand";
import { persist } from "zustand/middleware";

import { detectLanguage, type Language } from "./i18n";
import * as rules from "./game/rules";
import type { DeedAction, Game, PlayerSetup, Trade } from "./game/rules";

export type Screen = "start" | "setup" | "game";

interface State {
  screen: Screen;
  game: Game | null;
  lang: Language;
  sound: boolean;
  /** The tile whose deed the side panel shows. */
  selected: string | null;
  /** Dice are tumbling or a token is walking: the turn buttons wait. */
  busy: boolean;
  go: (screen: Screen) => void;
  setLang: (lang: Language) => void;
  setSound: (on: boolean) => void;
  select: (tileId: string | null) => void;
  setBusy: (busy: boolean) => void;
  start: (players: PlayerSetup[]) => void;
  roll: (dice: [number, number]) => void;
  buy: () => void;
  pass: () => void;
  endTurn: () => void;
  payToLeave: () => void;
  usePermit: () => void;
  act: (action: DeedAction, tileId: string) => void;
  trade: (t: Trade) => void;
  finish: () => void;
}

export const useStore = create<State>()(
  persist(
    (set, get) => {
      const apply = (fn: (g: Game) => Game) => {
        const g = get().game;
        if (g) set({ game: fn(g) });
      };
      return {
        screen: "start",
        game: null,
        lang: detectLanguage(),
        sound: true,
        selected: null,
        busy: false,
        go: (screen) => set({ screen }),
        setLang: (lang) => set({ lang }),
        setSound: (sound) => set({ sound }),
        select: (selected) => set({ selected }),
        setBusy: (busy) => set({ busy }),
        start: (players) => set({ game: rules.newGame(players), screen: "game", selected: null, busy: false }),
        roll: (dice) => apply((g) => rules.roll(g, dice)),
        buy: () => apply(rules.buy),
        pass: () => apply(rules.pass),
        endTurn: () => apply(rules.endTurn),
        payToLeave: () => apply(rules.payToLeave),
        usePermit: () => apply(rules.usePermit),
        act: (action, tileId) => apply((g) => rules.act(g, action, tileId)),
        trade: (t) => apply((g) => rules.trade(g, t)),
        finish: () => apply(rules.finish),
      };
    },
    {
      name: "zeitown:v2",
      version: 3,
      // Version 2 had no bank ledger.
      migrate: (old) => {
        const s = old as { game?: Game | null };
        if (s?.game && s.game.bank === undefined) s.game.bank = -s.game.players.reduce((n, p) => n + p.cash, 0);
        return s as State;
      },
      partialize: (s) => ({ game: s.game, lang: s.lang, sound: s.sound }),
    },
  ),
);
