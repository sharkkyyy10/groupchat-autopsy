import { en } from "./strings/en.ts";

export type Strings = typeof en;
export type Lang = "en" | "fr";

export const t = (): Strings => en;
export const lang = (): Lang => "en";
