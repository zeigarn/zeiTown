import { useEffect, useRef, useState } from "react";

import { rollDice } from "../game/rules";
import { play } from "../sound";
import { useStore } from "../store";

const TUMBLE_MS = 520;

/** The dice tumble for a moment before the roll lands. */
export function useRoll() {
  const roll = useStore((s) => s.roll);
  const setBusy = useStore((s) => s.setBusy);
  const select = useStore((s) => s.select);
  const sound = useStore((s) => s.sound);
  const [faces, setFaces] = useState<[number, number] | null>(null);
  const timer = useRef<number>(0);
  useEffect(() => () => window.clearInterval(timer.current), []);

  const start = () => {
    setBusy(true);
    select(null);
    play("dice", sound);
    const result = rollDice(Math.random);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      roll(result);
      return;
    }
    const t0 = performance.now();
    timer.current = window.setInterval(() => {
      if (performance.now() - t0 >= TUMBLE_MS) {
        window.clearInterval(timer.current);
        setFaces(null);
        roll(result);
      } else {
        setFaces(rollDice(Math.random));
      }
    }, 70);
  };
  return { faces, start };
}
