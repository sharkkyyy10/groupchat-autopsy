// Times the pipeline on a synthetic export just under the 200 MB limit and writes results/speed.json.
// Timings depend on the machine, so no test compares them. Usage: npm run bench
import { writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { minhash } from "../src/consent/minhash.ts";
import { witness } from "../src/consent/witness.ts";
import { type ByteStream, parseStream } from "../src/parse/detect.ts";
import type { Message } from "../src/parse/types.ts";
import { analyze } from "../src/stats/report.ts";
import { exportAs, randomChat } from "../test/helpers.ts";

const LIMIT = 195 * 1024 * 1024;
const encoder = new TextEncoder();

/** Many random chats of the same people in a row, written one block at a time. */
function largeChat(): { stream: ByteStream; bytes: number } {
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let bytes = 0;
  let clock = Date.UTC(2016, 0, 1);
  for (let seed = 0; bytes < LIMIT; seed++) {
    const block = randomChat(seed, 20_000);
    const begin = (block[0] as Message).t;
    // Squeeze gaps so years of chatter fit in a plausible decade.
    let last = begin;
    for (const m of block) {
      const gap = Math.min(m.t - last, 5 * 3_600_000);
      last = m.t;
      clock += gap / 40;
      m.t = clock;
    }
    const chunk = encoder.encode(`${exportAs("ios", block)}\n`) as Uint8Array<ArrayBuffer>;
    bytes += chunk.byteLength;
    chunks.push(chunk);
  }
  const stream: ByteStream = new ReadableStream({
    pull(controller) {
      const chunk = chunks.shift();
      if (chunk) controller.enqueue(chunk);
      else controller.close();
    },
  });
  return { stream, bytes };
}

const seconds = async <T>(work: () => T | Promise<T>): Promise<[T, number]> => {
  const start = performance.now();
  const value = await work();
  return [value, Number(((performance.now() - start) / 1000).toFixed(1))];
};

const { stream, bytes } = largeChat();
const [parsed, read] = await seconds(() => parseStream(stream));
const [, sign] = await seconds(() => minhash(parsed.messages, "AAECAwQFBgcICQoLDA0ODw"));
const people = [...new Set(parsed.messages.map((m) => m.author))];
const [, sketch] = await seconds(() => witness(parsed.messages, "AAECAwQFBgcICQoLDA0ODw", people));
const [result, report] = await seconds(() => analyze(parsed.messages, { out: [], hidden: {} }, "Ada"));
const data = {
  what: "One run on a synthetic export just under the size limit, in Node on one core.",
  machine: `${cpus()[0]?.model.trim()}, Node ${process.versions.node}`,
  megabytes: Math.round(bytes / 1024 / 1024),
  messages: result.report.messages,
  seconds: { read, sign, sketch, report },
  peakMemoryMegabytes: Math.round(process.resourceUsage().maxRSS / 1024),
};
writeFileSync(new URL("../../results/speed.json", import.meta.url), `${JSON.stringify(data, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(data, null, 2)}\n`);
