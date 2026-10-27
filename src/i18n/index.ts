import { CARDS, type Deck } from "../game/board";
import type { LogEntry } from "../game/rules";
import en, { type Dict } from "./en";
import tr from "./tr";

export const LANGUAGES = { en, tr } as const;
export type Language = keyof typeof LANGUAGES;

export const detectLanguage = (saved?: string | null): Language => {
  if (saved === "en" || saved === "tr") return saved;
  const nav = typeof navigator === "undefined" ? "en" : navigator.language.toLowerCase();
  return nav.startsWith("tr") ? "tr" : "en";
};

const fill = (s: string, p?: Record<string, string | number>) =>
  p ? s.replace(/\{(\w+)\}/g, (m, k) => (k in p ? String(p[k]) : m)) : s;

/** A translator bound to one language. */
export function translator(lang: Language) {
  const dict: Dict = LANGUAGES[lang];
  const locale = lang === "tr" ? "tr-TR" : "en-GB";

  const t = (path: string, p?: Record<string, string | number>): string => {
    let v: unknown = dict;
    for (const key of path.split(".")) v = (v as Record<string, unknown>)?.[key];
    return typeof v === "string" ? fill(v, p) : path;
  };
  const money = (n: number) => fill(dict.money, { n: n.toLocaleString(locale) });
  const tile = (id: string) => (dict.tiles as Record<string, string>)[id] ?? id;
  const token = (id: string) => (dict.tokens as Record<string, string>)[id] ?? id;

  /** Title and text of a card, with its amounts filled in. */
  const card = (deck: Deck, id: string): [string, string] => {
    const [title, text] = (dict.cards[deck] as unknown as Record<string, [string, string]>)[id] ?? [id, ""];
    const e = CARDS[deck].find((c) => c.id === id)?.effect;
    const p: Record<string, string> = {};
    if (e && "amount" in e) p.n = money(e.amount);
    if (e?.action === "repair") Object.assign(p, { house: money(e.houseCost), landmark: money(e.landmarkCost) });
    if (e?.action === "luck-check") Object.assign(p, { win: money(e.success), lose: money(e.failure) });
    return [title, fill(text, p)];
  };

  /** A log entry in this language: tiles, cards and amounts are named here, not when they happened. */
  const line = (e: LogEntry) => {
    const p: Record<string, string | number> = { ...e.p };
    if (typeof p.tile === "string") p.tile = tile(p.tile);
    if (typeof p.amount === "number") p.amount = money(p.amount);
    if (typeof p.card === "string" && typeof p.deck === "string") p.card = card(p.deck as Deck, p.card)[0];
    return t(`log.${e.k}`, p);
  };

  return { lang, dict, t, money, tile, token, card, line };
}

export type T = ReturnType<typeof translator>;
