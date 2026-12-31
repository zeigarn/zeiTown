import type { Family } from "../town/board";

const names: Record<string, string> = {
  square: "Meydan", safranbolu: "Safranbolu", alacati: "Alaçatı", goreme: "Göreme", ayvalik: "Ayvalık", assos: "Assos", bodrum: "Bodrum", amasra: "Amasra", teagarden: "Çay bahçesi", urgup: "Ürgüp", cumalikizik: "Cumalıkızık", tasucu: "Taşucu", mardin: "Mardin", kizkalesi: "Kızkalesi", ayder: "Ayder", craftsmen: "Ustalar Hanı", harran: "Harran", kas: "Kaş", van: "Van", pamukkale: "Pamukkale", camlihemsin: "Çamlıhemşin", alanya: "Alanya", busstation: "Otogar", goynuk: "Göynük", midyat: "Midyat", sinop: "Sinop", uchisar: "Uçhisar", selcuk: "Selçuk", uzungol: "Uzungöl", "board-1": "İlan Tahtası", "board-2": "İlan Tahtası", "board-3": "İlan Tahtası",
};
type P = Record<string, string | number>;
const n = (x: string | number, lang: string) => Number(x).toLocaleString(lang);

export interface Words {
  lang: "en" | "tr";
  title: string;
  description: string;
  intro: string;
  begin: string;
  loading: string;
  failed: string;
  other: string;
  otherName: string;
  sound: string;
  mute: string;
  unmute: string;
  place: (id: string) => string;
  figures: Record<string, string>;
  family: Record<Family, string>;
  money: (n: number) => string;
  rent: (n: number) => string;
  roll: string;
  walk: (n: number) => string;
  less: (n: number) => string;
  more: (n: number) => string;
  teaFor: string;
  sale: (n: number) => string;
  pay: (n: number) => string;
  tea: (n: number) => string;
  end: string;
  choose: string;
  build: (stop: string, level: number, cost: number) => string;
  stay: string;
  ferry: (stop: string, fare: number) => string;
  waits: (name: string) => string;
  deed: { of: string; harbour: string; price: string; rent: string; bare: string; houses: string[]; landmark: string; harbours: string[]; market: string; family: string; free: string; yours: string; buy: (n: string) => string; hold: string; again: string; leave: string; short: string; sold: string; completes: string };
  week: string;
  today: string;
  over: string;
  overText: string;
  replay: string;
  line: (k: string, p: P) => string;
}
const en: Words = {
  lang: "en",
  title: "ZeiTown",
  description: "A board game of Turkish towns.",
  intro: "Twenty-one Turkish towns in raw clay, waiting for somebody to light the lamps.",
  begin: "Sit down",
  loading: "Setting the table",
  failed: "This browser cannot draw the table. It needs WebGL 2.",
  other: "tr",
  otherName: "Türkçe",
  sound: "Volume",
  mute: "Sound off",
  unmute: "Sound on",
  place: (id) => ({ square: "The Square", teagarden: "Tea Garden", craftsmen: "Craftsmen’s Inn", busstation: "Bus Station" })[id] ?? (id.startsWith("board") ? "Notice Board" : names[id]),
  figures: { kangal: "Kangal", frog: "Frog" },
  family: { timber: "timber towns", white: "white towns", rock: "rock towns", stone: "stone towns", marble: "marble towns", castle: "castle towns", highland: "highland towns" },
  money: (x) => `${n(x, "en")} akçe`,
  rent: (x) => `Visitors pay ${n(x, "en")}`,
  roll: "Throw the dice",
  walk: (x) => `Walk ${x}`,
  less: (x) => `Only ${x}`,
  more: (x) => `Go ${x}`,
  teaFor: "Costs a glass of tea",
  sale: (x) => `for sale at ${n(x, "en")}`,
  pay: (x) => `you pay ${n(x, "en")}`,
  tea: (x) => (x === 1 ? "1 glass of tea" : `${x} glasses of tea`),
  end: "Pass the dice",
  choose: "What you can do now",
  build: (s, l, c) => (l === 4 ? `Landmark for ${s}, ${n(c, "en")}` : `House in ${s}, ${n(c, "en")}`),
  stay: "Stay ashore",
  ferry: (s, f) => `Ferry to ${s}, ${f}`,
  waits: (x) => `${x} is playing`,
  deed: { of: "Deed", harbour: "Harbour", price: "Price", rent: "A visitor pays", bare: "Town alone", houses: ["1 house", "2 houses", "3 houses"], landmark: "Landmark", harbours: ["1 harbour", "2 harbours", "3 harbours", "4 harbours"], market: "Twice as much on market day.", family: "The family", free: "free", yours: "yours", buy: (x) => `Buy for ${x}`, hold: "Hold to stamp", again: "Press once more to buy", leave: "Leave it", short: "Not enough in your purse", sold: "SOLD", completes: "With this one all three are yours, and you may build." },
  week: "The market’s week",
  today: "today",
  over: "This side of the table is finished.",
  overText: "The other three sides are still raw clay. Play these two rounds again?",
  replay: "Play again",
  line: (k, p) => {
    const m = (x: string | number) => `${n(x, "en")} akçe`;
    const at = p.stop ? en.place(String(p.stop)) : "";
    switch (k) {
      case "turn": return `${p.name} to throw.`;
      case "rolled": return `${p.name} throws ${p.a} and ${p.b}.`;
      case "arrived": return `${p.name} arrives at ${at}.`;
      case "paid": return `${p.name} pays ${p.other} ${m(p.amount)}.`;
      case "bought": return `${p.name} buys ${at}.`;
      case "built": return p.level === 1 ? `The first house stands in ${at}.` : `House number ${p.level} stands in ${at}.`;
      case "landmark": return `${at} has its landmark.`;
      case "sold": return p.count === 1 ? `${p.name} has to sell a house.` : `${p.name} has to sell ${p.count} houses.`;
      case "tea": return `A glass of tea for ${p.name}.`;
      case "invited": return `${p.name} invites tomorrow’s market to the ${en.family[p.family as Family]}.`;
      case "market": return `A new day. The market is in the ${en.family[p.family as Family]}.`;
      case "sliceOver": return en.over;
      default: return "";
    }
  },
};
// "-e/-a, -de/-da" follow the sound of the name, so sentences are built so that no name takes an ending.
const tr: Words = {
  lang: "tr",
  title: "ZeiTown",
  description: "Türkiye’nin kasabalarıyla bir masa oyunu.",
  intro: "Yirmi bir kasaba, henüz çiğ kil. Işıklarını yakacak birini bekliyorlar.",
  begin: "Masaya otur",
  loading: "Masa kuruluyor",
  failed: "Bu tarayıcı masayı çizemiyor. WebGL 2 gerekiyor.",
  other: "en",
  otherName: "English",
  sound: "Ses düzeyi",
  mute: "Sesi kapat",
  unmute: "Sesi aç",
  place: (id) => names[id],
  figures: { kangal: "Kangal", frog: "Kurbağa" },
  family: { timber: "ahşap kasabalar", white: "beyaz kasabalar", rock: "kaya kasabaları", stone: "taş kasabalar", marble: "mermer kasabalar", castle: "kale kasabaları", highland: "yayla kasabaları" },
  money: (x) => `${n(x, "tr")} akçe`,
  rent: (x) => `Uğrayan öder: ${n(x, "tr")}`,
  roll: "Zar at",
  walk: (x) => `${x} adım yürü`,
  less: (x) => `${x} adım`,
  more: (x) => `${x} adım`,
  teaFor: "Bir bardak çay karşılığı",
  sale: (x) => `satılık, ${n(x, "tr")}`,
  pay: (x) => `${n(x, "tr")} ödersin`,
  tea: (x) => `${x} bardak çay`,
  end: "Zarları ver",
  choose: "Şimdi yapabileceklerin",
  build: (s, l, c) => (l === 4 ? `${s}: simge yapı, ${n(c, "tr")}` : `${s}: ${l}. ev, ${n(c, "tr")}`),
  stay: "Karada kal",
  ferry: (s, f) => `Vapur: ${s}, ${f}`,
  waits: (x) => `Sıra: ${x}`,
  deed: { of: "Tapu", harbour: "Liman", price: "Fiyatı", rent: "Uğrayan öder", bare: "Boş kasaba", houses: ["1 ev", "2 ev", "3 ev"], landmark: "Simge yapı", harbours: ["1 liman", "2 liman", "3 liman", "4 liman"], market: "Pazar gününde iki katı.", family: "Ailesi", free: "sahipsiz", yours: "senin", buy: (x) => `Satın al: ${x}`, hold: "Mühür için basılı tut", again: "Almak için bir daha bas", leave: "Kalsın", short: "Kesende yeterli akçe yok", sold: "SATILDI", completes: "Bununla üçü de senin olur, artık ev kurabilirsin." },
  week: "Pazarın haftası",
  today: "bugün",
  over: "Masanın bu kenarı tamam.",
  overText: "Öteki üç kenar hâlâ çiğ kil. Bu iki turu yeniden oynamak ister misin?",
  replay: "Yeniden oyna",
  line: (k, p) => {
    const m = (x: string | number) => `${n(x, "tr")} akçe`;
    const at = p.stop ? tr.place(String(p.stop)) : "";
    switch (k) {
      case "turn": return `Zar sırası: ${p.name}.`;
      case "rolled": return `${p.name} attı: ${p.a} ve ${p.b}.`;
      case "arrived": return `${p.name} vardı: ${at}.`;
      case "paid": return `${p.name} ${m(p.amount)} ödedi. Alan: ${p.other}.`;
      case "bought": return `${at} satıldı. Yeni sahibi: ${p.name}.`;
      case "built": return `${at}: ${p.level}. ev yerine oturdu.`;
      case "landmark": return `${at} simge yapısına kavuştu.`;
      case "sold": return `${p.name} borcu için ${p.count} ev sattı.`;
      case "tea": return `${p.name} bir bardak çay kazandı.`;
      case "invited": return `${p.name} yarınki pazarı davet etti: ${tr.family[p.family as Family]}.`;
      case "market": return `Yeni gün. Pazar yeri: ${tr.family[p.family as Family]}.`;
      case "sliceOver": return tr.over;
      default: return "";
    }
  },
};
export const WORDS = { en, tr };
