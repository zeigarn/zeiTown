// Many games between computer players, and what they say about the balance: npm run sim [games]
import { FAMILY_TOWNS, HARBOURS, WEEK, stopAt } from "../src/town/board";
import { playGame } from "../src/town/selfplay";
import * as R from "../src/town/rules";

const games = Number(process.argv[2] ?? 2000);
// Try other rules without editing them: npm run sim 500 '{"startTea":1}'
Object.assign(R.RULES, JSON.parse(process.argv[3] ?? "{}"));
const pct = (n: number, of: number) => `${((100 * n) / of).toFixed(1)}%`;
const bump = (o: Record<string, [number, number]>, k: string, won: boolean) => {
  const x = (o[k] ??= [0, 0]);
  x[1] += 1;
  if (won) x[0] += 1;
};
for (const [length, players] of process.argv[4] ? [] : [["full", 2], ["full", 3], ["full", 4], ["full", 5], ["full", 6], ["full", 7], ["full", 8], ["short", 2], ["short", 4], ["short", 8]] as [R.Length, number][]) {
  const seat: number[] = Array(players).fill(0);
  const mind: Record<string, [number, number]> = {};
  const held: Record<string, [number, number]> = {};
  const use: Record<string, number> = {};
  const len: number[] = [];
  let outs = 0, ties = 0, unsold = 0, landmarks = 0, houses = 0, gap = 0, lead = 0, early = 0, money = 0, rentTop = 0;
  for (let s = 1; s <= games; s += 1) {
    let half: string | null = null;
    const { g, turns } = playGame(s, players, length, undefined, (h, m) => {
      use[m] = (use[m] ?? 0) + 1;
      if (!half && h.day > h.days / 2) half = [...R.inPlay(h)].sort((a, b) => R.worth(h, b.id) - R.worth(h, a.id))[0].id;
    });
    len.push(turns);
    outs += g.players.filter((p) => p.out).length;
    ties += Number(g.winners.length > 1);
    early += Number(R.inPlay(g).length === 1);
    const w = g.winners[0];
    seat[Number(w.slice(1)) - 1] += 1;
    lead += Number(half === w);
    money -= g.bank;
    for (const p of g.players) {
      const won = g.winners.includes(p.id);
      bump(mind, p.mind!, won);
      for (const f of WEEK) if (FAMILY_TOWNS[f].every((t) => g.deeds[t.id].owner === p.id)) bump(held, f, won);
      if (HARBOURS.filter((h) => g.deeds[h.id].owner === p.id).length >= 3) bump(held, "3+ harbours", won);
    }
    for (const [id, d] of Object.entries(g.deeds)) {
      if (!d.owner) unsold += 1;
      if (stopAt(id).kind === "town") {
        landmarks += Number(d.level === R.LANDMARK);
        houses += Math.min(d.level, 3);
        rentTop = Math.max(rentTop, R.rentOf(g, id));
      }
    }
    const ws = R.inPlay(g).map((p) => R.worth(g, p.id)).sort((a, b) => b - a);
    gap += ws.length > 1 ? ws[1] / ws[0] : 0;
  }
  len.sort((a, b) => a - b);
  console.log(`\n${length}, ${players} players, ${games} games`);
  console.log(`turns: median ${len[games >> 1]}, longest ${len[games - 1]} · players out ${(outs / games).toFixed(2)} · one left before the last day ${pct(early, games)} · ties ${ties}`);
  console.log(`leader at half-time wins ${pct(lead, games)} · second has ${((100 * gap) / games).toFixed(0)}% of first · highest rent ${rentTop} · cash per head at the end ${(money / games / players).toFixed(0)}`);
  console.log(`unsold ${(unsold / games).toFixed(1)}/25 · houses ${(houses / games).toFixed(1)} · landmarks ${(landmarks / games).toFixed(1)}`);
  console.log("wins by seat:", seat.map((n) => pct(n, games)).join(" "));
  console.log("wins by temperament:", Object.entries(mind).map(([k, [a, b]]) => `${k} ${pct(a, b)}`).join(" · "));
  console.log("whole family held, then won:", Object.entries(held).map(([k, [a, b]]) => `${k} ${pct(a, b)} of ${b}`).join(" · "));
  console.log("moves per game:", Object.entries(use).map(([k, n]) => `${k} ${(n / games).toFixed(1)}`).join(" · "));
}

console.log("\nfour equal players, one of whom goes without (25% would be even):");
for (const without of (process.argv[4]?.split(",") ?? ["nothing", "tea", "ferry", "market", "trade", "tea ferry market"])) {
  let plain = 0;
  for (let s = 1; s <= games; s += 1) plain += Number(playGame(s, 4, "full", Array(4).fill("builder"), undefined, s % 4, without).g.winners.includes(`p${(s % 4) + 1}`));
  console.log(`  ${without}: wins ${pct(plain, games)}`);
}
