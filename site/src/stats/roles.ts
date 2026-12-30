import type { MemberReport, Report } from "./report.ts";

export const ROLES = ["spark", "glue", "owl", "archivist", "closer", "ghost", "hype", "essayist"] as const;
export type RoleId = (typeof ROLES)[number];

export interface Role {
  role: RoleId;
  who: number;
  value: number;
  /** Share of the other eligible members with a lower value, 0 to 1. */
  percentile: number;
}

const METRIC: Record<Exclude<RoleId, "ghost">, (m: MemberReport, i: number, r: Report) => number> = {
  spark: (m) => m.starts / Math.max(1, m.messages),
  glue: (_, i, r) => r.graph.centrality[i] as number,
  owl: (m) => m.owl,
  archivist: (m) => m.mediaShare,
  closer: (m) => m.closes,
  hype: (m) => m.hype,
  essayist: (m) => m.wordsPerMessage,
};

/**
 * Ratios of a handful of messages are noise, so a role needs at least 10 messages and 1% of the chat. Shielded members
 * never get one.
 */
export const eligible = (m: MemberReport): boolean => !m.shielded && m.messages >= 10 && m.share >= 0.01;

/**
 * Gives each role to the member with the highest percentile. Ties go to the first name in order, a role nobody shows
 * any sign of stays empty, and one member can hold several.
 */
export function assignRoles(report: Report): Role[] {
  const roles: Role[] = [];
  for (const role of ROLES) {
    if (role === "ghost") {
      const quiet = report.members.flatMap((m, who) =>
        m.quiet && !m.shielded ? [{ who, value: m.messages }] : [],
      );
      const ghost = quiet.sort((a, b) => a.value - b.value || a.who - b.who)[0];
      if (ghost) roles.push({ role, ...ghost, percentile: 1 });
      continue;
    }
    const rows = report.members.flatMap((m, who) =>
      eligible(m) ? [{ who, value: METRIC[role](m, who, report) }] : [],
    );
    const best = rows.reduce((a, b) => (b.value > a.value ? b : a), { who: -1, value: 0 });
    if (best.who < 0 || rows.length < 2) continue;
    const below = rows.filter((r) => r.value < best.value).length;
    if (below > 0) roles.push({ role, ...best, percentile: below / (rows.length - 1) });
  }
  return roles;
}
