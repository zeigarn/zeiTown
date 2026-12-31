import { describe, expect, it } from "vitest";
import { FAMILY_TOWNS, HARBOURS, NOTICES, STOPS, STOP_INDEX, WEEK } from "./board";
import * as R from "./rules";
import { playGame, seeded } from "./selfplay";
import type { Game } from "./rules";

const seats = (n: number) => Array.from({ length: n }, (_, i) => ({ name: ["Ada", "Bora", "Cem", "Deniz", "Ece", "Fuat", "Gül", "Hale"][i], figure: "dog" }));
const fresh = (n = 2, length: R.Length = "full") => R.newGame(seats(n), length, seeded(1));
/** Change a game by hand. Cash set here is taken from or given to the bank, so the ledger stays true. */
const arrange = (g: Game, fn: (g: Game) => void) => {
  const d = structuredClone(g);
  fn(d);
  d.bank = -d.players.reduce((n, p) => n + p.cash, 0);
  return d;
};
const own = (g: Game, who: string, ...ids: string[]) => ids.forEach((id) => (g.deeds[id].owner = who));
const at = (id: string) => STOP_INDEX.get(id)!;
const throwAndGo = (g: Game, a: number, b: number, nudge: -1 | 0 | 1 = 0) => R.go(R.roll(g, [a, b]), nudge);
const quiet = (g: Game) => arrange(g, (d) => (d.calendar = [...WEEK].reverse())); // marble has the market
const notice = (g: Game, id: string) => arrange(g, (d) => (d.notices = { order: [id, "lost-goat"], next: 0 }));

/** Everything that must be true of a game at any moment. */
function laws(g: Game): string[] {
  const broken: string[] = [];
  const no = (bad: boolean, what: string) => bad && broken.push(what);
  no(g.players.reduce((n, p) => n + p.cash, g.bank) !== 0, "the ledger is not at zero");
  for (const p of g.players) {
    no(p.cash < 0 || !Number.isInteger(p.cash), `cash of ${p.id}: ${p.cash}`);
    no(p.tea < 0 || p.tea > R.RULES.maxTea, `tea of ${p.id}`);
    no(!STOPS[p.pos], `place of ${p.id}`);
    no(p.out && p.cash !== 0, `${p.id} is out and holds cash`);
  }
  for (const s of STOPS) {
    if (s.kind !== "town" && s.kind !== "harbour") continue;
    const d = g.deeds[s.id];
    no(!!d.owner && R.playerById(g, d.owner)!.out, `${s.id} belongs to somebody out`);
    no(!d.owner && (d.level > 0 || d.pawned), `${s.id} is nobody's, yet built or pawned`);
    no(d.level > 0 && d.pawned, `${s.id} built and pawned`);
    if (d.level > 0) no(s.kind !== "town" || d.level > R.houseCap(R.familyCount(g, d.owner!, s)), `${s.id} built beyond its family`);
  }
  no(g.stage !== "over" && R.active(g).out, "the turn is with somebody out");
  no((g.stage === "debt") !== !!g.debt, "debt and stage disagree");
  no((g.stage === "over") !== g.winners.length > 0, "winners and stage disagree");
  // Today and tomorrow may have been invited; from the day after, the week keeps its order.
  no(g.calendar.length !== 7 || g.calendar.some((f, i) => i > 2 && f !== WEEK[(WEEK.indexOf(g.calendar[i - 1]) + 1) % 7]), "calendar");
  no(g.day > g.days, "played past the last day");
  return broken;
}

describe("laws that hold at every step", () => {
  it("in 250 games between computer players, 2 to 8 at the table", () => {
    for (let s = 1; s <= 250; s += 1) {
      let step = 0;
      playGame(s, 2 + (s % 7), s % 3 ? "full" : "short", undefined, (g) => {
        step += 1;
        const broken = laws(g);
        if (broken.length) throw new Error(`seed ${s}, step ${step}: ${broken.join("; ")}`);
      });
    }
  }, 120000);

  it("in 200 games of random and refused moves", () => {
    const ids = STOPS.map((s) => s.id as string);
    for (let s = 1; s <= 200; s += 1) {
      const r = seeded(s * 31);
      const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)];
      let g = R.newGame(seats(2 + (s % 7)), s % 2 ? "full" : "short", r);
      for (let k = 0; k < 4000 && g.stage !== "over"; k += 1) {
        const p = R.active(g);
        const tries: (() => Game)[] = [
          () => R.roll(g, R.throwDice(r)), () => R.go(g, pick([-1, 0, 1] as const)), () => R.buy(g), () => R.decline(g), () => R.endTurn(g),
          () => R.ferry(g, pick(ids)), () => R.bus(g, pick(ids)), () => R.payDebt(g, r() < 0.5), () => R.invite(g, pick(WEEK)),
          () => R.work(g, pick(["build", "build", "build", "sell", "pawn", "redeem"] as const), pick(ids)),
          () => R.trade(g, { from: p.id, to: pick(g.players).id, giveCash: r() < 0.5 ? Math.floor(r() * 900) : 0, takeCash: r() < 0.5 ? Math.floor(r() * 900) : 0, give: [pick(ids)], take: r() < 0.5 ? [pick(ids)] : [] }),
        ];
        const before = JSON.stringify(g);
        const next = pick(tries)();
        if (JSON.stringify(g) !== before) throw new Error(`seed ${s}: an action changed the game it was given`);
        g = next;
        const broken = laws(g);
        if (broken.length) throw new Error(`seed ${s}, step ${k}: ${broken.join("; ")}`);
      }
    }
  }, 120000);

  it("a trade between players neither makes nor loses money", () => {
    const g = arrange(fresh(), (d) => (own(d, "p1", "goreme"), own(d, "p2", "kas")));
    const t = R.trade(g, { from: "p1", to: "p2", giveCash: 120, takeCash: 0, give: ["goreme"], take: ["kas"] });
    expect(t.bank).toBe(g.bank);
    expect([t.deeds.goreme.owner, t.deeds.kas.owner]).toEqual(["p2", "p1"]);
  });
});

describe("the road", () => {
  it("has 32 stops, seven families of three, four harbours, one to a side", () => {
    expect(STOPS).toHaveLength(32);
    expect(WEEK.map((f) => FAMILY_TOWNS[f].length)).toEqual(Array(7).fill(3));
    expect(HARBOURS.map((h) => Math.floor(at(h.id) / 8))).toEqual([0, 1, 2, 3]);
    expect([0, 8, 16, 24].every((i) => STOPS[i].kind === "corner")).toBe(true);
    expect(new Set(STOPS.map((s) => s.id)).size).toBe(32);
  });
});

describe("a turn", () => {
  it("shows the dice first and walks only when told to", () => {
    const g = R.roll(fresh(), [1, 2]);
    expect([g.stage, g.players[0].pos]).toEqual(["walk", 0]);
    const h = R.go(g);
    expect([h.stage, h.players[0].pos, h.legs]).toEqual(["buy", 3, [{ by: "foot", path: [1, 2, 3] }]]);
  });
  it("lets a glass of tea bend the roll by one, and not without tea", () => {
    const g = throwAndGo(fresh(), 1, 2, 1);
    expect([g.players[0].pos, g.players[0].tea]).toEqual([4, R.RULES.startTea - 1]);
    const dry = R.roll(arrange(fresh(), (d) => (d.players[0].tea = 0)), [1, 2]);
    expect(R.go(dry, 1)).toBe(dry);
  });
  it("refuses dice that no hand can throw", () => {
    const g = fresh();
    for (const d of [[0, 1], [7, 1], [1.5, 2], [NaN, 1]] as [number, number][]) expect(R.roll(g, d)).toBe(g);
  });
  it("pays the allowance at the square, not when sailing past it", () => {
    const g = quiet(arrange(fresh(), (d) => (d.players[0].pos = 30)));
    const h = R.decline(throwAndGo(g, 2, 1)); // 33: Safranbolu, past the square
    expect(h.players[0].cash).toBe(R.RULES.startCash + R.RULES.allowance);
    const boat = arrange(fresh(), (d) => (d.players[0].pos = 25));
    const s = R.ferry(R.decline(throwAndGo(boat, 1, 2)), "ayvalik"); // Sinop, across to Ayvalık
    expect([s.players[0].pos, s.players[0].cash]).toEqual([4, R.RULES.startCash - R.RULES.ferryFare]);
  });
});

describe("rents and the market", () => {
  it("doubles a whole family without houses, and doubles everything on market day", () => {
    const g = quiet(arrange(fresh(), (d) => own(d, "p2", "goreme", "urgup")));
    expect(R.rentOf(g, "goreme")).toBe(25);
    const all = arrange(g, (d) => own(d, "p2", "uchisar"));
    expect(R.rentOf(all, "goreme")).toBe(50);
    expect(R.rentOf(arrange(all, (d) => (d.calendar[0] = "rock")), "goreme")).toBe(100);
    expect(R.rentOf(arrange(all, (d) => (d.deeds.goreme.pawned = true)), "goreme")).toBe(0);
  });
  it("moves the market once a day, when everybody has had a turn", () => {
    let g = fresh(3);
    const plan = [...g.calendar];
    for (let i = 0; i < 3; i += 1) g = R.endTurn(arrange(g, (d) => (d.stage = "end")));
    expect([g.day, g.calendar[0], g.calendar[6]]).toEqual([2, plan[1], plan[0]]);
  });
  it("takes one invitation a day, only for a family you own a town in, and keeps the week's order after it", () => {
    let g = arrange(fresh(), (d) => (own(d, "p1", "goreme"), (d.calendar = [...WEEK]), (d.players[0].tea = 2)));
    expect(R.canInvite(g, "white")).toBe(false);
    g = R.invite(g, "rock");
    expect(g.calendar).toEqual(["timber", "rock", "stone", "white", "highland", "rock", "marble"]);
    expect(R.invite(g, "rock")).toBe(g);
  });
});

describe("building", () => {
  it("needs two of a family for two houses, and all three for the landmark", () => {
    let g = arrange(fresh(), (d) => (own(d, "p1", "goreme", "urgup"), (d.stage = "end"), (d.players[0].cash = 5000)));
    g = R.work(R.work(g, "build", "goreme"), "build", "goreme");
    expect(g.deeds.goreme.level).toBe(2);
    expect(R.blocked(g, "build", "goreme")).toBe("why.needFamily");
    g = arrange(g, (d) => own(d, "p1", "uchisar"));
    g = R.work(R.work(g, "build", "goreme"), "build", "goreme");
    expect(g.deeds.goreme.level).toBe(R.LANDMARK);
    expect(R.blocked(g, "build", "goreme")).toBe("why.finished");
    expect(g.players[0].cash).toBe(5000 - 3 * 105 - 190);
  });
  it("costs half at the craftsmen's inn, once", () => {
    let g = arrange(fresh(), (d) => (own(d, "p1", "goreme", "urgup"), (d.players[0].pos = 13)));
    g = throwAndGo(g, 1, 2);
    expect(g.stage).toBe("craftsmen");
    g = R.work(g, "build", "goreme");
    expect([g.stage, g.players[0].cash]).toEqual(["end", R.RULES.startCash - 53]);
  });
});

describe("debts", () => {
  const trap = (cash: number, n = 3) =>
    quiet(arrange(fresh(n), (d) => {
      own(d, "p2", "bodrum", "alacati", "kas");
      own(d, "p1", "goreme", "urgup");
      d.deeds.bodrum.level = 4; // 600
      d.players[0].cash = cash;
      d.players[0].pos = 3;
    }));
  it("wait for the player, who chooses what to give up; nothing else can be done meanwhile", () => {
    let g = throwAndGo(trap(500), 1, 2);
    expect(g.stage).toBe("debt");
    expect(R.endTurn(g)).toBe(g);
    expect(R.payDebt(g)).toBe(g);
    expect(R.blocked(g, "build", "goreme")).toBe("why.debtFirst");
    g = R.payDebt(R.work(g, "pawn", "goreme"));
    expect([g.stage, g.players[0].cash, g.players[1].cash]).toEqual(["end", 5, R.RULES.startCash + R.RULES.laterSeat[1] + 600]);
  });
  it("too high to pay put a player out, and the creditor gets what there is, no more", () => {
    const g = throwAndGo(trap(100), 1, 2);
    expect(g.players[0]).toMatchObject({ out: true, cash: 0 });
    expect(g.players[1].cash).toBe(R.RULES.startCash + R.RULES.laterSeat[1] + 100 + 105 + 95);
    expect(g.deeds.goreme).toEqual({ owner: "p2", level: 0, pawned: true });
    expect([g.turn, g.stage]).toEqual([1, "roll"]);
  });
  it("end the game when only one is left", () => {
    const g = throwAndGo(trap(100, 2), 1, 2);
    expect([g.stage, g.winners]).toEqual(["over", ["p2"]]);
  });
  it("to several players are shared evenly, also by somebody who goes out over them", () => {
    const poor = notice(arrange(fresh(4), (d) => ((d.players[0].pos = 8), (d.players[0].cash = 50))), "wedding");
    const g = throwAndGo(poor, 1, 2); // 3 x 20, and only 50 in hand
    expect(g.players[0].out).toBe(true);
    expect(g.players.slice(1).map((p, i) => p.cash - poor.players[i + 1].cash)).toEqual([16, 16, 16]);
    expect(laws(g)).toEqual([]);
  });
  it("of several players at once: each settles on their own, and one of them may go out", () => {
    const g0 = notice(arrange(fresh(4), (d) => {
      d.players[0].pos = 8;
      d.players[1].cash = 10; // nothing to sell
      d.players[2].cash = 10;
      own(d, "p3", "ayder");
    }), "backgammon");
    const g = throwAndGo(g0, 1, 2);
    expect(g.players.map((p) => p.out)).toEqual([false, true, false, false]);
    expect(g.deeds.ayder).toMatchObject({ owner: "p3", pawned: true });
    expect(g.players[0].cash - g0.players[0].cash).toBe(10 + 25 + 25);
    expect(laws(g)).toEqual([]);
  });
});

describe("trades", () => {
  const g = arrange(fresh(3), (d) => (own(d, "p1", "goreme", "urgup"), own(d, "p2", "kas", "sinop"), (d.deeds.goreme.level = 1)));
  const t = (x: Partial<R.Trade>): R.Trade => ({ from: "p1", to: "p2", giveCash: 0, takeCash: 0, give: [], take: [], ...x });
  it.each([
    ["nothing at all", {}, "trade.empty"],
    ["money both ways", { giveCash: 5, takeCash: 5 }, "trade.cash"],
    ["money that is no number", { giveCash: NaN }, "trade.cash"],
    ["less than nothing", { giveCash: -50 }, "trade.cash"],
    ["more than there is", { takeCash: 99999 }, "trade.short"],
    ["one deed twice", { take: ["kas", "kas"] }, "trade.twice"],
    ["somebody else's deed", { give: ["kas"] }, "trade.built"],
    ["a town whose family has houses", { give: ["urgup"] }, "trade.built"],
    ["with oneself", { to: "p1", giveCash: 5 }, "trade.who"],
    ["for somebody whose turn it is not", { from: "p3", giveCash: 5 }, "trade.who"],
  ] as [string, Partial<R.Trade>, string][])("refuse %s", (_, x, why) => {
    expect(R.tradeProblem(g, t(x))).toBe(why);
    expect(R.trade(g, t(x))).toBe(g);
  });
  it("carry a pawned deed over as it is", () => {
    const p = arrange(g, (d) => (d.deeds.kas.pawned = true));
    expect(R.trade(p, t({ giveCash: 40, take: ["kas"] })).deeds.kas).toEqual({ owner: "p1", level: 0, pawned: true });
  });
});

describe("inviting the market", () => {
  const ready = (fn: (g: Game) => void) => arrange(quiet(fresh()), (d) => { d.calendar = [...WEEK]; d.stage = "roll"; d.players[0].tea = 2; fn(d); });
  it("costs a glass, brings the family tomorrow and pays for each town of yours that is not pawned", () => {
    const g = ready((d) => { own(d, "p1", "goreme", "urgup", "uchisar"); d.deeds.urgup.pawned = true; });
    const b = R.invite(g, "rock");
    expect(b.players[0].tea).toBe(1);
    expect(b.calendar[1]).toBe("rock");
    expect(b.players[0].cash - g.players[0].cash).toBe(2 * R.RULES.pitch);
    expect(laws(b)).toEqual([]);
  });
  it("is refused twice in a turn, without tea and for a family you have no town in", () => {
    const g = ready((d) => own(d, "p1", "goreme", "bodrum"));
    const once = R.invite(g, "rock");
    expect(R.invite(once, "white")).toBe(once);
    expect(once).not.toBe(g);
    expect(R.invite(g, "marble")).toBe(g);
    const dry = arrange(g, (d) => { d.players[0].tea = 0; });
    expect(R.invite(dry, "rock")).toBe(dry);
  });
});

describe("the calendar", () => {
  it("ends the game after the last player's turn of the last day; everybody has had the same number of turns", () => {
    let g = arrange(fresh(3), (d) => ((d.day = d.days), (d.turn = 0), (d.stage = "end"), (d.players[2].cash = 2000)));
    g = R.endTurn(g);
    g = R.endTurn(arrange(g, (d) => (d.stage = "end")));
    expect(g.stage).toBe("roll");
    g = R.endTurn(arrange(g, (d) => (d.stage = "end")));
    expect([g.stage, g.winners]).toEqual(["over", ["p3"]]);
  });
  it("names everybody who shares first place", () => {
    const g = R.endTurn(arrange(fresh(2), (d) => ((d.day = d.days), (d.turn = 1), (d.stage = "end"), d.players.forEach((p) => (p.cash = 700)))));
    expect(g.winners).toEqual(["p1", "p2"]);
  });
  it("lends the poorest a hand at the start of a week, and nobody when two are equally poor", () => {
    const eve = arrange(fresh(3), (d) => ((d.day = 7), (d.turn = 2), (d.stage = "end"), (d.players[1].cash = 100)));
    expect(R.endTurn(eve).players[1]).toMatchObject({ cash: 100 + R.RULES.imece, tea: 2 });
    expect(R.endTurn(arrange(eve, (d) => d.players.forEach((p) => (p.cash = 300)))).bank).toBe(-900);
  });
  it("skips a player who is snowed in, once", () => {
    let g = arrange(fresh(3), (d) => ((d.players[1].rest = 1), (d.stage = "end")));
    g = R.endTurn(g);
    expect([g.turn, g.players[1].rest]).toEqual([2, 0]);
  });
});

it("every notice can be drawn at every board without breaking a law", () => {
  for (const n of NOTICES)
    for (const pos of [8, 16, 24])
      for (const cash of [0, 45, 2000]) {
        const g = notice(arrange(fresh(3), (d) => {
          own(d, "p1", "goreme", "urgup", "uchisar");
          d.deeds.goreme.level = 4;
          d.deeds.urgup.level = 2;
          Object.assign(d.players[0], { pos, cash });
        }), n.id);
        expect({ notice: n.id, pos, cash, broken: laws(throwAndGo(g, 1, 2)) }).toEqual({ notice: n.id, pos, cash, broken: [] });
      }
});

it("refuses one player and nine", () => {
  expect(() => R.newGame(seats(1))).toThrow(RangeError);
  expect(() => R.newGame([...seats(8), seats(1)[0]])).toThrow(RangeError);
});
