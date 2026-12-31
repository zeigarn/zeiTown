// What one can do besides walking: one's towns, trade, tomorrow's market, the coach, the craftsmen, help, the menu.
import { useEffect, useState, type ReactNode } from "react";
import { motifPicture } from "../scene/paint";
import { DEEDS, FAMILY_TOWNS, HARBOURS, STOP_INDEX, WEEK, type Harbour, type Town } from "../town/board";
import type { Move } from "../town/minds";
import * as R from "../town/rules";
import { Deal } from "./cards";
import { Either, Face, Houses, Motif, Plate, Sheet } from "./parts";
import type { Words } from "./words";

type Deed = Town | Harbour;
const ORDER: Deed[] = [...WEEK.flatMap((f) => FAMILY_TOWNS[f]), ...HARBOURS];
const mineOf = (g: R.Game, id: string) => ORDER.filter((s) => g.deeds[s.id].owner === id);
interface Common { g: R.Game; w: Words; act: (m: Move) => void; tap: () => void; show: (stop: number | null) => void }

/** The towns of one player; the one whose turn it is may build, sell, pawn and redeem here. */
export function Towns({ g, w, act, tap, show, who, live, close, debt }: Common & { who: string; live: boolean; close?: () => void; debt?: ReactNode }) {
  const p = R.playerById(g, who)!;
  const list = mineOf(g, who);
  const [open, setOpen] = useState<string | null>(null);
  const pick = (id: string) => {
    tap();
    const next = open === id ? null : id;
    setOpen(next);
    show(next ? STOP_INDEX.get(next)! : null);
  };
  const work = (what: R.Work, id: string, text: string) => {
    const why = R.blocked(g, what, id);
    return <Plate quiet off={!!why} note={why ? w.why[why] : undefined} onClick={() => { tap(); act({ do: "work", what, id }); }}>{text}</Plate>;
  };
  const inDebt = g.stage === "debt";
  return (
    <Sheet title={debt ? w.debtTitle(g.debt!.amount) : live ? w.mine : w.towns(p.name)} text={debt ? undefined : list.length ? w.worth(R.worth(g, who)) : w.none} onClose={close} close={w.close} foot={debt}>
      {list.length > 0 && (
        <ul className="rows">
          {list.map((s) => {
            const d = g.deeds[s.id];
            const now = open === s.id;
            return (
              <li key={s.id} className={now ? "open" : ""}>
                <button type="button" className="row" aria-expanded={now} onClick={() => pick(s.id)}>
                  <Motif stop={s} />
                  <span className="who">{w.place(s.id)}<small>{d.pawned ? w.pawned : w.rent(R.rentOf(g, s.id))}</small></span>
                  {s.kind === "town" && <><Houses level={d.level} /><span className="unseen">{w.houses(d.level)}</span></>}
                </button>
                {now && live && (
                  <div className="works">
                    {s.kind === "town" && !d.pawned && d.level < R.LANDMARK && !inDebt && work("build", s.id, w.doBuild(d.level + 1, R.buildCost(s, d.level + 1)))}
                    {s.kind === "town" && d.level > 0 && work("sell", s.id, w.doSell(R.saleValue(s, d.level)))}
                    {!d.pawned && d.level === 0 && work("pawn", s.id, w.doPawn(R.pawnValue(s)))}
                    {d.pawned && !inDebt && work("redeem", s.id, w.doRedeem(R.redeemCost(s)))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}
export function Debt(p: Common) {
  const { g, w, act, tap } = p;
  const me = R.active(g);
  const lack = g.debt!.amount - me.cash;
  return (
    <Towns {...p} who={me.id} live debt={
      <>
        <p className="lead">{lack > 0 ? w.debtText(lack) : ""}</p>
        <Plate off={lack > 0} onClick={() => { tap(); act({ do: "payDebt", help: false }); }}>{w.debtPay(g.debt!.amount)}</Plate>
        {lack > 0 && <Plate quiet onClick={() => { tap(); act({ do: "payDebt", help: true }); }}>{w.debtHelp}</Plate>}
      </>
    } />
  );
}

export function Invite({ g, w, act, tap, close }: Common & { close: () => void }) {
  const me = R.active(g).id;
  return (
    <Sheet title={w.inviteTitle} text={w.inviteText(R.RULES.pitch)} onClose={close} close={w.close}>
      <ul className="rows">
        {WEEK.filter((f) => R.canInvite(g, f)).map((f) => (
          <li key={f}>
            <button type="button" className="row" onClick={() => { tap(); close(); act({ do: "invite", family: f }); }}>
              <img className="motif" src={motifPicture(f)} alt="" width={34} height={34} />
              <span className="who">{w.family[f]}<small>{FAMILY_TOWNS[f].filter((t) => g.deeds[t.id].owner === me).map((t) => w.place(t.id)).join(", ")}</small></span>
              <b>{w.inviteFor(R.pitchMoney(g, me, f))}</b>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

export function Bus({ w, act, tap, leads }: Common & { leads: (id: string) => string }) {
  return (
    <Sheet wide title={w.busTitle} text={w.busText(R.RULES.busFare)} foot={<Plate quiet onClick={() => { tap(); act({ do: "decline" }); }}>{w.noBus}</Plate>}>
      <ul className="rows two">
        {[...DEEDS].sort((a, b) => ((STOP_INDEX.get(a.id)! + 8) % 32) - ((STOP_INDEX.get(b.id)! + 8) % 32)).map((s) => (
          <li key={s.id}>
            <button type="button" className="row" onClick={() => { tap(); act({ do: "bus", to: s.id }); }}><Motif stop={s} /><span className="who">{w.place(s.id)}<small>{leads(s.id)}</small></span></button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
export function Inn({ g, w, act, tap }: Common) {
  return (
    <Sheet title={w.innTitle} text={w.innText} foot={<Plate quiet onClick={() => { tap(); act({ do: "decline" }); }}>{w.noInn}</Plate>}>
      <ul className="rows">
        {R.craftsmenTargets(g).filter((s): s is Town => s.kind === "town").map((s) => {
          const level = g.deeds[s.id].level + 1;
          return (
            <li key={s.id}>
              <button type="button" className="row" onClick={() => { tap(); act({ do: "work", what: "build", id: s.id }); }}><Motif stop={s} /><span className="who">{w.place(s.id)}<small>{w.houses(level)}</small></span><b>{w.num(Math.ceil(R.buildCost(s, level) / 2))}</b></button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}

export function Trade({ g, w, act, tap, close, refused }: Common & { close: () => void; refused: number }) {
  const me = R.active(g);
  const others = R.inPlay(g).filter((p) => p !== me);
  const [to, setTo] = useState(others[0].id);
  const [give, setGive] = useState<string[]>([]);
  const [take, setTake] = useState<string[]>([]);
  /** Above zero I pay, below I am paid. */
  const [cash, setCash] = useState(0);
  const [asking, setAsking] = useState(false);
  const [told, setTold] = useState(refused);
  const them = R.playerById(g, to)!;
  const loose = (id: string) => mineOf(g, id).filter((s) => s.kind === "harbour" || !R.familyBuilt(g, s));
  const t: R.Trade = { from: me.id, to, give, take, giveCash: Math.max(0, cash), takeCash: Math.max(0, -cash) };
  const why = R.tradeProblem(g, t);
  const turn = (list: string[], set: (v: string[]) => void, id: string) => { tap(); setTold(refused); set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]); };
  const money = (v: number) => { setTold(refused); setCash(Math.max(-them.cash, Math.min(me.cash, v))); };
  if (asking)
    return (
      <Sheet title={w.deal(them.name)} foot={<><Plate onClick={() => { tap(); close(); act({ do: "offer", trade: t }); }}>{w.accept}</Plate><Plate quiet onClick={() => { tap(); setAsking(false); }}>{w.refuse}</Plate></>}>
        <Deal g={g} t={t} w={w} />
      </Sheet>
    );
  const column = (title: string, id: string, list: string[], set: (v: string[]) => void) => (
    <div>
      <h3>{title}</h3>
      {loose(id).length === 0 && <p className="lead">{w.nothing}</p>}
      <ul className="picks">{loose(id).map((s) => <li key={s.id}><button type="button" aria-pressed={list.includes(s.id)} onClick={() => turn(list, set, s.id)}><Motif stop={s} size={26} /><span>{w.place(s.id)}<small>{g.deeds[s.id].pawned ? w.pawned : w.num(s.price)}</small></span></button></li>)}</ul>
    </div>
  );
  return (
    <Sheet wide title={w.tradeTitle} onClose={close} close={w.close} foot={
      <>
        <p className="lead" role="status">{refused !== told ? w.refused(them.name) : why && why !== "trade.empty" ? w.why[why] : ""}</p>
        <Plate off={!!why} onClick={() => { tap(); if (them.mind) act({ do: "offer", trade: t }); else setAsking(true); }}>{w.offerTo(them.name)}</Plate>
      </>
    }>
      <div className="faces" role="group" aria-label={w.tradeWith}>
        {others.map((p) => <button type="button" key={p.id} aria-pressed={p.id === to} onClick={() => { tap(); setTo(p.id); setTake([]); setCash(0); setTold(refused); }}><Face figure={p.figure} size={36} /><span>{p.name}<small>{w.num(p.cash)}</small></span></button>)}
      </div>
      <div className="deal">{column(w.give, me.id, give, setGive)}{column(w.take, to, take, setTake)}</div>
      <div className="money">
        <button type="button" className="step" aria-label={w.lessCash} onClick={() => { tap(); money(cash - 10); }}>−</button>
        <label><span>{cash > 0 ? w.youPay(cash) : cash < 0 ? w.youGet(-cash) : w.noCash}</span><input type="range" aria-label={w.cash} min={-Math.floor(them.cash / 10) * 10} max={Math.floor(me.cash / 10) * 10} step={10} value={cash} onChange={(e) => money(Number(e.target.value))} /></label>
        <button type="button" className="step" aria-label={w.moreCash} onClick={() => { tap(); money(cash + 10); }}>+</button>
      </div>
    </Sheet>
  );
}

export function Help({ w, close }: { w: Words; close: () => void }) {
  return (
    <Sheet wide title={w.how} onClose={close} close={w.close}>
      <div className="help" tabIndex={0} role="group" aria-label={w.how}>{w.help.map(([a, b]) => <section key={a}><h3>{a}</h3><p>{b}</p></section>)}<p>{w.keys}</p></div>
    </Sheet>
  );
}
export interface Wishes { volume: number; muted: boolean; music: boolean; calm: boolean; pace: "calm" | "brisk" | "quick" }
export function Menu({ w, wish, setWish, setLang, close, help, leave }: { w: Words; wish: Wishes; setWish: (v: Partial<Wishes>) => void; setLang: (l: "en" | "tr") => void; close: () => void; help: () => void; leave?: () => void }) {
  const [sure, setSure] = useState(false);
  useEffect(() => setSure(false), [leave]);
  const Switch = ({ on, set, text }: { on: boolean; set: (v: boolean) => void; text: string }) => <button type="button" className="switch" role="switch" aria-checked={on} onClick={() => set(!on)}><span>{text}</span><i aria-hidden="true" /></button>;
  return (
    <Sheet title={w.menu} onClose={close} close={w.close} foot={leave && (sure ? <><p className="lead">{w.leaveText}</p><Plate quiet onClick={leave}>{w.leave}</Plate></> : <Plate quiet onClick={() => setSure(true)}>{w.leave}</Plate>)}>
      <div className="wishes">
        {Switch({ on: !wish.muted, set: (v) => setWish({ muted: !v }), text: w.sound })}
        <label className="line"><span>{w.volume}</span><input type="range" min={0} max={1} step={0.05} value={wish.volume} onChange={(e) => setWish({ volume: Number(e.target.value), muted: false })} /></label>
        {Switch({ on: wish.music, set: (v) => setWish({ music: v }), text: w.music })}
        <div className="line"><span>{w.pace}</span><Either label={w.pace} value={wish.pace} options={[["calm", w.paces.calm], ["brisk", w.paces.brisk], ["quick", w.paces.quick]]} onPick={(pace) => setWish({ pace })} /></div>
        {Switch({ on: wish.calm, set: (v) => setWish({ calm: v }), text: w.motion })}
        <div className="line"><span>{w.language}</span><Either label={w.language} value={w.lang} options={[["tr", "Türkçe"], ["en", "English"]]} onPick={setLang} /></div>
        <Plate quiet onClick={help}>{w.how}</Plate>
      </div>
    </Sheet>
  );
}
