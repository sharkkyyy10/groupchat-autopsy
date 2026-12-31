import { afterEach, describe, expect, it, vi } from "vitest";
import { newSalt } from "../src/consent/hash.ts";
import { minhash } from "../src/consent/minhash.ts";
import { parseStream } from "../src/parse/detect.ts";
import { Analyst } from "../src/workers/client.ts";
import type { Reply, Request } from "../src/workers/protocol.ts";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

const chat = (word: string, lines: number) =>
  new Blob([
    Array.from({ length: lines }, (_, i) => `01/02/2025, 10:00 - Ann: ${word} remark number ${i}`).join("\n"),
  ]);

describe("the analysis worker", () => {
  it("finishes one request before it starts another, so the file opened last is the one that counts", async () => {
    let deliver: (event: { data: Request }) => void = () => {};
    const waiting = new Map<number, (reply: Reply) => void>();
    vi.stubGlobal("addEventListener", (_: string, listener: typeof deliver) => {
      deliver = listener;
    });
    vi.stubGlobal("postMessage", (reply: Reply) => {
      if (!("progress" in reply)) waiting.get(reply.id)?.(reply);
    });
    await import("../src/workers/analyze.worker.ts");
    let id = 0;
    const run = (request: Omit<Request, "id">) =>
      new Promise<Reply>((resolve) => {
        waiting.set(++id, resolve);
        deliver({ data: { ...request, id } as Request });
      });
    const salt = newSalt();
    const small = chat("late", 100);
    const slow = run({ op: "load", input: { file: chat("early", 60_000) } });
    const quick = run({ op: "load", input: { file: small } });
    const signed = run({ op: "sign", input: { salt } });
    await Promise.all([slow, quick]);
    const { messages } = await parseStream(small.stream());
    expect(await signed).toMatchObject({ value: minhash(messages, salt) });
    expect(await run({ op: "sign", input: { salt } })).toMatchObject({ value: minhash(messages, salt) });
  });
});

describe("the page's side of the worker", () => {
  it("starts a new worker after the old one failed, and says that the chat is gone", async () => {
    const made: FakeWorker[] = [];
    class FakeWorker extends EventTarget {
      sent: Request[] = [];
      terminated = false;
      constructor() {
        super();
        made.push(this);
      }
      postMessage(request: Request) {
        this.sent.push(request);
      }
      terminate() {
        this.terminated = true;
      }
    }
    vi.stubGlobal("Worker", FakeWorker);
    const lost = vi.fn();
    const analyst = new Analyst(lost);
    const failed = analyst.run("forget", null);
    made[0]?.dispatchEvent(new Event("error"));
    await expect(failed).rejects.toMatchObject({ reason: "internal" });
    expect(lost).toHaveBeenCalledOnce();
    expect(made[0]?.terminated).toBe(true);

    const next = analyst.run("forget", null);
    expect(made).toHaveLength(2);
    made[1]?.dispatchEvent(
      new MessageEvent("message", { data: { id: made[1].sent[0]?.id ?? 0, value: null } satisfies Reply }),
    );
    await expect(next).resolves.toBeNull();
  });
});
