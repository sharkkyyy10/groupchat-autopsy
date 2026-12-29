import { en } from "./strings/en.ts";

export type Strings = typeof en;

export const t = (): Strings => en;
