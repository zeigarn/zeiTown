// The pieces every screen is made of: enamel plates, paper, panels, small pictures.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { motifPicture } from "../scene/paint";
import type { Stop, Family } from "../town/board";
import { COLOURS, type FigureId } from "./figures";

/** An enamelled plate one can press. */
export function Plate({ children, onClick, big, quiet, note, focus, off }: { children: ReactNode; onClick: () => void; big?: boolean; quiet?: boolean; note?: string; focus?: boolean; off?: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (focus) ref.current?.focus({ preventScroll: true }); }, [focus]);
  return <button ref={ref} type="button" className={`plate${big ? " big" : ""}${quiet ? " quiet" : ""}`} onClick={onClick} disabled={off}><span>{children}</span>{note && <small>{note}</small>}</button>;
}

/** Buying takes a held press: the stamp comes down when the ring has closed. Assistive tools press twice instead. */
export function Hold({ onDone, label, hint, again, off }: { onDone: () => void; label: string; hint: string; again: string; off: boolean }) {
  const [on, setOn] = useState(false);
  const [armed, setArmed] = useState(false);
  const timer = useRef(0);
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { ref.current?.focus({ preventScroll: true }); return () => clearTimeout(timer.current); }, []);
  const down = () => {
    if (off || timer.current) return;
    setOn(true);
    timer.current = window.setTimeout(() => { timer.current = 0; setOn(false); onDone(); }, 620);
  };
  const up = () => {
    clearTimeout(timer.current);
    timer.current = 0;
    setOn(false);
  };
  return (
    <button ref={ref} type="button" className={`plate hold${on ? " on" : ""}`} disabled={off} onPointerDown={(e) => { if (e.button === 0) down(); }} onPointerUp={up} onPointerLeave={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!e.repeat) down(); } }} onKeyUp={up} onBlur={up}
      onClick={(e) => { if (e.detail === 0) { if (armed) onDone(); else setArmed(true); } }}>
      <span>{armed ? again : label}</span><small>{hint}</small>
    </button>
  );
}

/** A panel beside the board, or under it on a phone. It takes the focus and gives it back. */
export function Sheet({ title, text, children, foot, onClose, close, wide, paper, keep }: { title: string; text?: string; children?: ReactNode; foot?: ReactNode; onClose?: () => void; close?: string; wide?: boolean; paper?: boolean; keep?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    if (!ref.current?.contains(before)) ref.current?.focus({ preventScroll: true });
    return () => { if (before?.isConnected) before.focus({ preventScroll: true }); };
  }, []);
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && onClose) {
      e.stopPropagation();
      onClose();
    }
    if (e.key !== "Tab" || keep) return;
    // Tab goes round inside the panel.
    const all = [...ref.current!.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), a[href], [tabindex='0']")].filter((x) => x.offsetParent);
    if (!all.length) return;
    const [first, last] = [all[0], all[all.length - 1]];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  return (
    <section ref={ref} tabIndex={-1} className={`sheet${wide ? " wide" : ""}${paper ? " sheet-paper" : ""}`} role="dialog" aria-label={title} onKeyDown={onKey}>
      <header>
        <h2>{title}</h2>
        {onClose && <button type="button" className="shut" aria-label={close} onClick={onClose}><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg></button>}
      </header>
      {text && <p className="lead">{text}</p>}
      {children && <div className="body">{children}</div>}
      {foot && <footer>{foot}</footer>}
    </section>
  );
}
export const Face = ({ figure, size = 44 }: { figure: string; size?: number }) => <img className="face" src={`${import.meta.env.BASE_URL}figures/${figure}.webp`} alt="" width={size} height={size} style={{ ["--own" as string]: COLOURS[figure as FigureId] }} />;
export const Motif = ({ stop, size = 34 }: { stop: Stop; size?: number }) => <img className="motif" src={motifPicture(stop.kind === "town" ? stop.family : "harbour")} alt="" width={size} height={size} />;
export const FAMILY_COLOUR: Record<Family, string> = { timber: "#6b3f24", white: "#1f5f8f", rock: "#a85a35", stone: "#8f6420", marble: "#3f6f68", castle: "#2c5675", highland: "#40602b" };

/** Pressed by hand, so the ink is not even. */
export function Stamp({ text }: { text: string }) {
  return (
    <svg viewBox="0 0 200 200" width="170" height="170">
      <filter id="ink"><feTurbulence type="fractalNoise" baseFrequency=".055" numOctaves="4" seed="4" /><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -7 4.5" /><feComposite in="SourceGraphic" operator="in" /></filter>
      <g filter="url(#ink)" fill="none" stroke="#a5281a" strokeWidth="5">
        <circle cx="100" cy="100" r="90" /><circle cx="100" cy="100" r="80" strokeWidth="2.5" />
        <path d="M58 84V62l42-24 42 24v22M70 84V68h20v16M110 84V68h20v16" strokeWidth="4.5" strokeLinejoin="round" />
        <path d="M14 92h172v38H14z" fill="#a5281a" />
        <path d="M66 146h68M78 158h44" strokeWidth="4.5" strokeLinecap="round" />
        <text x="100" y="122" textAnchor="middle" fill="#efece4" stroke="none" fontFamily="Zeigarn" fontWeight="700" fontSize={text.length > 5 ? 31 : 36} letterSpacing="1">{text}</text>
      </g>
    </svg>
  );
}
export const Tea = ({ full }: { full: boolean }) => (
  <svg viewBox="0 0 16 22" width="13" height="18" aria-hidden="true"><path d="M3.2 1.5h9.6c.1 3-2.4 4.6-2.4 7.3 0 2.8 3 4 3 7.2 0 2.6-2 4-5.4 4s-5.4-1.4-5.4-4c0-3.2 3-4.4 3-7.2 0-2.7-2.5-4.3-2.4-7.3z" fill={full ? "#c04a12" : "none"} stroke="#f1e6d2" strokeWidth="1.3" /></svg>
);
/** What stands in a town: three small houses, or the landmark. */
export const Houses = ({ level }: { level: number }) => (
  <svg className="houses" viewBox="0 0 46 16" width="46" height="16" aria-hidden="true">
    {level === 4 ? <path d="M15 15V7l3-1V3l5-2.5L28 3v3l3 1v8z" fill="#d9a441" /> : [0, 1, 2].map((i) => <path key={i} d={`M${2 + i * 15} 14.5V7l5.5-4.5L${13 + i * 15} 7v7.5z`} fill={i < level ? "#d9a441" : "none"} stroke="#d9a441" strokeWidth="1.2" opacity={i < level ? 1 : 0.55} />)}
  </svg>
);
export const SoundIcon = ({ off }: { off: boolean }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />{off ? <path d="M16 9.5l5 5M21 9.5l-5 5" /> : <path d="M15.5 9a4.2 4.2 0 010 6M18.2 6.5a8 8 0 010 11" />}</svg>
);
export const MusicIcon = ({ off }: { off: boolean }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 17.5V6l9-2v11.5" /><ellipse cx="6.7" cy="17.5" rx="2.5" ry="2" fill="currentColor" /><ellipse cx="15.7" cy="15.5" rx="2.5" ry="2" fill="currentColor" />{off && <path d="M4 4l16 16" />}</svg>
);
export const MenuIcon = () => <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>;
/** Two choices side by side. */
export function Either<T extends string>({ value, options, onPick, label }: { value: T; options: [T, string][]; onPick: (v: T) => void; label: string }) {
  return <div className="either" role="group" aria-label={label}>{options.map(([k, t]) => <button type="button" key={k} aria-pressed={k === value} onClick={() => onPick(k)}>{t}</button>)}</div>;
}
