import { useEffect } from "react";

import { useStore } from "./store";
import { GameScreen } from "./ui/Game";
import { SetupScreen } from "./ui/Setup";
import { StartScreen } from "./ui/Start";
import { useT } from "./ui/shared";

export default function App() {
  const screen = useStore((s) => s.screen);
  const hasGame = useStore((s) => !!s.game);
  const tr = useT();

  useEffect(() => {
    document.documentElement.lang = tr.lang;
    document.title = tr.t("meta.title");
    document.querySelector('meta[name="description"]')?.setAttribute("content", tr.t("meta.description"));
  }, [tr]);

  if (screen === "game" && hasGame) return <GameScreen />;
  if (screen === "setup") return <SetupScreen />;
  return <StartScreen />;
}
