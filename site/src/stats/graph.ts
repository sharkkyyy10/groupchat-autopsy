import type { Chat, Entry } from "./chat.ts";
import { mulberry32 } from "./random.ts";
import { type Pair, replies } from "./replies.ts";

export interface Edge {
  a: number;
  b: number;
  /** Answers in either direction. */
  weight: number;
}

export interface Graph {
  edges: Edge[];
  /** Weighted PageRank on the undirected reply graph; sums to 1. */
  centrality: number[];
  /** Community number per member, counted from 0 in member order. */
  community: number[];
}

export interface Quarter {
  /** For example "2025 Q2". */
  label: string;
  messages: number[];
  graph: Graph;
}

export function toEdges(pairs: Pair[], n: number): Edge[] {
  const weights = new Map<number, number>();
  for (const { from, to, count } of pairs) {
    const key = Math.min(from, to) * n + Math.max(from, to);
    weights.set(key, (weights.get(key) ?? 0) + count);
  }
  return [...weights]
    .sort(([x], [y]) => x - y)
    .map(([key, weight]) => ({ a: Math.floor(key / n), b: key % n, weight }));
}

function neighbours(edges: Edge[], n: number): [number, number][][] {
  const list: [number, number][][] = Array.from({ length: n }, () => []);
  for (const { a, b, weight } of edges) {
    (list[a] as [number, number][]).push([b, weight]);
    (list[b] as [number, number][]).push([a, weight]);
  }
  return list;
}

export function pageRank(edges: Edge[], n: number, damping = 0.85): number[] {
  const list = neighbours(edges, n);
  const degree = list.map((links) => links.reduce((sum, [, w]) => sum + w, 0));
  let rank = new Array<number>(n).fill(1 / Math.max(1, n));
  for (let round = 0; round < 200; round++) {
    const loose = rank.reduce((sum, r, i) => (degree[i] === 0 ? sum + r : sum), 0);
    const next = list.map((links) => {
      let sum = loose / n;
      for (const [j, w] of links) sum += ((rank[j] as number) * w) / (degree[j] as number);
      return (1 - damping) / n + damping * sum;
    });
    const change = next.reduce((sum, r, i) => sum + Math.abs(r - (rank[i] as number)), 0);
    rank = next;
    if (change < 1e-12) break;
  }
  return rank;
}

/** Label propagation: everyone repeatedly joins the community they exchange most answers with, in seeded order. */
export function communities(edges: Edge[], n: number, seed = 1): number[] {
  const list = neighbours(edges, n);
  const label = Array.from({ length: n }, (_, i) => i);
  const random = mulberry32(seed);
  const order = [...label];
  for (let round = 0; round < 100; round++) {
    for (let i = n - 1; i > 0; i--) {
      const j = random() % (i + 1);
      [order[i], order[j]] = [order[j] as number, order[i] as number];
    }
    let moved = false;
    for (const i of order) {
      const votes = new Map<number, number>();
      for (const [j, w] of list[i] as [number, number][])
        votes.set(label[j] as number, (votes.get(label[j] as number) ?? 0) + w);
      if (votes.size === 0) continue;
      const best = Math.max(...votes.values());
      if (votes.get(label[i] as number) === best) continue;
      label[i] = Math.min(...[...votes].filter(([, w]) => w === best).map(([l]) => l));
      moved = true;
    }
    if (!moved) break;
  }
  const seen = new Map<number, number>();
  return label.map((l) => {
    if (!seen.has(l)) seen.set(l, seen.size);
    return seen.get(l) as number;
  });
}

export function buildGraph(pairs: Pair[], n: number): Graph {
  const edges = toEdges(pairs, n);
  return { edges, centrality: pageRank(edges, n), community: communities(edges, n) };
}

export const quarterOf = (t: number): number => {
  const d = new Date(t);
  return d.getUTCFullYear() * 4 + Math.floor(d.getUTCMonth() / 3);
};
export const quarterLabel = (q: number): string => `${Math.floor(q / 4)} Q${(q % 4) + 1}`;

/** Splits the chat into calendar quarters, including quiet ones, from the first message to the last. */
export function byQuarter(chat: Chat): { q: number; entries: Entry[] }[] {
  const slices: { q: number; entries: Entry[] }[] = [];
  let boundary = -Infinity;
  for (const entry of chat.entries) {
    if (entry.t >= boundary) {
      const q = quarterOf(entry.t);
      for (let gap = (slices[slices.length - 1]?.q ?? q - 1) + 1; gap <= q; gap++)
        slices.push({ q: gap, entries: [] });
      boundary = Date.UTC(Math.floor((q + 1) / 4), ((q + 1) % 4) * 3, 1);
    }
    (slices[slices.length - 1] as { entries: Entry[] }).entries.push(entry);
  }
  return slices;
}

export function timelapse(chat: Chat): Quarter[] {
  const n = chat.members.length;
  return byQuarter(chat).map(({ q, entries }) => {
    const messages = new Array<number>(n).fill(0);
    for (const e of entries) messages[e.who] = (messages[e.who] as number) + 1;
    return { label: quarterLabel(q), messages, graph: buildGraph(replies({ ...chat, entries }), n) };
  });
}
