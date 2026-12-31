import type { Family } from "../town/board";
import type { FigureId } from "./figures";

const names: Record<string, string> = {
  square: "Meydan", safranbolu: "Safranbolu", alacati: "Alaçatı", goreme: "Göreme", ayvalik: "Ayvalık", assos: "Assos", bodrum: "Bodrum", amasra: "Amasra", teagarden: "Çay bahçesi", urgup: "Ürgüp", cumalikizik: "Cumalıkızık", tasucu: "Taşucu", mardin: "Mardin", kizkalesi: "Kızkalesi", ayder: "Ayder", craftsmen: "Ustalar Hanı", harran: "Harran", kas: "Kaş", van: "Van", pamukkale: "Pamukkale", camlihemsin: "Çamlıhemşin", alanya: "Alanya", busstation: "Otogar", goynuk: "Göynük", midyat: "Midyat", sinop: "Sinop", uchisar: "Uçhisar", selcuk: "Selçuk", uzungol: "Uzungöl", "board-1": "İlan Tahtası", "board-2": "İlan Tahtası", "board-3": "İlan Tahtası",
};
type P = Record<string, string | number>;
const n = (x: string | number, lang: string) => Number(x).toLocaleString(lang);

const en = {
  lang: "en" as "en" | "tr",
  title: "ZeiTown",
  intro: "Twenty-one Turkish towns in raw clay, waiting for somebody to light the lamps.",
  loading: "Setting the table",
  failed: "This browser cannot draw the table. It needs WebGL 2.",
  other: "tr",
  otherName: "Türkçe",
  place: (id: string): string => ({ square: "The Square", teagarden: "Tea Garden", craftsmen: "Craftsmen’s Inn", busstation: "Bus Station" })[id] ?? (id.startsWith("board") ? "Notice Board" : names[id]),
  figures: { kangal: "Kangal", frog: "Frog", bear: "Bear", badger: "Badger", orca: "Orca", pig: "Pig", coil: "Coil", tractor: "Tractor" } as Record<FigureId, string>,
  family: { timber: "timber towns", white: "white towns", rock: "rock towns", stone: "stone towns", marble: "marble towns", castle: "castle towns", highland: "highland towns" } as Record<Family, string>,
  harbours: "harbours",
  num: (x: number) => n(x, "en"),
  money: (x: number) => `${n(x, "en")} akçe`,
  rent: (x: number) => `Visitors pay ${n(x, "en")}`,
  pawned: "Pawned",

  begin: "New game",
  resume: "Carry on",
  kept: (day: number, days: number, who: string) => `Day ${day} of ${days}. ${who}`,
  how: "How to play",
  close: "Close",
  back: "Back",

  seats: "Who is playing?",
  seat: (i: number) => `Seat ${i}`,
  nameOf: (i: number) => `Name of player ${i}`,
  figureOf: (x: string) => `Figure: ${x}. Choose another`,
  person: "Person",
  computer: "Computer",
  add: "Add a player",
  remove: (x: string) => `Remove ${x}`,
  length: "How long?",
  short: "Short",
  full: "Full",
  shortText: (weeks: number) => `${weeks} weeks. Everybody starts with two towns.`,
  fullText: (weeks: number) => `${weeks} weeks. Every town is still for sale.`,
  start: "Sit down",
  oneDevice: "All of you play on this one screen.",

  roll: "Throw the dice",
  walk: (x: number) => `Walk ${x}`,
  less: (x: number) => `Only ${x}`,
  more: (x: number) => `Go ${x}`,
  teaFor: "Costs a glass of tea",
  sale: (x: number) => `for sale at ${n(x, "en")}`,
  pay: (x: number) => `you pay ${n(x, "en")}`,
  free: "nothing to pay",
  tea: (x: number) => (x === 1 ? "1 glass of tea" : `${x} glasses of tea`),
  end: "Pass the dice",
  choose: "What you can do now",
  build: (s: string, l: number, c: number) => (l === 4 ? `Landmark for ${s}, ${n(c, "en")}` : `House in ${s}, ${n(c, "en")}`),
  stay: "Stay ashore",
  ferry: (s: string, f: number) => `Ferry to ${s}, ${f}`,
  ferryTitle: "The ferry is in",
  ferryText: (f: number) => `${f} akçe to any other harbour. Landing there costs nothing more.`,
  busTitle: "Where to?",
  busText: (f: number) => `A ticket costs ${f} akçe. The coach follows the road, past the square too.`,
  noBus: "Stay here",
  innTitle: "The craftsmen work for half",
  innText: "One building, today only.",
  noInn: "Not today",
  waits: (x: string) => `${x} is playing`,
  hurry: "Hurry",

  mine: "Your towns",
  towns: (x: string) => `Towns of ${x}`,
  none: "No towns yet.",
  worth: (x: number) => `Worth ${n(x, "en")} akçe in all`,
  trade: "Trade",
  invite: "Invite the market",
  houses: (l: number) => ["no houses", "1 house", "2 houses", "3 houses", "landmark"][l],
  doBuild: (l: number, c: number) => `${l === 4 ? "Landmark" : "House"}, ${n(c, "en")}`,
  doSell: (c: number) => `Sell a house, +${n(c, "en")}`,
  doPawn: (c: number) => `Pawn, +${n(c, "en")}`,
  doRedeem: (c: number) => `Redeem, ${n(c, "en")}`,

  debtTitle: (x: number) => `You owe ${n(x, "en")} akçe`,
  debtText: (x: number) => `${n(x, "en")} are missing. Sell houses or pawn towns.`,
  debtPay: (x: number) => `Pay ${n(x, "en")}`,
  debtHelp: "Choose for me",

  inviteTitle: "Tomorrow’s market",
  inviteText: (x: number) => `One glass of tea brings it to a family of yours. Its rents double for the day, and the stallholders pay you ${x} for each of your towns there.`,
  inviteFor: (x: number) => `you get ${n(x, "en")}`,

  tradeTitle: "Trade",
  tradeWith: "With",
  give: "You give",
  take: "You get",
  cash: "Money",
  lessCash: "Less money",
  moreCash: "More money",
  youPay: (x: number) => `You pay ${n(x, "en")}`,
  youGet: (x: number) => `You get ${n(x, "en")}`,
  noCash: "No money",
  nothing: "nothing to trade",
  offer: "Make the offer",
  offerTo: (x: string) => `Ask ${x}`,
  refused: (x: string) => `${x} wants more for it.`,
  asks: (x: string) => `${x} has an offer`,
  asksFor: (x: string) => `For ${x}`,
  gives: (x: string) => `${x} gives`,
  wants: (x: string) => `${x} wants`,
  accept: "Agreed",
  refuse: "No, thank you",
  deal: (x: string) => `${x}, do you agree?`,

  notice: "Notice",
  read: "All right",
  notices: {
    "olive-harvest": "The olive harvest was good. Your share is 120 akçe.",
    cooperative: "The cooperative divides its profit. You get 80 akçe.",
    "lost-goat": "You found the lost goat. Its owner thanks you with 50 akçe.",
    "festival-stall": "Your stall at the village festival sold out. 100 akçe for you.",
    "water-pipe": "A water pipe has burst. The plumber takes 60 akçe.",
    tyre: "A flat tyre on the mountain road. 40 akçe.",
    wedding: "A wedding in the family. You give every other player 20 akçe.",
    backgammon: "You won at backgammon all evening. Every other player pays you 25 akçe.",
    "tea-round": "The tea house has a new samovar. Two glasses for you.",
    "neighbour-tea": "The neighbour calls you over. A glass of tea.",
    "short-cut": "A shepherd shows you a short cut. Three stops ahead.",
    "forgot-keys": "You forgot your keys. Two stops back.",
    homesick: "You miss the square. Go there at once.",
    "sea-air": "The doctor orders sea air. On to the next harbour.",
    "snowed-in": "Snowed in at the pass. You miss your next turn.",
    "roof-tiles": "The storm took the roof tiles. 20 akçe for each house, 60 for each landmark.",
    "early-market": "The stallholders are early this week. The market moves on today.",
  } as Record<string, string>,

  deed: { of: "Deed", harbour: "Harbour", rent: "A visitor pays", bare: "Town alone", houses: ["1 house", "2 houses", "3 houses"], landmark: "Landmark", harbours: ["1 harbour", "2 harbours", "3 harbours", "4 harbours"], market: "Twice as much on market day.", family: "The family", free: "free", yours: "yours", mine: "This one is yours.", buy: (x: string) => `Buy for ${x}`, hold: "Hold to stamp", again: "Press once more to buy", leave: "Leave it", short: "Not enough in your purse", sold: "SOLD", completes: "With this one all three are yours, and you may build a landmark.", second: "Your second of this family. You may build.", owner: (x: string) => `Belongs to ${x}.`, sale: (x: string) => `For sale at ${x}` },
  corner: { square: "Whoever passes or lands here gets 150 akçe.", teagarden: "A glass of tea for whoever lands here.", craftsmen: "Whoever lands here may build one house or landmark for half.", busstation: "From here the coach goes to any town, for 80 akçe.", board: "Somebody has pinned a notice here. You find out when you land." } as Record<string, string>,

  week: "The market’s week",
  today: "today",
  day: (d: number, all: number) => `Day ${d} of ${all}`,
  menu: "Menu",
  sound: "Sound",
  music: "Music",
  volume: "Volume",
  motion: "Less motion",
  pace: "Pace",
  paces: { calm: "calm", brisk: "brisk", quick: "quick" },
  language: "Language",
  leave: "Leave the table",
  leaveText: "The game is kept. You can carry on later.",

  over: (x: string) => `${x} has won`,
  overTie: "A shared first place",
  place1: (i: number) => `${i}.`,
  sum: (cash: number, land: number) => `${n(cash, "en")} in the purse, ${n(land, "en")} in towns`,
  gone: "left the table",
  replay: "Another game",
  home: "To the title",

  why: {
    "why.notNow": "Not now", "why.notYours": "Not yours", "why.debtFirst": "Pay your debt first", "why.harbour": "Harbours have no houses", "why.pawned": "It is pawned", "why.finished": "All built", "why.needPair": "Needs two towns of the family", "why.needFamily": "Needs all three towns of the family", "why.noCash": "Not enough money", "why.nothingToSell": "No houses to sell", "why.sellFirst": "Sell its houses first", "why.notPawned": "It is not pawned",
    "trade.who": "Choose somebody to trade with", "trade.cash": "Money goes one way only", "trade.empty": "Choose something first", "trade.twice": "The same town twice", "trade.short": "There is not enough money for that", "trade.built": "Sell the houses of that family first",
  } as Record<string, string>,

  help: [
    ["The aim", "When the last day is over, whoever is worth most wins: money, towns and houses together."],
    ["Your turn", "Throw two dice and walk. A town without an owner is for sale. In somebody else’s town you pay."],
    ["Tea", "A glass of tea makes your way one step longer or shorter. You hold three at most. The tea garden has more."],
    ["The market", "Each day one family of towns has the market, and its rents double. The strip above shows the whole week. For a glass of tea you may invite tomorrow’s market to a family of yours, and the stallholders pay you 100 for each of your towns there."],
    ["Building", "With two towns of a family you may build two houses in each. With all three you may build three, and then the landmark."],
    ["Harbours", "From a harbour the ferry takes you to any other for 30 akçe. The more harbours you own, the more each earns."],
    ["Money trouble", "You may sell houses and pawn towns for half their price. A pawned town earns nothing. Whoever cannot pay is out."],
    ["Every seventh day", "The village lends a hand: whoever is worth least gets 150 akçe and a glass of tea."],
  ] as [string, string][],
  keys: "Keys: Tab moves on, Enter chooses, Escape closes. With the arrow keys you turn the board.",

  line: (k: string, p: P): string => {
    const m = (x: string | number) => `${n(x, "en")} akçe`;
    const at = p.stop ? en.place(String(p.stop)).replace(/^The /, "").replace(/^(Square|Tea|Craft|Bus|Notice)/, "the $1") : "";
    const f = p.family ? en.family[p.family as Family] : "";
    switch (k) {
      case "start": return `${p.name} begins.`;
      case "again": return `The table is as you left it. ${p.name} is next.`;
      case "turn": return `${p.name} to throw.`;
      case "rolled": return `${p.name} throws ${p.a} and ${p.b}.`;
      case "stepMore": return `${p.name} drinks a tea and goes one step further.`;
      case "stepLess": return `${p.name} drinks a tea and stops one step sooner.`;
      case "doubleTea": return `A double. A glass of tea for ${p.name}.`;
      case "arrived": return `${p.name} arrives at ${at}.`;
      case "allowance": return `${p.name} passes the square and gets ${m(p.amount)}.`;
      case "teagarden": return `A glass of tea for ${p.name}.`;
      case "notice": return `${p.name} reads the notice board.`;
      case "paid": return `${p.name} pays ${m(p.amount)}.`;
      case "paidTo": return `${p.name} pays ${p.other} ${m(p.amount)}.`;
      case "treated": return `${p.name} gives away ${m(p.amount)}.`;
      case "rent": return `${p.name} pays ${p.other} ${m(p.amount)} in ${at}.`;
      case "short": return `${p.name} owes ${m(p.amount)} and cannot pay.`;
      case "owes": return `${p.name} owes ${m(p.amount)} and has to raise it.`;
      case "raised": return `${p.name} raises ${m(p.amount)} by selling and pawning.`;
      case "settled": return `${p.name} has paid ${m(p.amount)}.`;
      case "out": return `${p.name} leaves the table. The towns are free again.`;
      case "outTo": return `${p.name} leaves the table. The towns go to ${p.other}.`;
      case "bought": return `${p.name} buys ${at}.`;
      case "passed": return `${p.name} leaves ${at} for somebody else.`;
      case "ferry": return `${p.name} takes the ferry to ${at}.`;
      case "bus": return `${p.name} takes the coach to ${at}.`;
      case "build": return `${p.name} builds in ${at}.`;
      case "landmark": return `${at} has its landmark.`;
      case "sell": return `${p.name} sells a house in ${at}.`;
      case "pawn": return `${p.name} pawns ${at}.`;
      case "redeem": return `${p.name} redeems ${at}.`;
      case "invited": return `${p.name} invites tomorrow’s market to the ${f} and gets ${m(p.amount)}.`;
      case "marketMoves": return `The market moves on to the ${f}.`;
      case "day": return `Day ${p.day}. The market is in the ${f}.`;
      case "imece": return `The village lends a hand: ${m(p.amount)} for ${p.name}.`;
      case "rests": return `${p.name} is snowed in and misses a turn.`;
      case "traded": return `${p.name} and ${p.other} have a deal.`;
      case "offers": return `${p.name} has an offer for ${p.other}.`;
      case "declined": return `${p.name} says no.`;
      case "won": return `${p.name} wins with ${m(p.amount)}.`;
      case "tie": return `${p.name} share first place with ${m(p.amount)}.`;
      case "lastOne": return `${p.name} is the last one at the table and wins.`;
      default: return "";
    }
  },
};
export type Words = typeof en;

// "-e/-a, -de/-da" follow the sound of the name, so sentences are built so that no name takes an ending.
const tr: Words = {
  lang: "tr",
  title: "ZeiTown",
  intro: "Yirmi bir kasaba, henüz çiğ kil. Işıklarını yakacak birini bekliyorlar.",
  loading: "Masa kuruluyor",
  failed: "Bu tarayıcı masayı çizemiyor. WebGL 2 gerekiyor.",
  other: "en",
  otherName: "English",
  place: (id) => names[id],
  figures: { kangal: "Kangal", frog: "Kurbağa", bear: "Ayı", badger: "Porsuk", orca: "Orka", pig: "Domuz", coil: "Bobin", tractor: "Traktör" },
  family: { timber: "ahşap kasabalar", white: "beyaz kasabalar", rock: "kaya kasabaları", stone: "taş kasabalar", marble: "mermer kasabalar", castle: "kale kasabaları", highland: "yayla kasabaları" },
  harbours: "limanlar",
  num: (x) => n(x, "tr"),
  money: (x) => `${n(x, "tr")} akçe`,
  rent: (x) => `Uğrayan öder: ${n(x, "tr")}`,
  pawned: "Rehinde",

  begin: "Yeni oyun",
  resume: "Devam et",
  kept: (day, days, who) => `Gün ${day} / ${days}. ${who}`,
  how: "Nasıl oynanır",
  close: "Kapat",
  back: "Geri",

  seats: "Kimler oynuyor?",
  seat: (i) => `${i}. yer`,
  nameOf: (i) => `${i}. oyuncunun adı`,
  figureOf: (x) => `Taş: ${x}. Başkasını seç`,
  person: "Kişi",
  computer: "Bilgisayar",
  add: "Oyuncu ekle",
  remove: (x) => `Çıkar: ${x}`,
  length: "Ne kadar sürsün?",
  short: "Kısa",
  full: "Uzun",
  shortText: (w) => `${w} hafta. Herkes iki kasabayla başlar.`,
  fullText: (w) => `${w} hafta. Bütün kasabalar satılık.`,
  start: "Masaya otur",
  oneDevice: "Hepiniz bu ekranda oynarsınız.",

  roll: "Zar at",
  walk: (x) => `${x} adım yürü`,
  less: (x) => `${x} adım`,
  more: (x) => `${x} adım`,
  teaFor: "Bir bardak çay karşılığı",
  sale: (x) => `satılık, ${n(x, "tr")}`,
  pay: (x) => `${n(x, "tr")} ödersin`,
  free: "ödeme yok",
  tea: (x) => `${x} bardak çay`,
  end: "Zarları ver",
  choose: "Şimdi yapabileceklerin",
  build: (s, l, c) => (l === 4 ? `${s}: simge yapı, ${n(c, "tr")}` : `${s}: ${l}. ev, ${n(c, "tr")}`),
  stay: "Karada kal",
  ferry: (s, f) => `Vapur: ${s}, ${f}`,
  ferryTitle: "Vapur yanaştı",
  ferryText: (f) => `Öteki limanlardan birine ${f} akçe. İndiğin yerde ayrıca ödemezsin.`,
  busTitle: "Nereye?",
  busText: (f) => `Bilet ${f} akçe. Otobüs yolu izler, meydandan da geçer.`,
  noBus: "Burada kal",
  innTitle: "Ustalar yarı fiyata çalışıyor",
  innText: "Tek bir yapı, yalnız bugün.",
  noInn: "Bugün değil",
  waits: (x) => `Sıra: ${x}`,
  hurry: "Hızlandır",

  mine: "Kasabaların",
  towns: (x) => `Kasabalar: ${x}`,
  none: "Henüz kasaba yok.",
  worth: (x) => `Toplam değer: ${n(x, "tr")} akçe`,
  trade: "Takas",
  invite: "Pazarı davet et",
  houses: (l) => ["ev yok", "1 ev", "2 ev", "3 ev", "simge yapı"][l],
  doBuild: (l, c) => `${l === 4 ? "Simge yapı" : "Ev kur"}, ${n(c, "tr")}`,
  doSell: (c) => `Ev sat, +${n(c, "tr")}`,
  doPawn: (c) => `Rehin ver, +${n(c, "tr")}`,
  doRedeem: (c) => `Rehinden al, ${n(c, "tr")}`,

  debtTitle: (x) => `Borcun ${n(x, "tr")} akçe`,
  debtText: (x) => `${n(x, "tr")} akçe eksik. Ev sat ya da kasaba rehin ver.`,
  debtPay: (x) => `Öde: ${n(x, "tr")}`,
  debtHelp: "Benim yerime seç",

  inviteTitle: "Yarının pazarı",
  inviteText: (x) => `Bir bardak çay, pazarı ailelerinden birine getirir. O gün kiralar iki katına çıkar. Pazarcılar da oradaki her kasaban için sana ${x} akçe verir.`,
  inviteFor: (x) => `${n(x, "tr")} alırsın`,

  tradeTitle: "Takas",
  tradeWith: "Kiminle",
  give: "Verdiğin",
  take: "Aldığın",
  cash: "Para",
  lessCash: "Parayı azalt",
  moreCash: "Parayı artır",
  youPay: (x) => `${n(x, "tr")} verirsin`,
  youGet: (x) => `${n(x, "tr")} alırsın`,
  noCash: "Para yok",
  nothing: "takaslık bir şey yok",
  offer: "Teklif et",
  offerTo: (x) => `Sor: ${x}`,
  refused: (x) => `${x} daha fazlasını istiyor.`,
  asks: (x) => `${x} bir teklif getirdi`,
  asksFor: (x) => `Karar veren: ${x}`,
  gives: (x) => `${x} verir`,
  wants: (x) => `${x} ister`,
  accept: "Anlaştık",
  refuse: "Yok, sağ ol",
  deal: (x) => `${x}, kabul mü?`,

  notice: "İlan",
  read: "Tamam",
  notices: {
    "olive-harvest": "Zeytin hasadı bereketli geçti. Payına 120 akçe düştü.",
    cooperative: "Kooperatif kârını paylaştı. Sana 80 akçe.",
    "lost-goat": "Kayıp keçiyi buldun. Sahibi 50 akçeyle teşekkür etti.",
    "festival-stall": "Köy şenliğindeki tezgâhında ne varsa satıldı. 100 akçe senin.",
    "water-pipe": "Su borusu patladı. Tesisatçı 60 akçe aldı.",
    tyre: "Dağ yolunda lastik patladı. 40 akçe.",
    wedding: "Ailede düğün var. Öteki oyuncuların her birine 20 akçe verirsin.",
    backgammon: "Tavlada bütün akşam sen kazandın. Öteki oyuncuların her biri 25 akçe öder.",
    "tea-round": "Çayevine yeni semaver geldi. İki bardak senin.",
    "neighbour-tea": "Komşu seni çağırdı. Bir bardak çay.",
    "short-cut": "Bir çoban kestirme yolu gösterdi. Üç adım ileri.",
    "forgot-keys": "Anahtarı unuttun. İki adım geri.",
    homesick: "Meydanı özledin. Hemen oraya git.",
    "sea-air": "Doktor deniz havası yazdı. Sıradaki limana git.",
    "snowed-in": "Geçitte kar bastırdı. Bir sonraki sıran geçer.",
    "roof-tiles": "Fırtına kiremitleri uçurdu. Her ev için 20, her simge yapı için 60 akçe.",
    "early-market": "Pazarcılar bu hafta erkenci. Pazar bugün yer değiştiriyor.",
  },

  deed: { of: "Tapu", harbour: "Liman", rent: "Uğrayan öder", bare: "Boş kasaba", houses: ["1 ev", "2 ev", "3 ev"], landmark: "Simge yapı", harbours: ["1 liman", "2 liman", "3 liman", "4 liman"], market: "Pazar gününde iki katı.", family: "Ailesi", free: "sahipsiz", yours: "senin", mine: "Burası senin.", buy: (x) => `Satın al: ${x}`, hold: "Mühür için basılı tut", again: "Almak için bir daha bas", leave: "Kalsın", short: "Kesende yeterli akçe yok", sold: "SATILDI", completes: "Bununla üçü de senin olur, simge yapıyı kurabilirsin.", second: "Bu aileden ikinci kasaban. Artık ev kurabilirsin.", owner: (x) => `Sahibi: ${x}.`, sale: (x) => `Satılık: ${x}` },
  corner: { square: "Buradan geçen ya da burada duran 150 akçe alır.", teagarden: "Burada durana bir bardak çay.", craftsmen: "Burada duran, bir evi ya da simge yapıyı yarı fiyata kurar.", busstation: "Buradan her kasabaya otobüs kalkar, bileti 80 akçe.", board: "Birisi buraya bir ilan asmış. Ne yazdığını durunca öğrenirsin." },

  week: "Pazarın haftası",
  today: "bugün",
  day: (d, all) => `Gün ${d} / ${all}`,
  menu: "Menü",
  sound: "Ses",
  music: "Müzik",
  volume: "Ses düzeyi",
  motion: "Daha az hareket",
  pace: "Tempo",
  paces: { calm: "sakin", brisk: "canlı", quick: "hızlı" },
  language: "Dil",
  leave: "Masadan kalk",
  leaveText: "Oyun saklanır. Sonra kaldığın yerden sürdürürsün.",

  over: (x) => `Kazanan: ${x}`,
  overTie: "Birincilik paylaşıldı",
  place1: (i) => `${i}.`,
  sum: (cash, land) => `Kesede ${n(cash, "tr")}, kasabalarda ${n(land, "tr")}`,
  gone: "masadan kalktı",
  replay: "Bir oyun daha",
  home: "Başa dön",

  why: {
    "why.notNow": "Şimdi olmaz", "why.notYours": "Senin değil", "why.debtFirst": "Önce borcunu öde", "why.harbour": "Limana ev kurulmaz", "why.pawned": "Rehinde", "why.finished": "Hepsi kuruldu", "why.needPair": "Bu aileden iki kasaba gerekir", "why.needFamily": "Ailenin üç kasabası da gerekir", "why.noCash": "Paran yetmiyor", "why.nothingToSell": "Satılacak ev yok", "why.sellFirst": "Önce evlerini sat", "why.notPawned": "Rehinde değil",
    "trade.who": "Takas için birini seç", "trade.cash": "Para tek yöne gider", "trade.empty": "Önce bir şey seç", "trade.twice": "Aynı kasaba iki kez", "trade.short": "Bunun için para yetmiyor", "trade.built": "Önce o ailedeki evleri sat",
  },

  help: [
    ["Amaç", "Son gün bitince en değerli olan kazanır: para, kasaba ve evler birlikte sayılır."],
    ["Sıran gelince", "İki zar at ve yürü. Sahipsiz kasaba satılıktır. Başkasının kasabasında ödersin."],
    ["Çay", "Bir bardak çay yolunu bir adım uzatır ya da kısaltır. En çok üç bardağın olur. Çay bahçesinde yenisi vardır."],
    ["Pazar", "Pazar her gün başka bir kasaba ailesine kurulur, o gün kiralar iki katıdır. Yukarıdaki şerit bütün haftayı gösterir. Bir bardak çayla yarının pazarını kendi ailelerinden birine davet edebilirsin. Pazarcılar oradaki her kasaban için sana 100 akçe verir."],
    ["Ev kurmak", "Bir aileden iki kasaban varsa her birine iki ev kurabilirsin. Üçü de seninse üç ev, ardından simge yapı."],
    ["Limanlar", "Vapur seni limandan limana 30 akçeye götürür. Ne kadar çok limanın olursa her biri o kadar kazandırır."],
    ["Para yetmezse", "Evleri yarı fiyatına satabilir, kasabaları yarı fiyatına rehin verebilirsin. Rehindeki kasaba kazandırmaz. Ödeyemeyen oyundan çıkar."],
    ["Her yedinci gün", "Köy imeceye gelir: en az varlığı olan 150 akçe ve bir bardak çay alır."],
  ],
  keys: "Tuşlar: Tab ilerler, Enter seçer, Escape kapatır. Ok tuşlarıyla masayı çevirirsin.",

  line: (k, p) => {
    const m = (x: string | number) => `${n(x, "tr")} akçe`;
    const at = p.stop ? tr.place(String(p.stop)) : "";
    const f = p.family ? tr.family[p.family as Family] : "";
    switch (k) {
      case "start": return `İlk oynayan: ${p.name}.`;
      case "again": return `Masa bıraktığın gibi. Sıra: ${p.name}.`;
      case "turn": return `Zar sırası: ${p.name}.`;
      case "rolled": return `${p.name} attı: ${p.a} ve ${p.b}.`;
      case "stepMore": return `${p.name} bir çay içti, bir adım daha gidiyor.`;
      case "stepLess": return `${p.name} bir çay içti, bir adım önce duruyor.`;
      case "doubleTea": return `Çift attı. ${p.name} bir bardak çay kazandı.`;
      case "arrived": return `${p.name} vardı: ${at}.`;
      case "allowance": return `${p.name} meydandan geçti, ${m(p.amount)} aldı.`;
      case "teagarden": return `${p.name} bir bardak çay kazandı.`;
      case "notice": return `${p.name} ilan tahtasını okuyor.`;
      case "paid": return `${p.name} ${m(p.amount)} ödedi.`;
      case "paidTo": return `${p.name} ${m(p.amount)} ödedi. Alan: ${p.other}.`;
      case "treated": return `${p.name} toplam ${m(p.amount)} dağıttı.`;
      case "rent": return `${at}: ${p.name} ${m(p.amount)} ödedi. Alan: ${p.other}.`;
      case "short": return `${p.name} ${m(p.amount)} borcunu ödeyemiyor.`;
      case "owes": return `${p.name} ${m(p.amount)} borcu için para bulmalı.`;
      case "raised": return `${p.name} satıp rehin vererek ${m(p.amount)} buldu.`;
      case "settled": return `${p.name} ${m(p.amount)} borcunu ödedi.`;
      case "out": return `${p.name} masadan kalktı. Kasabaları yeniden sahipsiz.`;
      case "outTo": return `${p.name} masadan kalktı. Kasabaların yeni sahibi: ${p.other}.`;
      case "bought": return `${at} satıldı. Yeni sahibi: ${p.name}.`;
      case "passed": return `${p.name} almadı: ${at}.`;
      case "ferry": return `${p.name} vapura bindi. Yönü: ${at}.`;
      case "bus": return `${p.name} otobüse bindi. Yönü: ${at}.`;
      case "build": return `${at}: ${p.name} bir ev kurdu.`;
      case "landmark": return `${at} simge yapısına kavuştu.`;
      case "sell": return `${at}: ${p.name} bir ev sattı.`;
      case "pawn": return `${at} rehinde. Veren: ${p.name}.`;
      case "redeem": return `${at} rehinden çıktı. Sahibi: ${p.name}.`;
      case "invited": return `${p.name} yarınki pazarı davet etti: ${f}. Kazancı ${m(p.amount)}.`;
      case "marketMoves": return `Pazar yer değiştirdi: ${f}.`;
      case "day": return `${p.day}. gün. Pazar yeri: ${f}.`;
      case "imece": return `İmece: ${p.name} ${m(p.amount)} aldı.`;
      case "rests": return `${p.name} karda kaldı, sırası geçti.`;
      case "traded": return `${p.name} ve ${p.other} anlaştı.`;
      case "offers": return `${p.name} teklif getirdi. Karar veren: ${p.other}.`;
      case "declined": return `${p.name} kabul etmedi.`;
      case "won": return `${p.name} kazandı. Değeri: ${m(p.amount)}.`;
      case "tie": return `Birinciliği paylaşanlar: ${p.name}. Değerleri: ${m(p.amount)}.`;
      case "lastOne": return `Masada tek kalan ${p.name} kazandı.`;
      default: return "";
    }
  },
};
export const WORDS = { en, tr };
