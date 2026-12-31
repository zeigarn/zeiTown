// Before the first throw: the title, and who sits where.
import { useEffect, useRef, useState } from "react";
import { MINDS } from "../town/minds";
import * as R from "../town/rules";
import { FIGURES, type FigureId } from "./figures";
import { Either, Face, Plate, Sheet } from "./parts";
import type { Words } from "./words";

export interface Seat { figure: FigureId; name: string; mind: boolean }
export const FIRST: Seat[] = [{ figure: "kangal", name: "", mind: false }, { figure: "frog", name: "", mind: true }, { figure: "bear", name: "", mind: true }];

/** Names are told apart by the game, so no two may be alike. */
export function seatsOf(seats: Seat[], w: Words, rnd: () => number): R.Seat[] {
  const taken = new Set<string>();
  const minds = Object.keys(MINDS);
  const from = Math.floor(rnd() * minds.length);
  return seats.map((s, i) => {
    const base = s.name.trim().replace(/\s+/g, " ").slice(0, 14) || w.figures[s.figure];
    let name = base;
    for (let k = 2; taken.has(name); k += 1) name = `${base} ${k}`;
    taken.add(name);
    return { name, figure: s.figure, mind: s.mind ? minds[(from + i) % minds.length] : null };
  });
}

export function Title({ w, kept, begin, resume, help }: { w: Words; kept: R.Game | null; begin: () => void; resume: () => void; help: () => void }) {
  return (
    <main className="intro">
      <h1 className="name">ZeiTown</h1>
      <p>{w.intro}</p>
      <div className="ways">
        {kept && <Plate big focus note={w.kept(kept.day, kept.days, kept.players.filter((p) => !p.out).map((p) => p.name).join(", "))} onClick={resume}>{w.resume}</Plate>}
        <Plate big={!kept} quiet={!!kept} focus={!kept} onClick={begin}>{w.begin}</Plate>
        <button type="button" className="leave" onClick={help}>{w.how}</button>
      </div>
    </main>
  );
}

export function Setup({ w, first, length: was, tap, changed, back, start }: { w: Words; first: Seat[]; length: R.Length; tap: () => void; changed: (s: Seat[], l: R.Length) => void; back: () => void; start: (s: Seat[], l: R.Length) => void }) {
  const [seats, setSeats] = useState(first);
  const [length, setLength] = useState(was);
  const [picking, setPicking] = useState<number | null>(null);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => changed(seats, length), [seats, length, changed]);
  const change = (i: number, s: Partial<Seat>) => { setSeats(seats.map((x, k) => (k === i ? { ...x, ...s } : x))); };
  const choose = (i: number, f: FigureId) => {
    tap();
    // If somebody else has it, the two swap.
    setSeats(seats.map((x, k) => (k === i ? { ...x, figure: f } : x.figure === f ? { ...x, figure: seats[i].figure } : x)));
    setPicking(null);
    list.current?.querySelectorAll<HTMLElement>(".seat .pick")[i]?.focus();
  };
  const weeks = R.RULES.weeks[length][seats.length - R.MIN_PLAYERS];
  return (
    <Sheet title={w.seats} onClose={back} close={w.back} text={seats.filter((s) => !s.mind).length > 1 ? w.oneDevice : undefined} foot={<Plate big onClick={() => start(seats, length)}>{w.start}</Plate>}>
      <ul className="seats" ref={list}>
        {seats.map((s, i) => (
          <li key={i} aria-label={w.seat(i + 1)}>
            <div className="seat">
              <button type="button" className="pick" aria-expanded={picking === i} aria-label={w.figureOf(w.figures[s.figure])} onClick={() => { tap(); setPicking(picking === i ? null : i); }}><Face figure={s.figure} size={44} /></button>
              <input type="text" value={s.name} maxLength={14} placeholder={w.figures[s.figure]} aria-label={w.nameOf(i + 1)} autoComplete="off" spellCheck={false} onChange={(e) => change(i, { name: e.target.value })} />
              <button type="button" className="kind" aria-pressed={s.mind} onClick={() => { tap(); change(i, { mind: !s.mind }); }}>{s.mind ? w.computer : w.person}</button>
              <button type="button" className="shut" aria-label={w.remove(s.name || w.figures[s.figure])} disabled={seats.length <= R.MIN_PLAYERS} onClick={() => { tap(); setPicking(null); setSeats(seats.filter((_, k) => k !== i)); }}><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg></button>
            </div>
            {picking === i && <div className="figures" role="group">{FIGURES.map((f) => <button type="button" key={f} aria-label={w.figures[f]} aria-pressed={f === s.figure} className={seats.some((x) => x.figure === f) ? "taken" : ""} onClick={() => choose(i, f)}><Face figure={f} size={44} /></button>)}</div>}
          </li>
        ))}
      </ul>
      {seats.length < R.MAX_PLAYERS && <button type="button" className="more" onClick={() => { tap(); setSeats([...seats, { figure: FIGURES.find((f) => !seats.some((s) => s.figure === f))!, name: "", mind: true }]); }}>{w.add}</button>}
      <div className="line"><span>{w.length}</span><Either label={w.length} value={length} options={[["short", w.short], ["full", w.full]]} onPick={(l) => { tap(); setLength(l); }} /></div>
      <p className="lead">{length === "short" ? w.shortText(weeks) : w.fullText(weeks)}</p>
    </Sheet>
  );
}
