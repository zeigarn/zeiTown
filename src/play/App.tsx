import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { motifPicture } from "../scene/paint";
import { Stage } from "../scene/stage";
import { HARBOURS, STOPS, isDeed, stopAt, type Town } from "../town/board";
import { pack, unpack } from "../town/keep";
import type { Move } from "../town/minds";
import * as R from "../town/rules";
import { BuyCard, Notice, Offer, Peek } from "./cards";
import { COLOURS, FIGURES, type FigureId } from "./figures";
import { Bus, Debt, Help, Inn, Invite, Menu, Towns, Trade, type Wishes } from "./panels";
import { Face, MenuIcon, MusicIcon, Plate, SoundIcon, Tea } from "./parts";
import { rngFrom } from "./rng";
import { FIRST, seatsOf, type Seat } from "./seats";
import { Setup, Title } from "./setup";
import { Sounds } from "./sound";
import { Table } from "./table";
import { WORDS, type Words } from "./words";

const q = new URLSearchParams(location.search);
const film = q.has("film");
const stored = (k: string) => { try { return localStorage.getItem(`zeitown.${k}`); } catch { return null; } };
const store = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(`zeitown.${k}`); else localStorage.setItem(`zeitown.${k}`, v); } catch { /* private window */ } };
const isPhone = () => innerWidth < 760 || innerHeight > innerWidth * 1.1;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const PACE = { calm: 0.85, brisk: 1.15, quick: 1.9 };
/** Everything the page keeps between visits, each with something to fall back on. */
const read = <T,>(k: string, or: T, ok: (v: T) => boolean): T => { try { const v = JSON.parse(stored(k) ?? "null") as T; return v !== null && ok(v) ? v : or; } catch { return or; } };
const keptWishes = () => read<Wishes>("wishes", { volume: 0.8, muted: false, music: true, calm: reduced.matches, pace: "brisk" }, (v) => typeof v.volume === "number" && v.volume >= 0 && v.volume <= 1 && v.pace in PACE);
const keptSeats = () => read<Seat[]>("seats", FIRST, (v) => Array.isArray(v) && v.length >= R.MIN_PLAYERS && v.length <= R.MAX_PLAYERS && v.every((s) => FIGURES.includes(s.figure) && typeof s.name === "string") && new Set(v.map((s) => s.figure)).size === v.length);

type Screen = "title" | "setup" | "play";
export function App() {
  const [lang, setLang] = useState<"en" | "tr">(() => ((q.get("lang") ?? stored("lang") ?? (navigator.language.startsWith("tr") ? "tr" : "en")) === "tr" ? "tr" : "en"));
  const w = WORDS[lang];
  const canvas = useRef<HTMLCanvasElement>(null);
  const [table, setTable] = useState<Table | null>(null);
  const [failed, setFailed] = useState(false);
  const [screen, setScreen] = useState<Screen>("title");
  const [sounds] = useState(() => new Sounds());
  const [wish, wishes] = useState<Wishes>(keptWishes);
  const [over, setOver] = useState<"menu" | "help" | null>(null);
  const [kept, setKept] = useState<R.Game | null>(() => unpack(stored("game"), FIGURES));
  const [seats, setSeats] = useState<Seat[]>(keptSeats);
  const [length, setLength] = useState<R.Length>(() => (stored("length") === "full" ? "full" : "short"));
  const now = useRef({ w, wish });
  now.current = { w, wish };
  const rnd = useRef(q.has("seed") ? rngFrom(Number(q.get("seed"))) : Math.random);

  useEffect(() => {
    document.documentElement.lang = lang;
    store("lang", lang);
    table?.signs(w);
  }, [lang, w, table]);
  useEffect(() => {
    sounds.set(wish.volume, wish.muted, wish.music);
    table?.setPace(PACE[wish.pace]);
    document.documentElement.classList.toggle("calm", wish.calm);
    store("wishes", JSON.stringify(wish));
  }, [sounds, wish, table]);
  // While one reads the menu, the table waits.
  useEffect(() => { if (table) table.time.paused = over !== null; }, [table, over]);

  useEffect(() => {
    let gone = false;
    let frame = 0;
    const off: (() => void)[] = [];
    void (async () => {
      let stage: Stage;
      try {
        stage = new Stage(canvas.current!, { phone: isPhone() || matchMedia("(pointer: coarse)").matches });
      } catch (e) {
        console.error(e);
        setFailed(true);
        return;
      }
      sounds.now = () => stage.time;
      await Promise.all([document.fonts.load('700 40px "Zeigarn"'), document.fonts.load('600 40px "Zeigarn Text"')]);
      const t = new Table({ stage, sounds, calm: () => now.current.wish.calm, rnd: rnd.current, save: (g) => { store("game", g.stage === "over" ? null : pack(g)); } });
      t.signs(now.current.w);
      try {
        await t.build();
      } catch (e) {
        console.error(e);
        setFailed(true);
        return;
      }
      if (gone) return stage.dispose();
      sounds.fetch();
      const fine = Math.min(devicePixelRatio, stage.phone ? 1.6 : 1.4);
      let dpr = fine;
      const fit = (jump = false) => {
        stage.resize(innerWidth, innerHeight, dpr);
        t.layout(isPhone(), jump);
      };
      fit(true);
      const onResize = () => fit(true);
      const onPoint = (e: PointerEvent) => { if (e.pointerType === "mouse") t.camera.pointer = { x: (e.clientX / innerWidth) * 2 - 1, y: (e.clientY / innerHeight) * 2 - 1 }; };
      const onHide = () => sounds.sleep(document.hidden);
      addEventListener("resize", onResize);
      addEventListener("pointermove", onPoint);
      document.addEventListener("visibilitychange", onHide);
      off.push(() => { removeEventListener("resize", onResize); removeEventListener("pointermove", onPoint); document.removeEventListener("visibilitychange", onHide); stage.dispose(); });
      stage.frame(1 / 60);
      const hook = window as unknown as Record<string, unknown>;
      hook.table = t;
      hook.stage = stage;
      hook.sounds = sounds;
      if (!film) {
        // If the picture cannot keep up, it gets coarser before it gets slower.
        let last = performance.now();
        // Something else may have held the machine up, so it tries the finer picture again, each time later.
        let slow = 0;
        let seen = 0;
        let patience = 300;
        const loop = (at: number) => {
          frame = requestAnimationFrame(loop);
          const dt = (at - last) / 1000;
          last = at;
          if (dt < 0.25) {
            seen += 1;
            slow += (dt - slow) * 0.05;
            if (seen > 45 && slow > 1 / 50 && dpr > 0.8) {
              dpr = Math.max(0.8, dpr * 0.84);
              seen = 0;
              slow = 1 / 60;
              patience = Math.min(patience * 1.6, 4000);
              fit();
            } else if (seen > patience && slow < 1 / 56 && dpr < fine) {
              dpr = Math.min(fine, dpr / 0.84);
              seen = 0;
              fit();
            }
          }
          stage.frame(Math.min(dt, 0.05));
        };
        frame = requestAnimationFrame(loop);
      }
      setTable(t);
      hook.ready = true;
      t.ready.then(() => { hook.whole = true; }, (e) => { console.error(e); setFailed(true); });
    })();
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      off.forEach((f) => f());
    };
  }, [sounds]);

  const tap = useCallback(() => sounds.play("tap", { gain: 0.9 }), [sounds]);
  const wake = () => void sounds.start().then(() => { sounds.play("wood"); sounds.play("felt", { delay: 0.05 }); });
  const go = (to: Screen) => {
    setOver(null);
    setScreen(to);
    if (to === "setup") {
      table!.more();
      table!.look("guests");
    }
  };
  const play = (g: R.Game) => {
    go("play");
    void table!.start(g);
  };
  const changed = useCallback((s: Seat[], l: R.Length) => {
    setSeats(s);
    setLength(l);
    store("seats", JSON.stringify(s));
    store("length", l);
    table?.guests(s.map((x) => x.figure));
  }, [table]);
  const home = () => {
    setKept(unpack(stored("game"), FIGURES));
    table!.rest();
    go("title");
  };
  const deal = (s: Seat[], l: R.Length) => play(R.newGame(seatsOf(s, w, rnd.current), l, rnd.current));
  return (
    <>
      <canvas ref={canvas} className="scene" aria-hidden="true" />
      {failed ? <main className="intro"><h1 className="name">ZeiTown</h1><p>{w.failed}</p></main> : !table ? <main className="intro"><h1 className="name">ZeiTown</h1><p role="status" className="loading">{w.loading}</p></main> : (
        <>
          {screen === "title" && <Title key={String(!!kept)} w={w} kept={kept} help={() => { tap(); setOver("help"); }} begin={() => { wake(); go("setup"); }} resume={() => { wake(); play(kept!); }} />}
          {screen === "setup" && <Setup w={w} first={seats} length={length} tap={tap} changed={changed} back={() => { table.rest(); go("title"); }} start={(s, l) => { tap(); deal(s, l); }} />}
          {screen === "play" && <Play table={table} w={w} sounds={sounds} tap={tap} held={over !== null} again={() => { tap(); deal(seats, length); }} home={home} />}
          <nav className={`tools${screen === "play" ? " playing" : ""}`} aria-label={w.menu}>
            <button type="button" className="tool" aria-label={w.sound} aria-pressed={!wish.muted} onClick={() => wishes({ ...wish, muted: !wish.muted })}><SoundIcon off={wish.muted} /></button>
            <button type="button" className="tool" aria-label={w.music} aria-pressed={wish.music} onClick={() => wishes({ ...wish, music: !wish.music })}><MusicIcon off={!wish.music} /></button>
            <button type="button" className="tool" aria-label={w.menu} aria-expanded={over === "menu"} onClick={() => { tap(); setOver(over === "menu" ? null : "menu"); }}><MenuIcon /></button>
          </nav>
          {over === "menu" && <div className="over"><Menu w={w} wish={wish} setWish={(v) => wishes({ ...wish, ...v })} setLang={setLang} close={() => setOver(null)} help={() => setOver("help")} leave={screen === "play" ? home : undefined} /></div>}
          {over === "help" && <div className="over"><Help w={w} close={() => setOver(null)} /></div>}
        </>
      )}
    </>
  );
}

type Panel = "trade" | "invite" | { of: string } | { peek: number } | null;
function Play({ table, w, sounds, tap, held, again, home }: { table: Table; w: Words; sounds: Sounds; tap: () => void; held: boolean; again: () => void; home: () => void }) {
  const v = useSyncExternalStore(table.subscribe, table.snapshot);
  const g = v.game;
  const [panel, setPanel] = useState<Panel>(null);
  const [stamped, setStamped] = useState(false);
  const act = useCallback((m: Move) => void table.move(m), [table]);
  const show = useCallback((stop: number | null) => table.setCard(true, stop), [table]);
  const p = g ? R.active(g) : null;
  const mine = !!p && !p.mind && !v.busy && !v.over;
  const stop = p ? STOPS[p.pos] : STOPS[0];
  const stage = mine ? g!.stage : null;
  const buying = stage === "buy" && isDeed(stop);
  const forced = stage === "debt" || stage === "bus" || stage === "craftsmen";
  const paper = !!v.notice || !!v.ask;
  const peek = panel && typeof panel === "object" && "peek" in panel ? panel.peek : null;
  const free = stage === "roll" || stage === "end";
  // A panel belongs to a moment; when that is over, so is the panel.
  const open = panel !== null && !buying && !forced && !paper && !v.over && (mine || peek !== null || typeof panel === "object") ? panel : null;
  useEffect(() => {
    if (v.over) return;
    if (buying) table.setCard(!stamped, stamped ? null : p!.pos);
    else if (v.ask) table.setCard(true, STOPS.indexOf(stopAt([...v.ask.take, ...v.ask.give][0])));
    else if (v.notice || peek !== null) table.setCard(true, peek);
    else if (!open && !forced) table.setCard(false);
    else if (!v.busy) table.setCard(true);
    // The pose follows the card, not every change of the game.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table, buying, stamped, open, forced, v.notice, v.ask, v.busy, v.over, peek]);
  useEffect(() => setPanel(null), [v.turn, v.over]);

  // Several things to choose from: the group takes the focus, so that a stray Enter does nothing and Tab leads in.
  const acts = useRef<HTMLElement>(null);
  const choosing = stage === "end" && !open && !held;
  useEffect(() => { if (choosing) acts.current?.focus({ preventScroll: true }); }, [choosing]);

  // How much room the purses take on a phone, for all that lies under them.
  const size = !g ? 0 : g.players.length > 4 ? 118 : g.players.length > 2 ? 122 : 66;
  useEffect(() => { document.documentElement.style.setProperty("--purses", `${size}px`); }, [size]);

  // The board itself: a press looks at a stop, a drag turns it, a press while others play hurries them.
  useEffect(() => {
    const el = document.querySelector<HTMLElement>(".scene")!;
    let from: { x: number; y: number; moved: boolean } | null = null;
    const down = (e: PointerEvent) => { from = { x: e.clientX, y: e.clientY, moved: false }; };
    const move = (e: PointerEvent) => {
      if (!from || held) return;
      const dx = e.clientX - from.x;
      if (!from.moved && Math.abs(dx) < 9) return;
      from.moved = true;
      from.x = e.clientX;
      table.turnBoard((dx / innerWidth) * 2.6);
    };
    const up = (e: PointerEvent) => {
      const f = from;
      from = null;
      if (!f || f.moved || held) return;
      if (table.view.busy) return table.hurry();
      const s = table.under(e.clientX, e.clientY);
      if (s !== null && free) setPanel({ peek: s });
    };
    const key = (e: KeyboardEvent) => {
      if (held || (e.key !== "ArrowLeft" && e.key !== "ArrowRight") || e.target instanceof HTMLInputElement) return;
      table.turnBoard(e.key === "ArrowLeft" ? Math.PI / 4 : -Math.PI / 4);
    };
    el.addEventListener("pointerdown", down);
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("keydown", key);
    return () => { el.removeEventListener("pointerdown", down); removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("keydown", key); };
  }, [table, free, held]);

  if (!g || !p) return null;
  const shown = g.players[v.turn];
  const last = v.lines[v.lines.length - 1];
  const total = g.dice ? g.dice[0] + g.dice[1] : 0;
  const leads = (id: string, pays = true) => {
    const s = stopAt(id);
    const d = isDeed(s) ? g.deeds[s.id] : null;
    if (!d || !isDeed(s)) return "";
    return !d.owner ? w.sale(s.price) : d.owner === p.id ? w.deed.yours : pays && !d.pawned ? w.pay(R.rentOf(g, s.id)) : w.free;
  };
  const ahead = (steps: number) => {
    const { id } = STOPS[(p.pos + steps + STOPS.length) % STOPS.length];
    const l = leads(id);
    return `${w.place(id)}${l ? `, ${l}` : ""}`;
  };
  const builds = stage === "end" ? R.deedsOf(g, p.id).filter((s): s is Town => s.kind === "town" && !R.blocked(g, "build", s.id)).sort((a, b) => g.calendar.indexOf(a.family) - g.calendar.indexOf(b.family)).slice(0, table.phone ? 1 : 2) : [];
  const common = { g, w, act, tap, show };
  const shut = () => { tap(); setPanel(null); };
  const canTrade = R.inPlay(g).length > 1 && R.inPlay(g).some((x) => R.deedsOf(g, x.id).length > 0);
  const reader = g.players[v.turn];
  return (
    <main className={`play n${g.players.length > 4 ? "many" : g.players.length > 2 ? "some" : "two"}`}>
      <ul className="purses">
        {g.players.map((x, i) => (
          <li key={x.id}>
            <button type="button" className={`purse${i === v.turn && !v.over ? " on" : ""}${x.out ? " out" : ""}`} style={{ ["--own" as string]: COLOURS[x.figure as FigureId] }} disabled={x.out || v.over || (!mine && !v.busy)} aria-label={`${x.name}, ${w.money(v.cash[x.id] ?? 0)}, ${w.tea(v.tea[x.id] ?? 0)}`} onClick={() => { tap(); setPanel({ of: x.id }); }}>
              <Face figure={x.figure} size={56} />
              <span className="name">{x.name}</span>
              <span className="cash">{x.out ? "" : w.num(v.cash[x.id] ?? 0)}</span>
              <span className="glasses" aria-hidden="true">{[0, 1, 2].map((k) => <Tea key={k} full={k < (v.tea[x.id] ?? 0)} />)}</span>
            </button>
          </li>
        ))}
      </ul>
      <Week g={g} week={v.week} day={v.day} w={w} />
      <div className="unseen" role="log" aria-live="polite">{v.lines.map((l) => <p key={l.n}>{w.line(l.k, l.p ?? {})}</p>)}</div>

      {buying && isDeed(stop) && <BuyCard key={stop.id} g={g} s={stop} w={w} sounds={sounds} stamped={stamped} leave={() => { sounds.play("slip"); act({ do: "decline" }); }} buy={() => { setStamped(true); window.setTimeout(() => { act({ do: "buy" }); setStamped(false); }, 750); }} />}
      {v.notice && <Notice id={v.notice} w={w} name={reader.name} person={!reader.mind} read={() => { sounds.play("slip"); table.read(); }} />}
      {v.ask && <Offer g={g} t={v.ask} w={w} reply={(yes) => { tap(); table.reply(yes); }} />}
      {stage === "debt" && <Debt {...common} />}
      {stage === "bus" && <Bus {...common} leads={leads} />}
      {stage === "craftsmen" && <Inn {...common} />}
      {open === "trade" && free && <Trade key={v.turn} {...common} close={shut} refused={v.refused} />}
      {open === "invite" && free && <Invite {...common} close={shut} />}
      {open && typeof open === "object" && "of" in open && <Towns key={open.of} {...common} who={open.of} live={free && open.of === p.id} close={shut} />}
      {peek !== null && open && <Peek g={g} stop={peek} w={w} sounds={sounds} close={shut} />}

      {v.over ? <Ending g={g} w={w} again={again} home={home} /> : (
        <div className={`foot${buying || open || forced || paper ? " under" : ""}`}>
          <p className="caption" aria-hidden="true" key={last?.n}>{last ? w.line(last.k, last.p ?? {}) : ""}</p>
          <section className="acts" ref={acts} tabIndex={-1} aria-label={mine ? w.choose : w.waits(shown.name)}>
            {v.busy && g.players[v.turn].mind && !v.ask && <button type="button" className="tool hurry" onClick={() => table.hurry()}>{w.hurry}</button>}
            {stage === "roll" && <Plate big focus={!open && !held} onClick={() => { tap(); act({ do: "roll" }); }}>{w.roll}</Plate>}
            {stage === "walk" && (
              <>
                {p.tea > 0 && <Plate quiet note={`${ahead(total - 1)}. ${w.teaFor}`} onClick={() => { tap(); act({ do: "go", nudge: -1 }); }}>{w.less(total - 1)}</Plate>}
                <Plate big focus={!held} note={ahead(total)} onClick={() => { tap(); act({ do: "go", nudge: 0 }); }}>{w.walk(total)}</Plate>
                {p.tea > 0 && <Plate quiet note={`${ahead(total + 1)}. ${w.teaFor}`} onClick={() => { tap(); act({ do: "go", nudge: 1 }); }}>{w.more(total + 1)}</Plate>}
              </>
            )}
            {stage === "ferry" && (
              <>
                {HARBOURS.filter((h) => h.id !== stop.id).map((h) => <Plate key={h.id} quiet note={leads(h.id, false)} onClick={() => { tap(); act({ do: "ferry", to: h.id }); }}>{w.ferry(w.place(h.id), R.RULES.ferryFare)}</Plate>)}
                <Plate focus={!held} onClick={() => { tap(); act({ do: "decline" }); }}>{w.stay}</Plate>
              </>
            )}
            {stage === "end" && (
              <>
                {builds.map((s) => <Plate key={s.id} quiet onClick={() => { tap(); act({ do: "work", what: "build", id: s.id }); }}>{w.build(w.place(s.id), g.deeds[s.id].level + 1, R.buildCost(s, g.deeds[s.id].level + 1))}</Plate>)}
                <Plate onClick={() => { tap(); act({ do: "end" }); }}>{w.end}</Plate>
              </>
            )}
            {free && (
              <div className="affairs">
                {R.deedsOf(g, p.id).length > 0 && <button type="button" className="tool" onClick={() => { tap(); setPanel({ of: p.id }); }}>{w.mine}</button>}
                {canTrade && <button type="button" className="tool" onClick={() => { tap(); setPanel("trade"); }}>{w.trade}</button>}
                {(Object.keys(w.family) as (keyof Words["family"])[]).some((f) => R.canInvite(g, f)) && <button type="button" className="tool" onClick={() => { tap(); setPanel("invite"); }}>{w.invite}</button>}
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}

function Ending({ g, w, again, home }: { g: R.Game; w: Words; again: () => void; home: () => void }) {
  const list = [...g.players].sort((a, b) => Number(a.out) - Number(b.out) || R.worth(g, b.id) - R.worth(g, a.id));
  const first = g.players.filter((p) => g.winners.includes(p.id));
  return (
    <section className="finish" role="dialog" aria-label={first.length > 1 ? w.overTie : w.over(first[0].name)}>
      <h2>{first.length > 1 ? w.overTie : w.over(first[0].name)}</h2>
      <ol>
        {list.map((p) => {
          const all = R.worth(g, p.id);
          return <li key={p.id} className={g.winners.includes(p.id) ? "first" : ""}><Face figure={p.figure} size={40} /><span>{p.name}<small>{p.out ? w.gone : w.sum(p.cash, all - p.cash)}</small></span><b>{p.out ? "" : w.num(all)}</b></li>;
        })}
      </ol>
      <div className="pair"><Plate focus onClick={again}>{w.replay}</Plate><Plate quiet onClick={home}>{w.home}</Plate></div>
    </section>
  );
}
function Week({ g, week, day, w }: { g: R.Game; week: R.Game["calendar"]; day: number; w: Words }) {
  return (
    <ol className="week" aria-label={w.week}>
      {week.map((f, i) => (
        // After the last day there is no market.
        <li key={`${f}${i}`} className={`${i ? "" : "today"}${day + i > g.days ? " past" : ""}`} title={w.family[f]}>
          <img src={motifPicture(f)} alt={i ? w.family[f] : ""} width={30} height={30} />
          {!i && <span>{w.family[f]}<small>{w.day(day, g.days)}</small></span>}
        </li>
      ))}
    </ol>
  );
}
