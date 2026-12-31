// A game in its second week, laid out so that one round shows ferry, landmark, a big rent, a notice, a purchase, a new
// market day and the coach. The dice are laid down too (`THROWS`); everything else is the real game.
const NAMES = { en: ["Kangal", "Frog", "Bear", "Badger"], tr: ["Kangal", "Kurbağa", "Ayı", "Porsuk"] };
export const THROWS = [[3, 1], [3, 2], [1, 2], [2, 5], [6, 6], [4, 2], [2, 3], [4, 4]];
export const midgame = (lang = "en", day = 10) => {
  const who = [["kangal", null, 790, 2, 24], ["frog", "trader", 560, 0, 30], ["bear", "builder", 430, 0, 8], ["badger", "daring", 520, 0, 16]];
  const own = { goreme: [0, 3], urgup: [0, 3], uchisar: [0, 3], sinop: [0, 0], safranbolu: [1, 2], cumalikizik: [1, 2], ayvalik: [1, 0], midyat: [2, 2], mardin: [2, 2], amasra: [2, 0], kizkalesi: [2, 0], bodrum: [3, 2], kas: [3, 2], ayder: [3, 0] };
  const all = ["safranbolu", "alacati", "goreme", "ayvalik", "assos", "bodrum", "amasra", "urgup", "cumalikizik", "tasucu", "mardin", "kizkalesi", "ayder", "harran", "kas", "van", "pamukkale", "camlihemsin", "alanya", "goynuk", "midyat", "sinop", "uchisar", "selcuk", "uzungol"];
  const players = who.map(([figure, mind, cash, tea, pos], i) => ({ id: `p${i + 1}`, name: NAMES[lang][i], figure, mind, cash, tea, pos, rest: 0, out: false }));
  const order = ["neighbour-tea", "olive-harvest", "festival-stall", "short-cut", "cooperative", "backgammon", "early-market", "sea-air", "tyre", "lost-goat", "snowed-in", "tea-round", "forgot-keys", "roof-tiles", "water-pipe", "wedding", "homesick"];
  const g = {
    length: "full", players, turn: 0, stage: "roll", day, days: 28, calendar: ["white", "highland", "rock", "marble", "timber", "castle", "stone"], invited: false, dice: null, nudge: 0,
    deeds: Object.fromEntries(all.map((id) => [id, { owner: own[id] ? `p${own[id][0] + 1}` : null, level: own[id]?.[1] ?? 0, pawned: false }])),
    notices: { order, next: 0 }, notice: null, debt: null, offer: null, legs: [], log: [], winners: [], bank: -players.reduce((n, p) => n + p.cash, 0),
  };
  return JSON.stringify({ v: 1, g });
};
