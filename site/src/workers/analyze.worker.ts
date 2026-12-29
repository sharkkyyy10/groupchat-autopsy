import { openExport, parseStream } from "../parse/detect.ts";
import { type Parsed, ParseError } from "../parse/types.ts";
import type { Operations, Reply, Request } from "./protocol.ts";
import { summarize } from "./summary.ts";

const send = (reply: Reply) => postMessage(reply);
let chat: Parsed | null = null;

async function load(id: number, { file }: Operations["load"]["input"]) {
  chat = null;
  const { stream, size } = await openExport(file);
  let last = -1;
  chat = await parseStream(stream, (read) => {
    const percent = Math.floor((100 * read) / Math.max(1, size));
    if (percent !== last) send({ id, progress: percent / 100 });
    last = percent;
  });
  return summarize(chat);
}

async function handle(request: Request): Promise<Operations[Request["op"]]["output"]> {
  switch (request.op) {
    case "load":
      return load(request.id, request.input);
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
