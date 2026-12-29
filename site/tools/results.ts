// Recomputes every deterministic figure quoted in the README. `npm run results` rewrites the files in results/, and a
// test fails when a committed file no longer matches.
import { writeFileSync } from "node:fs";
import { elements, HASHES, minhash, overlap } from "../src/consent/minhash.ts";
import { parseText } from "../src/parse/detect.ts";
import type { Message } from "../src/parse/types.ts";
import { exportAs, lose, randomChat } from "../test/helpers.ts";

const round = (n: number, digits = 4) => Number(n.toFixed(digits));
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;

/** Probability that at least `k` of 128 independent slots agree when each agrees with probability `p`. */
export function atLeast(k: number, p: number): number {
  let term = (1 - p) ** HASHES;
  let below = 0;
  for (let i = 0; i < k; i++) {
    below += term;
    term *= ((HASHES - i) / (i + 1)) * (p / (1 - p));
  }
  // Sum the tail itself: 1 − below would round very small probabilities to zero.
  let tail = 0;
  for (let i = k; i <= HASHES; i++) {
    tail += term;
    term *= ((HASHES - i) / (i + 1)) * (p / (1 - p));
  }
  return tail;
}

export async function proofResults() {
  const styles = ["ios", "android", "us"] as const;
  const SALT = "AAECAwQFBgcICQoLDA0ODw";
  const read = async (style: (typeof styles)[number], messages: Message[]) =>
    (await parseText(exportAs(style, messages))).messages;
  const same: number[] = [];
  const errors: number[] = [];
  const different: number[] = [];
  const signatures: number[][] = [];
  for (let seed = 0; seed < 60; seed++) {
    const chat = randomChat(seed, 600);
    const copies = await Promise.all(
      styles.map((style, i) => read(style, lose(chat, 0.1, seed * 10 + i + 1))),
    );
    const sets = copies.map((c) => elements(c, SALT));
    const signed = copies.map((c) => minhash(c, SALT) as number[]);
    for (const [i, j] of [
      [0, 1],
      [0, 2],
      [1, 2],
    ] as const) {
      const [a, b] = [sets[i] as Set<number>, sets[j] as Set<number>];
      const shared = [...a].filter((x) => b.has(x)).length;
      const estimate = overlap(signed[i] as number[], signed[j] as number[]);
      same.push(estimate);
      errors.push(Math.abs(estimate - shared / (a.size + b.size - shared)));
    }
    signatures.push(signed[0] as number[]);
  }
  for (let i = 0; i < signatures.length; i++)
    for (let j = i + 1; j < signatures.length; j++)
      different.push(overlap(signatures[i] as number[], signatures[j] as number[]));
  return {
    what: "Overlap of 128-value signatures on synthetic chats of 600 messages. Accepted at 0.5 or more.",
    sameChat: {
      about: "The same chat as iOS, Android and US exports, each missing its own random 10% of the messages.",
      pairs: same.length,
      lowest: round(Math.min(...same)),
      mean: round(mean(same)),
      meanEstimationError: round(mean(errors)),
    },
    differentChats: { pairs: different.length, highest: round(Math.max(...different)) },
    theory: {
      about: "Exact binomial chance of being accepted, by how much of the two histories is really the same.",
      acceptedAt: Object.fromEntries(
        [0.1, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8].map((p) => [p, Number(atLeast(HASHES / 2, p).toPrecision(3))]),
      ),
    },
  };
}

export const files: Record<string, () => unknown> = { "proof.json": proofResults };

export const render = (data: unknown): string => `${JSON.stringify(data, null, 2)}\n`;

if (process.argv[1]?.endsWith("tools/results.ts"))
  for (const [name, compute] of Object.entries(files)) {
    writeFileSync(new URL(`../../results/${name}`, import.meta.url), render(await compute()));
    process.stdout.write(`wrote results/${name}\n`);
  }
