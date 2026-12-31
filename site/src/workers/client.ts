import type { ParseFailure } from "../parse/types.ts";
import type { Op, Operations, Reply } from "./protocol.ts";

export class AnalystError extends Error {
  readonly reason: ParseFailure | "internal";
  constructor(reason: ParseFailure | "internal") {
    super(reason);
    this.reason = reason;
    this.name = "AnalystError";
  }
}

interface Pending {
  resolve(value: unknown): void;
  reject(error: Error): void;
  progress: ((share: number) => void) | undefined;
}

/** Talks to the analysis worker. The chat lives in the worker; the page only gets summaries and reports. */
export class Analyst {
  private worker: Worker | null = null;
  private readonly pending = new Map<number, Pending>();
  private next = 1;
  private readonly lost: () => void;

  /** `lost` is called when the worker fails and takes the chat with it. The next request starts a new worker. */
  constructor(lost: () => void = () => {}) {
    this.lost = lost;
  }

  private start(): Worker {
    const worker = new Worker(new URL("./analyze.worker.ts", import.meta.url), { type: "module" });
    worker.addEventListener("message", ({ data }: MessageEvent<Reply>) => {
      const job = this.pending.get(data.id);
      if (!job) return;
      if ("progress" in data) {
        job.progress?.(data.progress);
        return;
      }
      this.pending.delete(data.id);
      if ("error" in data) job.reject(new AnalystError(data.error));
      else job.resolve(data.value);
    });
    // The worker itself failed, for example by running out of memory.
    worker.addEventListener("error", () => {
      if (worker !== this.worker) return;
      this.close();
      this.lost();
      for (const job of this.pending.values()) job.reject(new AnalystError("internal"));
      this.pending.clear();
    });
    return worker;
  }

  run<K extends Op>(
    op: K,
    input: Operations[K]["input"],
    progress?: (share: number) => void,
  ): Promise<Operations[K]["output"]> {
    const id = this.next++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (value: unknown) => void, reject, progress });
      this.worker ??= this.start();
      this.worker.postMessage({ id, op, input });
    });
  }

  close(): void {
    this.worker?.terminate();
    this.worker = null;
  }
}
