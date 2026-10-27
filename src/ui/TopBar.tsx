import { useEffect, useRef, useState } from "react";

import { LANGUAGES, type Language } from "../i18n";
import { useStore } from "../store";
import { SoundIcon } from "./bits";
import { useT } from "./shared";

type Item = { label: string; onClick: () => void; disabled?: boolean };

export function TopBar({ menu = [], home = true }: { menu?: Item[]; home?: boolean }) {
  const tr = useT();
  const s = useStore();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <header className="topbar">
      {home ? (
        <button type="button" className="wordmark small" onClick={() => s.go("start")}>
          ZeiTown
        </button>
      ) : (
        <span />
      )}
      <div className="topbar-tools">
        <div className="langs" role="group" aria-label={tr.t("game.language")}>
          {(Object.keys(LANGUAGES) as Language[]).map((l) => (
            <button key={l} type="button" aria-pressed={s.lang === l} onClick={() => s.setLang(l)} lang={l}>
              {l.toUpperCase()}
            </button>
          ))}
        </div>
        <button type="button" className="icon-btn" aria-pressed={s.sound} aria-label={tr.t("game.sound")} onClick={() => s.setSound(!s.sound)}>
          <SoundIcon on={s.sound} />
        </button>
        {menu.length > 0 && (
          <div className="menu" ref={box}>
            <button type="button" className="icon-btn" aria-expanded={open} aria-haspopup="true" aria-label={tr.t("game.menu")} onClick={() => setOpen(!open)}>
              <svg className="icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
            {open && (
              <ul className="menu-list">
                {menu.map((m) => (
                  <li key={m.label}>
                    <button
                      type="button"
                      disabled={m.disabled}
                      onClick={() => {
                        setOpen(false);
                        m.onClick();
                      }}
                    >
                      {m.label}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
