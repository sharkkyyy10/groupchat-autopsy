import { Analyst } from "../workers/client.ts";
import type { ChatSummary } from "../workers/protocol.ts";

let analyst: Analyst | null = null;

/** What this tab holds in memory. The chat itself stays in the worker. */
export const session = {
  get analyst(): Analyst {
    analyst ??= new Analyst();
    return analyst;
  },
  chat: null as ChatSummary | null,
};
