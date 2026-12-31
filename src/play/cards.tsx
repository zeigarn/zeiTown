// Paper on the table: deeds, notices, offers.
import { useEffect, type ReactNode } from "react";
import { motifPicture } from "../scene/paint";
import { FAMILY_TOWNS, HARBOURS, STOPS, isDeed, stopAt, type Harbour, type Town } from "../town/board";
import * as R from "../town/rules";
import { COLOURS, type FigureId } from "./figures";
import { Hold, Motif, Plate, Stamp } from "./parts";
import { FAMILY_COLOUR } from "./seats";
import type { Sounds } from "./sound";
import type { Words } from "./words";

export function DeedCard({ g, s, w, sounds, stamped, choice }: { g: R.Game; s: Town | Harbour; w: Words; sounds: Sounds; stamped?: boolean; choice: ReactNode }) {
  const p = R.active(g);
  const deed = g.deeds[s.id];
  useEffect(() => { sounds.play("paper"); sounds.play("slip", { delay: 0.12, gain: 0.7 }); }, [sounds, s.id]);
  // Somebody else's deed as it is; a free one as if it were already yours.
  const own = R.copy(g);
  if (!deed.owner) own.deeds[s.id].owner = p.id;
  own.deeds[s.id].pawned = false;
  const holder = own.deeds[s.id].owner!;
  const rent = (level: number) => R.rentOf(own, s.id, level, false).toLocaleString(w.lang);
  const kin = s.kind === "town" ? FAMILY_TOWNS[s.family] : HARBOURS;
  const held = kin.filter((k) => own.deeds[k.id].owner === holder).length;
  const rows: [string, string, number][] = s.kind === "town" ? [[w.deed.bare, rent(0), 0], ...w.deed.houses.map((h, i): [string, string, number] => [h, rent(i + 1), i + 1]), [w.deed.landmark, rent(4), 4]] : R.RULES.harbourRent.map((r, i) => [w.deed.harbours[i], String(r), i]);
  const now = s.kind === "town" ? (deed.owner ? deed.level : -1) : deed.owner ? held - 1 : -1;
  const who = R.playerById(g, deed.owner);
  const fine = who ? `${who === p ? w.deed.mine : w.deed.owner(who.name)}${deed.pawned ? ` ${w.pawned}.` : ""}` : s.kind === "town" ? (held === 3 ? w.deed.completes : held === 2 ? w.deed.second : w.deed.market) : "";
  return (
    <section className={`deed${stamped ? " stamped" : ""}`} role="dialog" aria-label={`${w.deed.of}: ${w.place(s.id)}`}>
      <div className="paper">
        <header style={{ ["--family" as string]: s.kind === "town" ? FAMILY_COLOUR[s.family] : "#0c5a5f" }}>
          <img src={motifPicture(s.kind === "town" ? s.family : "harbour")} alt="" width={76} height={76} />
          <p>{s.kind === "town" ? w.deed.of : w.deed.harbour}</p>
          <h2>{w.place(s.id)}</h2>
        </header>
        <p className="tell">{w.deed.rent}</p>
        <dl>{rows.map(([a, b, l]) => <div key={a} className={l === now ? "now" : ""}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
        <ul className="kin" aria-label={w.deed.family}>
          {kin.map((k) => {
            const o = R.playerById(g, g.deeds[k.id].owner);
            return <li key={k.id} className={k.id === s.id ? "this" : ""}><i style={{ background: o ? COLOURS[o.figure as FigureId] : "transparent" }} />{w.place(k.id)}<span className="unseen"> ({o ? (o === p ? w.deed.yours : o.name) : w.deed.free})</span></li>;
          })}
        </ul>
        <p className="fine">{fine}</p>
        <div className="mark" aria-hidden="true"><Stamp text={w.deed.sold} /></div>
      </div>
      <div className="choice">{choice}</div>
    </section>
  );
}
export function BuyCard({ g, s, w, sounds, stamped, buy, leave }: { g: R.Game; s: Town | Harbour; w: Words; sounds: Sounds; stamped: boolean; buy: () => void; leave: () => void }) {
  const short = R.active(g).cash < s.price;
  const strike = () => {
    sounds.play("stamp", { gain: 1.1 });
    sounds.play("book", { gain: 1, rate: 0.8 });
    sounds.play("block", { gain: 0.55, rate: 0.72, delay: 0.006 });
    sounds.play("paper", { gain: 0.5, delay: 0.14, rate: 1.2 });
    buy();
  };
  return (
    <DeedCard g={g} s={s} w={w} sounds={sounds} stamped={stamped} choice={
      <>
        <Hold off={short || stamped} label={w.deed.buy(w.money(s.price))} hint={short ? w.deed.short : w.deed.hold} again={w.deed.again} onDone={strike} />
        <Leave onClick={leave} off={stamped} focus={short}>{w.deed.leave}</Leave>
      </>
    } />
  );
}
function Leave({ children, onClick, off, focus }: { children: ReactNode; onClick: () => void; off?: boolean; focus?: boolean }) {
  return <button type="button" className="leave" autoFocus={focus} onClick={onClick} disabled={off}>{children}</button>;
}
/** Any stop of the board, looked at by pressing on it. */
export function Peek({ g, stop, w, sounds, close }: { g: R.Game; stop: number; w: Words; sounds: Sounds; close: () => void }) {
  const s = STOPS[stop];
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [close]);
  const shut = <Plate quiet focus onClick={close}>{w.close}</Plate>;
  if (isDeed(s)) return <DeedCard g={g} s={s} w={w} sounds={sounds} choice={shut} />;
  return (
    <section className="deed slip" role="dialog" aria-label={w.place(s.id)}>
      <div className="paper"><h2>{w.place(s.id)}</h2><p>{w.corner[s.kind === "board" ? "board" : s.id]}</p></div>
      <div className="choice">{shut}</div>
    </section>
  );
}
/** What is pinned to the board. */
export function Notice({ id, w, name, read, person }: { id: string; w: Words; name: string; read: () => void; person: boolean }) {
  return (
    <section className="deed slip pinned" role="dialog" aria-label={w.notice}>
      <div className="paper"><i className="pin" aria-hidden="true" /><p className="to">{name}</p><p className="big">{w.notices[id]}</p></div>
      {person && <div className="choice"><Plate focus onClick={read}>{w.read}</Plate></div>}
    </section>
  );
}
export function Goods({ ids, cash, w }: { ids: string[]; cash: number; w: Words }) {
  return (
    <ul className="goods">
      {ids.map((id) => <li key={id}><Motif stop={stopAt(id)} size={30} />{w.place(id)}</li>)}
      {cash > 0 && <li className="cashline">{w.money(cash)}</li>}
    </ul>
  );
}
/** Two columns: what goes there, what comes here. */
export function Deal({ g, t, w }: { g: R.Game; t: R.Trade; w: Words }) {
  const from = R.playerById(g, t.from)!.name;
  return (
    <div className="deal">
      <div><h3>{w.gives(from)}</h3><Goods ids={t.give} cash={t.giveCash} w={w} /></div>
      <div><h3>{w.wants(from)}</h3><Goods ids={t.take} cash={t.takeCash} w={w} /></div>
    </div>
  );
}
export function Offer({ g, t, w, reply }: { g: R.Game; t: R.Trade; w: Words; reply: (yes: boolean) => void }) {
  const [from, to] = [R.playerById(g, t.from)!, R.playerById(g, t.to)!];
  const several = g.players.filter((p) => !p.mind && !p.out).length > 1;
  return (
    <section className="deed slip" role="dialog" aria-label={w.asks(from.name)}>
      <div className="paper">
        <h2>{w.asks(from.name)}</h2>
        {several && <p>{w.asksFor(to.name)}</p>}
        <Deal g={g} t={t} w={w} />
      </div>
      <div className="choice pair"><Plate onClick={() => reply(true)}>{w.accept}</Plate><Plate quiet focus onClick={() => reply(false)}>{w.refuse}</Plate></div>
    </section>
  );
}
