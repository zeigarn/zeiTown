import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { motifPicture } from "../scene/paint";
import { Stage } from "../scene/stage";
import { FAMILY_TOWNS, HARBOURS, STOPS, isDeed, type Family, type Harbour, type Town } from "../town/board";
import * as R from "../town/rules";
import { COLOURS, type FigureId } from "./figures";
import { rngFrom } from "./rng";
import { THROWS, midGame } from "./setup";
import { Sounds } from "./sound";
import { Table } from "./table";
import { WORDS, type Words } from "./words";

const q = new URLSearchParams(location.search);
const film = q.has("film");
const stored = (k: string) => { try { return localStorage.getItem(`zeitown.${k}`); } catch { return null; } };
const store = (k: string, v: string) => { try { localStorage.setItem(`zeitown.${k}`, v); } catch { /* private window */ } };
const isPhone = () => innerWidth < 760 || innerHeight > innerWidth * 1.1;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

export function App() {
  const [lang, setLang] = useState<"en" | "tr">(() => (q.get("lang") ?? stored("lang") ?? (navigator.language.startsWith("tr") ? "tr" : "en")) === "tr" ? "tr" : "en");
  const w = WORDS[lang];
  const canvas = useRef<HTMLCanvasElement>(null);
  const [table, setTable] = useState<Table | null>(null);
  const [round, setRound] = useState(0);
  const [failed, setFailed] = useState(false);
  const [sounds] = useState(() => new Sounds());
  const [vol, setVol] = useState(() => Number(stored("volume") ?? 0.8));
  const [muted, setMuted] = useState(() => stored("muted") === "1");
  const words = useRef(w);
  const live = useRef<Table | null>(null);

  useEffect(() => {
    words.current = w;
    document.documentElement.lang = lang;
    document.title = w.title;
    store("lang", lang);
    live.current?.signs(w);
  }, [lang, w]);
  useEffect(() => {
    sounds.set(vol, muted);
    store("volume", String(vol));
    store("muted", muted ? "1" : "0");
  }, [sounds, vol, muted]);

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
      sounds.fetch();
      sounds.now = () => stage.time;
      await Promise.all([document.fonts.load('700 40px "Zeigarn"'), document.fonts.load('600 40px "Zeigarn Text"')]);
      await stage.build(STOPS.map((s, i) => (i <= 8 ? (s.id === "square" || s.id === "teagarden" || isDeed(s) ? s.id : "blank") : s.kind === "corner" ? "square" : "blank")));
      const rnd = q.has("free") ? Math.random : rngFrom(Number(q.get("seed") ?? 11));
      const t = new Table({ stage, sounds, game: midGame(words.current), throws: q.has("free") ? [] : THROWS.map((x) => [...x]), free: q.has("free"), calm: () => reduced.matches || q.has("calm"), rnd });
      t.signs(words.current);
      await t.build();
      if (gone) return stage.dispose();
      live.current = t;
      let dpr = Math.min(devicePixelRatio, stage.phone ? 1.6 : 1.4);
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
        let slow = 0;
        let seen = 0;
        const loop = (now: number) => {
          frame = requestAnimationFrame(loop);
          const dt = (now - last) / 1000;
          last = now;
          if (dt < 0.25) {
            seen += 1;
            slow += (dt - slow) * 0.05;
            if (seen > 45 && slow > 1 / 50 && dpr > 0.8) {
              dpr = Math.max(0.8, dpr * 0.84);
              seen = 0;
              slow = 1 / 60;
              fit();
            }
          }
          stage.frame(Math.min(dt, 0.05));
        };
        frame = requestAnimationFrame(loop);
      }
      setTable(t);
      hook.ready = true;
    })();
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      off.forEach((f) => f());
    };
  }, [round, sounds]);

  const again = () => {
    setTable(null);
    setRound((r) => r + 1);
  };
  return (
    <>
      <canvas ref={canvas} key={round} className="scene" aria-hidden="true" />
      <header className="tools">
        <button className="tool" lang={w.other} onClick={() => setLang(w.other as "en" | "tr")}>{w.otherName}</button>
        <button className="tool square" aria-label={muted ? w.unmute : w.mute} aria-pressed={muted} onClick={() => setMuted((m) => !m)}><SoundIcon off={muted} /></button>
        <input className="volume" type="range" min={0} max={1} step={0.05} value={vol} aria-label={w.sound} onChange={(e) => { setVol(Number(e.target.value)); setMuted(false); }} style={{ ["--v" as string]: muted ? 0 : vol }} />
      </header>
      {failed ? <main className="intro"><p>{w.failed}</p></main> : table ? <Play table={table} w={w} sounds={sounds} again={again} resumed={round > 0} /> : <main className="intro"><h1 className="name">ZeiTown</h1><p role="status" className="loading">{w.loading}</p></main>}
    </>
  );
}

function Play({ table, w, sounds, again, resumed }: { table: Table; w: Words; sounds: Sounds; again: () => void; resumed: boolean }) {
  const v = useSyncExternalStore(table.subscribe, table.snapshot);
  const g = v.game;
  const p = R.active(g);
  const mine = !p.mind && !v.busy && !v.over;
  const stop = STOPS[p.pos];
  const buying = g.stage === "buy" && !p.mind && isDeed(stop) && !v.over;
  const [stamped, setStamped] = useState(false);
  const label = (name: string) => w.figures[g.players.find((x) => x.name === name)?.figure ?? ""] ?? name;
  const named = (l: (typeof v.lines)[number]) => w.line(l.k, { ...l.p, ...(l.p?.name ? { name: label(String(l.p.name)) } : {}), ...(l.p?.other ? { other: label(String(l.p.other)) } : {}) });
  const tap = () => sounds.play("tap", { gain: 0.9 });
  const move = useCallback((m: Parameters<Table["move"]>[0]) => void table.move(m), [table]);
  useEffect(() => table.setCard(buying && !stamped), [table, buying, stamped]);

  // Several things to choose from: the group takes the focus, so that a stray Enter does nothing and Tab leads in.
  const acts = useRef<HTMLElement>(null);
  const choosing = mine && g.stage === "end";
  useEffect(() => { if (choosing) acts.current?.focus({ preventScroll: true }); }, [choosing]);

  if (!v.started)
    return (
      <main className="intro">
        <h1 className="name">ZeiTown</h1>
        <p>{w.intro}</p>
        <Plate big focus onClick={() => { void sounds.start().then(() => { sounds.play("wood"); sounds.play("felt", { delay: 0.05 }); }); void table.begin(); }}>{resumed ? w.replay : w.begin}</Plate>
      </main>
    );
  const last = v.lines[v.lines.length - 1];
  const total = g.dice ? g.dice[0] + g.dice[1] : 0;
  const leads = (steps: number) => {
    const s = STOPS[(p.pos + steps + STOPS.length) % STOPS.length];
    const d = isDeed(s) ? g.deeds[s.id] : null;
    return `${w.place(s.id)}${!d || !isDeed(s) ? "" : !d.owner ? `, ${w.sale(s.price)}` : d.owner === p.id ? `, ${w.deed.yours}` : `, ${w.pay(R.rentOf(g, s.id))}`}`;
  };
  const builds = mine && g.stage === "end" ? R.deedsOf(g, p.id).filter((s): s is Town => s.kind === "town" && !R.blocked(g, "build", s.id) && STOPS.indexOf(s) < 8) : [];
  return (
    <main className="play">
      <section className="purses">
        {g.players.map((x, i) => (
          <article key={x.id} className={`purse${i === g.turn && !v.over ? " on" : ""}`} style={{ ["--own" as string]: COLOURS[x.figure as FigureId] }}>
            <img src={`${import.meta.env.BASE_URL}figures/${x.figure}.webp`} alt="" width={56} height={56} />
            <div>
              <h2>{w.figures[x.figure]}</h2>
              <p className="cash">{v.cash[x.id].toLocaleString(w.lang)}<span className="unseen"> akçe</span></p>
            </div>
            <p className="glasses" role="img" aria-label={w.tea(x.tea)}>{[0, 1, 2].map((k) => <Tea key={k} full={k < x.tea} />)}</p>
          </article>
        ))}
      </section>
      <Week g={g} w={w} />
      <div className="unseen" role="log" aria-live="polite">{v.lines.map((l) => <p key={l.n}>{named(l)}</p>)}</div>
      {buying && isDeed(stop) && !v.busy && (
        <DeedCard key={stop.id} g={g} s={stop} w={w} sounds={sounds} stamped={stamped} leave={() => { sounds.play("slip"); move({ do: "decline" }); }} buy={() => { setStamped(true); void table.time.wait(0.75).then(() => { move({ do: "buy" }); setStamped(false); }); }} />
      )}
      {v.over ? (
        <section className="finish" role="dialog" aria-label={w.over}>
          <h2>{w.over}</h2>
          <p>{w.overText}</p>
          <Plate focus onClick={() => { tap(); again(); }}>{w.replay}</Plate>
        </section>
      ) : (
        <div className={`foot${buying ? " under" : ""}`}>
        <p className="caption" aria-hidden="true" key={last?.n}>{last ? named(last) : ""}</p>
        <section className="acts" ref={acts} tabIndex={-1} aria-label={mine ? w.choose : w.waits(w.figures[p.figure])}>
          {mine && g.stage === "roll" && <Plate big focus onClick={() => { tap(); move({ do: "roll" }); }}>{w.roll}</Plate>}
          {mine && g.stage === "walk" && (
            <>
              {p.tea > 0 && total > 1 && <Plate quiet note={`${leads(total - 1)}. ${w.teaFor}`} onClick={() => { tap(); move({ do: "go", nudge: -1 }); }}>{w.less(total - 1)}</Plate>}
              <Plate big focus note={leads(total)} onClick={() => { tap(); move({ do: "go", nudge: 0 }); }}>{w.walk(total)}</Plate>
              {p.tea > 0 && <Plate quiet note={`${leads(total + 1)}. ${w.teaFor}`} onClick={() => { tap(); move({ do: "go", nudge: 1 }); }}>{w.more(total + 1)}</Plate>}
            </>
          )}
          {mine && g.stage === "ferry" && (
            <>
              {HARBOURS.filter((h) => h.id !== stop.id).map((h) => <Plate key={h.id} quiet onClick={() => { tap(); move({ do: "ferry", to: h.id }); }}>{w.ferry(w.place(h.id), R.RULES.ferryFare)}</Plate>)}
              <Plate focus onClick={() => { tap(); move({ do: "decline" }); }}>{w.stay}</Plate>
            </>
          )}
          {mine && (g.stage === "bus" || g.stage === "craftsmen") && <Plate focus onClick={() => { tap(); move({ do: "decline" }); }}>{w.end}</Plate>}
          {mine && g.stage === "debt" && <Plate focus onClick={() => { tap(); move({ do: "payDebt" }); }}>{w.money(g.debt?.amount ?? 0)}</Plate>}
          {mine && g.stage === "end" && (
            <>
              {builds.map((s) => <Plate key={s.id} quiet onClick={() => { tap(); move({ do: "work", what: "build", id: s.id }); }}>{w.build(w.place(s.id), g.deeds[s.id].level + 1, R.buildCost(s, g.deeds[s.id].level + 1))}</Plate>)}
              <Plate onClick={() => { tap(); move({ do: "end" }); }}>{w.end}</Plate>
            </>
          )}
        </section>
        </div>
      )}
    </main>
  );
}

/** An enamelled plate one can press. */
function Plate({ children, onClick, big, quiet, note, focus }: { children: ReactNode; onClick: () => void; big?: boolean; quiet?: boolean; note?: string; focus?: boolean }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (focus) ref.current?.focus({ preventScroll: true }); }, [focus]);
  return <button ref={ref} className={`plate${big ? " big" : ""}${quiet ? " quiet" : ""}`} onClick={onClick}><span>{children}</span>{note && <small>{note}</small>}</button>;
}

/** Buying takes a held press: the stamp comes down when the ring has closed. Assistive tools press twice instead. */
function Hold({ onDone, label, hint, again, off }: { onDone: () => void; label: string; hint: string; again: string; off: boolean }) {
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
    <button ref={ref} className={`plate hold${on ? " on" : ""}`} disabled={off} onPointerDown={(e) => { if (e.button === 0) down(); }} onPointerUp={up} onPointerLeave={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!e.repeat) down(); } }} onKeyUp={up} onBlur={up}
      onClick={(e) => { if (e.detail === 0) { if (armed) onDone(); else setArmed(true); } }}>
      <span>{armed ? again : label}</span><small>{hint}</small>
    </button>
  );
}

function DeedCard({ g, s, w, sounds, stamped, buy, leave }: { g: R.Game; s: Town | Harbour; w: Words; sounds: Sounds; stamped: boolean; buy: () => void; leave: () => void }) {
  const p = R.active(g);
  const short = p.cash < s.price;
  useEffect(() => { sounds.play("paper"); sounds.play("slip", { delay: 0.12, gain: 0.7 }); }, [sounds]);
  // As if it were already yours.
  const own = R.copy(g);
  own.deeds[s.id].owner = p.id;
  const rent = (level: number) => R.rentOf(own, s.id, level, false).toLocaleString(w.lang);
  const kin = s.kind === "town" ? FAMILY_TOWNS[s.family] : HARBOURS;
  const all = s.kind === "town" && kin.every((k) => own.deeds[k.id].owner === p.id);
  const rows: [string, string][] = s.kind === "town" ? [[w.deed.bare, rent(0)], ...w.deed.houses.map((h, i): [string, string] => [h, rent(i + 1)]), [w.deed.landmark, rent(4)]] : R.RULES.harbourRent.map((r, i) => [w.deed.harbours[i], String(r)]);
  return (
    <section className={`deed${stamped ? " stamped" : ""}`} role="dialog" aria-label={`${w.deed.of}: ${w.place(s.id)}`}>
      <div className="paper">
        <header style={{ ["--family" as string]: s.kind === "town" ? FAMILY_COLOUR[s.family] : "#0c5a5f" }}>
          <img src={motifPicture(s.kind === "town" ? s.family : "harbour")} alt="" width={76} height={76} />
          <p>{s.kind === "town" ? w.deed.of : w.deed.harbour}</p>
          <h2>{w.place(s.id)}</h2>
        </header>
        <table>
          <caption>{w.deed.rent}</caption>
          <tbody>{rows.map(([a, b]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td></tr>)}</tbody>
        </table>
        <ul className="kin" aria-label={w.deed.family}>
          {kin.map((k) => {
            const o = R.playerById(g, g.deeds[k.id].owner);
            return <li key={k.id} className={k.id === s.id ? "this" : ""}><i style={{ background: o ? COLOURS[o.figure as FigureId] : "transparent" }} />{w.place(k.id)}<span className="unseen"> ({o ? (o === p ? w.deed.yours : w.figures[o.figure]) : w.deed.free})</span></li>;
          })}
        </ul>
        <p className="fine">{all ? w.deed.completes : s.kind === "town" ? w.deed.market : ""}</p>
        <div className="mark" aria-hidden="true"><Stamp text={w.deed.sold} /></div>
      </div>
      <div className="choice">
        <Hold off={short || stamped} label={w.deed.buy(w.money(s.price))} hint={short ? w.deed.short : w.deed.hold} again={w.deed.again} onDone={() => { sounds.play("stamp", { gain: 1.1 }); sounds.play("book", { gain: 1, rate: 0.8 }); sounds.play("block", { gain: 0.55, rate: 0.72, delay: 0.006 }); sounds.play("paper", { gain: 0.5, delay: 0.14, rate: 1.2 }); buy(); }} />
        <button className="leave" onClick={leave} disabled={stamped}>{w.deed.leave}</button>
      </div>
    </section>
  );
}
const FAMILY_COLOUR: Record<Family, string> = { timber: "#6b3f24", white: "#1f5f8f", rock: "#a85a35", stone: "#8f6420", marble: "#3f6f68", castle: "#2c5675", highland: "#40602b" };

/** Pressed by hand, so the ink is not even. */
function Stamp({ text }: { text: string }) {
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

function Week({ g, w }: { g: R.Game; w: Words }) {
  return (
    <ol className="week" aria-label={w.week}>
      {g.calendar.map((f, i) => (
        <li key={`${f}${i}`} className={i ? "" : "today"} title={w.family[f]}>
          <img src={motifPicture(f)} alt={i ? w.family[f] : ""} width={30} height={30} />
          {!i && <span>{w.family[f]}<small>{w.today}</small></span>}
        </li>
      ))}
    </ol>
  );
}
const Tea = ({ full }: { full: boolean }) => (
  <svg viewBox="0 0 16 22" width="13" height="18" aria-hidden="true"><path d="M3.2 1.5h9.6c.1 3-2.4 4.6-2.4 7.3 0 2.8 3 4 3 7.2 0 2.6-2 4-5.4 4s-5.4-1.4-5.4-4c0-3.200 3-4.400 3-7.200 0-2.700-2.500-4.300-2.400-7.300z" fill={full ? "#c04a12" : "none"} stroke="#f1e6d2" strokeWidth="1.300" /></svg>
);
const SoundIcon = ({ off }: { off: boolean }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" fill="currentColor" />{off ? <path d="M16 9.500l5 5M21 9.500l-5 5" /> : <path d="M15.500 9a4.200 4.200 0 010 6M18.200 6.500a8 8 0 010 11" />}</svg>
);
