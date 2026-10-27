import { describe, expect, it } from "vitest";

import { CARDS, CITY_HALL, START, TILES, TILE_INDEX } from "./board";
import {
  CITY_HALL_FEE,
  START_CASH,
  act,
  blocked,
  buy,
  endTurn,
  finish,
  netWorth,
  newGame,
  pass,
  payToLeave,
  rentFor,
  roll,
  trade,
  tradeProblem,
  usePermit,
  type Game,
} from "./rules";

// A seeded generator, so shuffles and luck checks repeat.
const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const setup = (n = 2) =>
  Array.from({ length: n }, (_, i) => ({ name: ["Ada", "Bora", "Cem", "Deniz"][i], color: "#000", token: "dog" }));

const at = (id: string) => TILE_INDEX[id];

/** Put players on tiles and hand out deeds directly. */
function arrange(g: Game, fn: (g: Game) => void): Game {
  const d = structuredClone(g);
  fn(d);
  return d;
}
const own = (g: Game, playerId: string, ...ids: string[]) => ids.forEach((id) => (g.deeds[id].owner = playerId));

describe("board", () => {
  it("has 40 tiles with the corners in place", () => {
    expect(TILES).toHaveLength(40);
    expect([TILES[0].type, TILES[10].type, TILES[20].type, TILES[30].type]).toEqual(["start", "jail", "parking", "gotojail"]);
  });
});

describe("a new game", () => {
  it("gives every player the starting cash at the City Gate", () => {
    const g = newGame(setup(3), seeded(1));
    expect(g.players.map((p) => [p.cash, p.pos])).toEqual([
      [START_CASH, START],
      [START_CASH, START],
      [START_CASH, START],
    ]);
    expect(g.stage).toBe("roll");
  });

  it("shuffles both decks and keeps every card", () => {
    const a = newGame(setup(), seeded(1));
    const b = newGame(setup(), seeded(2));
    expect([...a.decks.chance.order].sort()).toEqual(CARDS.chance.map((c) => c.id).sort());
    expect([...a.decks.chest.order].sort()).toEqual(CARDS.chest.map((c) => c.id).sort());
    expect(a.decks.chance.order).not.toEqual(b.decks.chance.order);
  });
});

describe("moving", () => {
  it("moves by the dice and waits for the end of the turn", () => {
    let g = newGame(setup(), seeded(1));
    g = roll(g, [2, 3]);
    expect(g.players[0].pos).toBe(5);
    expect(g.path).toEqual([1, 2, 3, 4, 5]);
    expect(g.stage).toBe("buy"); // a railway
    g = pass(g);
    expect(g.stage).toBe("end");
    g = endTurn(g);
    expect(g.turn).toBe(1);
    expect(g.stage).toBe("roll");
  });

  it("pays the bonus for passing the City Gate", () => {
    let g = arrange(newGame(setup(), seeded(1)), (d) => {
      d.players[0].pos = at("avanos");
      d.decks.chest = { order: ["coop-dividend"], next: 0 };
    });
    g = roll(g, [1, 2]); // 39 -> 2 (a chest)
    expect(g.players[0].pos).toBe(2);
    expect(g.log.some((e) => e.k === "passStart")).toBe(true);
  });

  it("lets doubles roll again, and sends the third double to City Hall", () => {
    let g = arrange(newGame(setup(), seeded(1)), (d) => (d.decks.chest = { order: ["coop-dividend"], next: 0 }));
    g = roll(g, [1, 1]); // community chest at 2
    if (g.stage === "buy") g = pass(g);
    expect(g.stage).toBe("roll");
    expect(g.turn).toBe(0);
    g = arrange(g, (d) => (d.players[0].pos = at("free-parking")));
    g = roll(g, [2, 2]); // 24
    if (g.stage === "buy") g = pass(g);
    expect(g.stage).toBe("roll");
    g = roll(g, [3, 3]);
    expect(g.players[0].pos).toBe(CITY_HALL);
    expect(g.players[0].jailed).toBe(true);
    expect(g.stage).toBe("end");
  });

  it("ends the turn at City Hall even after doubles", () => {
    let g = arrange(newGame(setup(), seeded(1)), (d) => (d.players[0].pos = at("ayvalik"))); // 26
    g = roll(g, [2, 2]); // 30: go to City Hall
    expect(g.players[0].jailed).toBe(true);
    expect(g.players[0].pos).toBe(CITY_HALL);
    expect(g.stage).toBe("end");
  });
});

describe("City Hall", () => {
  const jailed = () =>
    arrange(newGame(setup(), seeded(1)), (d) => Object.assign(d.players[0], { pos: CITY_HALL, jailed: true }));

  it("keeps a player for two failed rolls, then charges the fee and moves them", () => {
    const again = (g: Game) => arrange(g, (d) => Object.assign(d, { turn: 0, stage: "roll" }));
    let g = roll(jailed(), [1, 2]);
    expect(g.players[0]).toMatchObject({ jailed: true, jailTries: 1, pos: CITY_HALL });
    expect(g.stage).toBe("end");
    g = roll(again(g), [1, 2]);
    expect(g.players[0].jailTries).toBe(2);
    g = roll(again(g), [1, 2]);
    expect(g.players[0].jailed).toBe(false);
    expect(g.players[0].pos).toBe(CITY_HALL + 3);
    expect(g.players[0].cash).toBe(START_CASH - CITY_HALL_FEE);
  });

  it("lets doubles out without another roll", () => {
    let g = roll(jailed(), [3, 3]);
    if (g.stage === "buy") g = pass(g);
    expect(g.players[0].jailed).toBe(false);
    expect(g.players[0].pos).toBe(CITY_HALL + 6);
    expect(g.stage).toBe("end");
  });

  it("can be left by paying or with a permit before rolling", () => {
    expect(payToLeave(jailed()).players[0]).toMatchObject({ jailed: false, cash: START_CASH - CITY_HALL_FEE });
    const withPermit = arrange(jailed(), (d) => (d.players[0].permits = 1));
    expect(usePermit(withPermit).players[0]).toMatchObject({ jailed: false, permits: 0 });
    const noPermit = jailed();
    expect(usePermit(noPermit)).toBe(noPermit);
  });
});

describe("deeds and rent", () => {
  it("buys the deed it lands on", () => {
    let g = roll(newGame(setup(), seeded(1)), [3, 6]); // bodrum
    expect(g.stage).toBe("buy");
    g = buy(g);
    expect(g.deeds.bodrum.owner).toBe("p1");
    expect(g.players[0].cash).toBe(START_CASH - 120);
  });

  it("charges base rent, double rent for a full set and building rent", () => {
    const g = arrange(newGame(setup(), seeded(1)), (d) => own(d, "p2", "sogancilar", "alacati"));
    expect(rentFor(g, "bodrum", 7)).toBe(0);
    expect(rentFor(g, "alacati", 7)).toBe(6);
    const full = arrange(g, (d) => own(d, "p2", "bodrum"));
    expect(rentFor(full, "alacati", 7)).toBe(12);
    const built = arrange(full, (d) => (d.deeds.bodrum.level = 2));
    expect(rentFor(built, "bodrum", 7)).toBe(90);
    const mortgaged = arrange(full, (d) => (d.deeds.alacati.mortgaged = true));
    expect(rentFor(mortgaged, "alacati", 7)).toBe(0);
  });

  it("scales railway and utility rent with how many the owner has", () => {
    const g = arrange(newGame(setup(), seeded(1)), (d) => own(d, "p2", "heritage-rail", "forest-rail", "hydro-mill"));
    expect(rentFor(g, "heritage-rail", 7)).toBe(50);
    expect(rentFor(g, "hydro-mill", 7)).toBe(28);
    expect(rentFor(arrange(g, (d) => own(d, "p2", "solar-fields")), "hydro-mill", 7)).toBe(70);
  });

  it("pays rent to the owner on landing", () => {
    let g = arrange(newGame(setup(), seeded(1)), (d) => own(d, "p2", "bodrum"));
    g = roll(g, [4, 5]);
    expect(g.players[0].cash).toBe(START_CASH - 8);
    expect(g.players[1].cash).toBe(START_CASH + 8);
  });
});

describe("cards", () => {
  it("resolves the tile a card moves the player to", () => {
    let g = arrange(newGame(setup(), seeded(1)), (d) => {
      d.decks.chance = { order: ["rail-contract"], next: 0 };
      own(d, "p2", "heritage-rail", "forest-rail");
    });
    g = roll(g, [3, 4]); // chance at 7 -> forest rail at 15, owned by Bora
    expect(g.players[0].pos).toBe(at("forest-rail"));
    expect(g.players[1].cash).toBe(START_CASH + 50);
    expect(g.card).toEqual({ deck: "chance", id: "rail-contract" });
  });

  it("offers the deed a card moves the player to", () => {
    let g = arrange(newGame(setup(), seeded(1)), (d) => (d.decks.chance = { order: ["new-tram"], next: 0 }));
    g = roll(g, [3, 4]); // 7 + 4 = 11, Gölcük
    expect(g.players[0].pos).toBe(at("golcuk"));
    expect(g.stage).toBe("buy");
  });

  it("sends the player to City Hall and ends a doubles streak", () => {
    let g = arrange(newGame(setup(), seeded(1)), (d) => {
      d.decks.chest = { order: ["inspection-notice"], next: 0 };
    });
    g = roll(g, [1, 1]); // chest at 2
    expect(g.players[0].jailed).toBe(true);
    expect(g.stage).toBe("end");
  });
});

describe("debt and bankruptcy", () => {
  it("mortgages deeds to pay a debt before going bankrupt", () => {
    let g = arrange(newGame(setup(), seeded(1)), (d) => {
      own(d, "p1", "kalkan", "datca");
      own(d, "p2", "avanos", "goreme");
      d.deeds.avanos.level = 5;
      d.players[0].cash = 1800; // short of the 2000 rent until both deeds (110 each) are mortgaged
      d.players[0].pos = at("civic-tax") - 1; // 37 Göreme, roll 2 -> 39 Avanos
    });
    g = roll(g, [1, 1]);
    expect(g.players[0].out).toBe(false);
    expect(g.deeds.kalkan.mortgaged).toBe(true);
    expect(g.players[1].cash).toBe(START_CASH + 2000);
    expect(g.players[0].cash).toBe(20);
  });

  it("hands everything to the creditor and declares the last player the winner", () => {
    let g = arrange(newGame(setup(), seeded(1)), (d) => {
      own(d, "p1", "alabayir");
      own(d, "p2", "avanos", "goreme");
      d.deeds.avanos.level = 5;
      d.players[0].cash = 100;
      d.players[0].pos = at("goreme");
    });
    g = roll(g, [1, 1]);
    expect(g.players[0].out).toBe(true);
    expect(g.deeds.alabayir.owner).toBe("p2");
    expect(g.deeds.alabayir.mortgaged).toBe(true);
    expect(g.winner).toBe("p2");
    expect(g.stage).toBe("over");
  });

  it("passes the turn when the active player goes bankrupt with others left", () => {
    let g = arrange(newGame(setup(3), seeded(1)), (d) => {
      d.players[0].cash = 50;
      d.players[0].pos = at("village-tax") - 4;
    });
    g = roll(g, [1, 3]); // village tax 200
    expect(g.players[0].out).toBe(true);
    expect(g.turn).toBe(1);
    expect(g.stage).toBe("roll");
  });
});

describe("building, mortgages and redemption", () => {
  const full = () =>
    arrange(newGame(setup(), seeded(1)), (d) => own(d, "p1", "golcuk", "fethiye", "marmaris"));

  it("needs the whole group and builds evenly", () => {
    const partial = arrange(newGame(setup(), seeded(1)), (d) => own(d, "p1", "golcuk", "fethiye"));
    expect(blocked(partial, "build", "golcuk")).toBe("why.needGroup");
    let g = act(full(), "build", "golcuk");
    expect(g.deeds.golcuk.level).toBe(1);
    expect(g.players[0].cash).toBe(START_CASH - 100);
    expect(blocked(g, "build", "golcuk")).toBe("why.buildEvenly");
    g = act(act(g, "build", "fethiye"), "build", "marmaris");
    expect(blocked(g, "build", "golcuk")).toBeNull();
  });

  it("charges two houses for the landmark and refunds half on sale", () => {
    let g = arrange(full(), (d) => ["golcuk", "fethiye", "marmaris"].forEach((id) => (d.deeds[id].level = 4)));
    const cash = g.players[0].cash;
    g = act(g, "build", "golcuk");
    expect(g.deeds.golcuk.level).toBe(5);
    expect(g.players[0].cash).toBe(cash - 200);
    expect(blocked(g, "build", "golcuk")).toBe("why.maxLevel");
    g = act(g, "sell", "golcuk");
    expect(g.players[0].cash).toBe(cash - 100);
  });

  it("does not mortgage a deed whose group has buildings, and redeems at 110 %", () => {
    const g = arrange(full(), (d) => (d.deeds.marmaris.level = 1));
    expect(blocked(g, "mortgage", "golcuk")).toBe("why.sellFirst");
    let m = act(full(), "mortgage", "golcuk");
    expect(m.players[0].cash).toBe(START_CASH + 70);
    expect(blocked(m, "build", "fethiye")).toBe("why.groupMortgaged");
    m = act(m, "redeem", "golcuk");
    expect(m.players[0].cash).toBe(START_CASH + 70 - 77);
    expect(m.deeds.golcuk.mortgaged).toBe(false);
  });

  it("only acts on the active player's deeds", () => {
    const g = arrange(newGame(setup(), seeded(1)), (d) => own(d, "p2", "bodrum"));
    expect(blocked(g, "mortgage", "bodrum")).toBe("why.notYours");
    expect(act(g, "mortgage", "bodrum")).toBe(g);
  });
});

describe("trades", () => {
  const base = () =>
    arrange(newGame(setup(), seeded(1)), (d) => {
      own(d, "p1", "bodrum");
      own(d, "p2", "kas");
    });

  it("swaps cash and deeds both ways", () => {
    const g = trade(base(), { from: "p1", to: "p2", giveCash: 50, takeCash: 0, give: ["bodrum"], take: ["kas"] });
    expect(g.deeds.bodrum.owner).toBe("p2");
    expect(g.deeds.kas.owner).toBe("p1");
    expect(g.players[0].cash).toBe(START_CASH - 50);
    expect(g.players[1].cash).toBe(START_CASH + 50);
  });

  it("refuses empty offers, missing cash, foreign deeds and deeds with buildings", () => {
    const g = base();
    expect(tradeProblem(g, { from: "p1", to: "p2", giveCash: 0, takeCash: 0, give: [], take: [] })).toBe("trade.empty");
    expect(tradeProblem(g, { from: "p1", to: "p2", giveCash: 5000, takeCash: 0, give: [], take: [] })).toBe("trade.fromShort");
    expect(tradeProblem(g, { from: "p1", to: "p2", giveCash: 0, takeCash: 0, give: ["kas"], take: [] })).toBe("trade.buildings");
    const built = arrange(g, (d) => {
      own(d, "p1", "sogancilar", "alacati");
      d.deeds.alacati.level = 1;
    });
    expect(tradeProblem(built, { from: "p1", to: "p2", giveCash: 0, takeCash: 0, give: ["bodrum"], take: [] })).toBe("trade.buildings");
    expect(tradeProblem(g, { from: "p2", to: "p1", giveCash: 10, takeCash: 0, give: [], take: [] })).toBe("why.notNow");
  });
});

describe("finishing early", () => {
  it("names the richest player by net worth", () => {
    const g = arrange(newGame(setup(), seeded(1)), (d) => {
      own(d, "p2", "avanos");
      d.deeds.avanos.level = 1;
    });
    expect(netWorth(g, "p2")).toBe(START_CASH + 400 + 200);
    const f = finish(g);
    expect(f.winner).toBe("p2");
    expect(f.stage).toBe("over");
  });
});

describe("a long random game", () => {
  it("keeps money and ownership consistent for 2000 turns", () => {
    const rng = seeded(7);
    let g = newGame(setup(4), rng);
    for (let i = 0; i < 2000 && g.stage !== "over"; i += 1) {
      if (g.stage === "roll") g = roll(g, [1 + Math.floor(rng() * 6), 1 + Math.floor(rng() * 6)], rng);
      else if (g.stage === "buy") g = rng() < 0.7 ? buy(g) : pass(g);
      else if (g.stage === "end") {
        const p = g.players[g.turn];
        for (const id of Object.keys(g.deeds)) if (g.deeds[id].owner === p.id) g = act(g, "build", id);
        g = endTurn(g);
      }
      // a buy the player cannot afford stays open: pass it
      if (g.stage === "buy" && g.players[g.turn].cash < (TILES[g.players[g.turn].pos].price ?? 0)) g = pass(g);
      for (const p of g.players) expect(p.cash).toBeGreaterThanOrEqual(0);
      for (const d of Object.values(g.deeds)) {
        if (d.owner) expect(g.players.find((p) => p.id === d.owner)?.out).toBe(false);
        expect(d.level).toBeGreaterThanOrEqual(0);
        expect(d.level).toBeLessThanOrEqual(5);
      }
      if (g.stage !== "over") expect(g.players[g.turn].out).toBe(false);
    }
    expect(g.log.length).toBeGreaterThan(0);
  });
});

