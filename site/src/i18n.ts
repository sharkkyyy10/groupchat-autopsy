import { en } from "./strings/en.ts";
import { fr } from "./strings/fr.ts";

export type Strings = typeof en;
export type Lang = "en" | "fr";

const KEY = "groupchat-autopsy:lang";
let current: Lang | null = null;

function detect(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "en" || saved === "fr") return saved;
  } catch {
    // Storage is blocked; fall back to the browser's language.
  }
  return navigator.language.toLowerCase().startsWith("fr") ? "fr" : "en";
}

export function lang(): Lang {
  current ??= detect();
  return current;
}

export const t = (): Strings => (lang() === "fr" ? fr : en);

export function setLang(next: Lang): void {
  current = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // The choice then lasts until the page is reloaded.
  }
}
