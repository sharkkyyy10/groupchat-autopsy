import { minhash } from "../consent/minhash.ts";
import { forgetExport, openSaved, saveExport } from "../consent/store.ts";
import { type ByteStream, openExport, parseStream } from "../parse/detect.ts";
import { type Parsed, ParseError } from "../parse/types.ts";
import { analyze } from "../stats/report.ts";
import type { ChatSummary, Operations, Reply, Request } from "./protocol.ts";
import { summarize } from "./summary.ts";

const send = (reply: Reply) => postMessage(reply);
let chat: Parsed | null = null;
let source: Blob | null = null;

async function read(
  id: number,
  { stream, size }: { stream: ByteStream; size: number },
): Promise<ChatSummary> {
  chat = null;
  let last = -1;
  chat = await parseStream(stream, (bytes) => {
    const percent = Math.min(100, Math.floor((100 * bytes) / Math.max(1, size)));
    if (percent !== last) send({ id, progress: percent / 100 });
    last = percent;
  });
  return summarize(chat);
}

async function handle(request: Request): Promise<Operations[Request["op"]]["output"]> {
  switch (request.op) {
    case "load": {
      const summary = await read(request.id, await openExport(request.input.file));
      source = request.input.file;
      return summary;
    }
    case "save":
      if (!source) throw new Error("no export loaded");
      await saveExport((await openExport(source)).stream, request.input.key);
      return null;
    case "restore": {
      const saved = await openSaved(request.input.key);
      if (!saved) return null;
      // A key from another export fails to decrypt, which means there is nothing to restore.
      return read(request.id, saved).catch(() => null);
    }
    case "forget":
      await forgetExport();
      return null;
    case "sign":
      if (!chat) throw new Error("no chat loaded");
      return minhash(chat.messages, request.input.salt);
    case "analyze":
      if (!chat) throw new Error("no chat loaded");
      return analyze(chat.messages, request.input.choices, request.input.me);
  }
}

addEventListener("message", async (event: MessageEvent<Request>) => {
  const { id } = event.data;
  try {
    send({ id, value: await handle(event.data) });
  } catch (error) {
    send({ id, error: error instanceof ParseError ? error.reason : "internal" });
  }
});
