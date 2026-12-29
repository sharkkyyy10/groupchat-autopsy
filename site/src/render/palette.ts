import type { RoleId } from "../stats/roles.ts";

export const PAPER = "#F4EFE6";
export const INK = "#1E1B18";
export const PASTELS = ["#F2B8B5", "#AECBEB", "#F0E199", "#B5DCC0", "#CDBBE8", "#F5CFA0"] as const;
const [rose, sky, butter, mint, lilac, peach] = PASTELS;

export const ROLE_COLOUR: Record<RoleId, string> = {
  spark: butter,
  glue: mint,
  owl: lilac,
  archivist: sky,
  closer: rose,
  ghost: lilac,
  hype: peach,
  essayist: sky,
};

export const memberColour = (i: number): string => PASTELS[i % PASTELS.length] as string;
