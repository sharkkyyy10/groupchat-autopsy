import type { Report } from "../stats/report.ts";

/** What the solar system shows at one moment: the whole chat, or a single quarter. */
export interface Scene {
  /** Null for the whole chat. */
  label: string | null;
  bodies: { share: number; orbit: number }[];
  /** Weights relative to the strongest link of the scene. */
  links: { a: number; b: number; pull: number }[];
}

/**
 * Orbit from 0 (closest) to 1 (furthest), proportional to 1 / centrality. Members outside the reply graph, for example
 * before they joined, sit on the outermost orbit. So does anyone beyond twice the median distance: one very quiet member
 * would otherwise squeeze everybody else into the centre.
 */
export function orbits(centrality: number[], active: boolean[]): number[] {
  const inverse = centrality.map((c) => 1 / Math.max(c, 1e-9));
  const known = inverse.filter((_, i) => active[i]).sort((a, b) => a - b);
  const min = known[0] ?? 0;
  const middle = known[known.length >> 1] ?? 0;
  const max = Math.min(known[known.length - 1] ?? 0, 2 * middle);
  return inverse.map((v, i) => (!active[i] ? 1 : max > min ? Math.min(1, (v - min) / (max - min)) : 0.5));
}

function scene(label: string | null, messages: number[], graph: Report["graph"]): Scene {
  const total = Math.max(
    1,
    messages.reduce((a, b) => a + b, 0),
  );
  const orbit = orbits(
    graph.centrality,
    messages.map((n) => n > 0),
  );
  const strongest = Math.max(1, ...graph.edges.map((e) => e.weight));
  return {
    label,
    bodies: messages.map((n, i) => ({ share: n / total, orbit: orbit[i] as number })),
    links: graph.edges.map(({ a, b, weight }) => ({ a, b, pull: weight / strongest })),
  };
}

/** One scene per quarter, then the whole chat. */
export const scenes = (report: Report): Scene[] => [
  ...report.quarters.map((q) => scene(q.label, q.messages, q.graph)),
  scene(
    null,
    report.members.map((m) => m.messages),
    report.graph,
  ),
];
