import type { Ticket } from "../consent/room.ts";
import { Analyst } from "../workers/client.ts";
import type { ChatSummary } from "../workers/protocol.ts";

let chat: ChatSummary | null = null;
let room: string | null = null;
const hold = (summary: ChatSummary | null, id: string | null = null): void => {
  chat = summary;
  room = summary && id;
};
const analyst = new Analyst(() => hold(null));

/** Runs an operation that replaces the chat in the worker, so that what is noted here never outlives it. */
async function replace<T extends ChatSummary | null>(read: Promise<T>, id: string | null): Promise<T> {
  hold(null);
  try {
    const summary = await read;
    hold(summary, id);
    return summary;
  } catch (error) {
    hold(null);
    throw error;
  }
}

/** What this tab holds in memory. The chat itself stays in the worker; this knows which one that is. */
export const session = {
  analyst,
  get chat(): ChatSummary | null {
    return chat;
  },
  /** Whether the loaded chat is the one this room was made with. */
  holds: (ticket: Ticket): boolean => room === ticket.id,
  /** Notes that the loaded chat belongs to this room. */
  assign(id: string): void {
    hold(chat, id);
  },
  load: (file: Blob, progress?: (share: number) => void): Promise<ChatSummary> =>
    replace(analyst.run("load", { file }, progress), null),
  /** Reads the encrypted copy. Its key was made together with the room, so what it opens is the room's chat. */
  restore: (ticket: Ticket, key: Uint8Array<ArrayBuffer>): Promise<ChatSummary | null> =>
    replace(analyst.run("restore", { key }), ticket.id),
  /** Checks a chat that was dropped again, and assigns it to the room if it is the right one. */
  async claim(ticket: Ticket): Promise<boolean> {
    const names = new Set(chat?.members.map((m) => m.name));
    if (!ticket.names.every((name) => names.has(name))) return false;
    const { salt, signature } = ticket;
    if (signature && !(await analyst.run("matches", { salt, signature }))) return false;
    hold(chat, ticket.id);
    return true;
  },
  async forget(): Promise<void> {
    hold(null);
    await analyst.run("forget", null);
  },
};
