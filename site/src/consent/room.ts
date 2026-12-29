import type { Choices } from "../stats/chat.ts";
import { compareNames } from "../stats/order.ts";
import type { MemberCount } from "../workers/protocol.ts";
import type { RoomView } from "./client.ts";
import { fromBase64Url, memberHash, toBase64Url } from "./hash.ts";

/** The API accepts up to 256 members per room. */
export const MAX_MEMBERS = 256;

/** What the uploader's browser remembers about an open room. It stays on that device. */
export interface Ticket {
  id: string;
  adminKey: string;
  salt: string;
  names: string[];
  /** The uploader's own name in the chat, or null if they never wrote. */
  me: string | null;
  /** Names the uploader left out by hand, for people who said no in another way. */
  leftOut: string[];
  expiresAt: number;
}

export interface Invite {
  id: string;
  salt: string;
  names: string[];
}

export const defaultThreshold = (members: number): number =>
  Math.max(minThreshold(members), Math.ceil(members * 0.6));
export const minThreshold = (members: number): number => Math.min(2, members);

/** The members who get a say: all of them, or the 256 most active ones in a larger group. */
export function invited(members: MemberCount[]): string[] {
  return [...members]
    .sort((a, b) => b.messages - a.messages || compareNames(a.name, b.name))
    .slice(0, MAX_MEMBERS)
    .map((m) => m.name)
    .sort(compareNames);
}

/** Id, salt and names all sit after the "#", so no server sees them, not even this site's. */
export function inviteLink(origin: string, { id, salt, names }: Invite): string {
  const list = toBase64Url(new TextEncoder().encode(JSON.stringify(names)));
  return `${origin}/join#r=${id}&s=${salt}&n=${list}`;
}

export function readInvite(hash: string): Invite | null {
  const fields = new URLSearchParams(hash.replace(/^#/, ""));
  const [id, salt, list] = ["r", "s", "n"].map((k) => fields.get(k) ?? "") as [string, string, string];
  if (!/^[A-Za-z0-9_-]{16}$/.test(id) || !/^[A-Za-z0-9_-]{22}$/.test(salt)) return null;
  try {
    const names: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(fromBase64Url(list)));
    if (!Array.isArray(names) || names.length < 2 || names.length > MAX_MEMBERS) return null;
    return names.every((n) => typeof n === "string" && n.length > 0) ? { id, salt, names } : null;
  } catch {
    return null;
  }
}

/** 0 → "A", 25 → "Z", 26 → "AA". */
export function letters(index: number): string {
  let text = "";
  for (let i = index + 1; i > 0; i = Math.floor((i - 1) / 26))
    text = String.fromCharCode(65 + ((i - 1) % 26)) + text;
  return text;
}

/**
 * Turns the answers into rules for the report. Members who said no are left out. Members who asked to stay anonymous
 * are hidden, and so is everyone who has not answered: silence is not a yes. Aliases follow the order of the salted
 * hashes, because alphabetical order would hint at who is who.
 */
export async function choicesFrom(
  ticket: Pick<Ticket, "salt" | "names" | "leftOut">,
  consents: RoomView["consents"],
  everyone: string[],
  alias: (letter: string) => string,
): Promise<Choices> {
  const answers = new Map(consents.map((c) => [c.memberHash, c.choice]));
  const rows = await Promise.all(
    ticket.names.map(async (name) => ({ name, hash: await memberHash(ticket.salt, name) })),
  );
  const leftOut = new Set(ticket.leftOut);
  const asked = new Set(ticket.names);
  const out = [
    ...rows.filter((r) => answers.get(r.hash) === "out" || leftOut.has(r.name)).map((r) => r.name),
    // Beyond 256 members nobody could ask them, so they are not counted either.
    ...everyone.filter((name) => !asked.has(name)),
  ];
  const gone = new Set(out);
  const hidden = rows
    .filter((r) => !gone.has(r.name) && answers.get(r.hash) !== "in")
    .sort((a, b) => compareNames(a.hash, b.hash))
    .map((r, i): [string, string] => [r.name, alias(letters(i))]);
  return { out, hidden: Object.fromEntries(hidden) };
}

const TICKET = "groupchat-autopsy:room";
const KEY = "groupchat-autopsy:key";

/** The room ticket survives closing the tab; the key that decrypts the stored export does not. */
export const vault = {
  ticket(): Ticket | null {
    try {
      const ticket = JSON.parse(localStorage.getItem(TICKET) ?? "null") as Ticket | null;
      if (ticket && ticket.expiresAt * 1000 > Date.now()) return ticket;
      localStorage.removeItem(TICKET);
    } catch {
      // Storage is blocked or damaged: there is no room to return to.
    }
    return null;
  },
  save(ticket: Ticket): void {
    try {
      localStorage.setItem(TICKET, JSON.stringify(ticket));
    } catch {
      // Without storage the room still works until this tab closes.
    }
  },
  key: (): string | null => {
    try {
      return sessionStorage.getItem(KEY);
    } catch {
      return null;
    }
  },
  saveKey(key: string): void {
    try {
      sessionStorage.setItem(KEY, key);
    } catch {
      // The key then only lives in memory.
    }
  },
  clear(): void {
    try {
      localStorage.removeItem(TICKET);
      sessionStorage.removeItem(KEY);
    } catch {
      // Nothing was stored.
    }
  },
};

export interface PollOptions {
  read: () => Promise<RoomView>;
  onView: (view: RoomView) => void;
  onError: (error: unknown) => void;
  /** Milliseconds; the wait grows by half each time nothing changed, up to `slowest`. */
  fastest?: number;
  slowest?: number;
}

/** Asks for the room every 10 seconds, and less often while nothing changes. `check` asks right away. */
export function poll({ read, onView, onError, fastest = 10_000, slowest = 60_000 }: PollOptions): {
  check: () => Promise<void>;
  stop: () => void;
} {
  let wait = fastest;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last = "";
  let stopped = false;
  let running: Promise<void> | null = null;
  const ask = async () => {
    try {
      const view = await read();
      if (stopped) return;
      const now = JSON.stringify(view);
      wait = now === last ? Math.min(slowest, wait * 1.5) : fastest;
      if (now !== last) onView(view);
      last = now;
    } catch (error) {
      if (stopped) return;
      wait = Math.min(slowest, wait * 1.5);
      onError(error);
    }
  };
  const check = (): Promise<void> => {
    clearTimeout(timer);
    running ??= ask().finally(() => {
      running = null;
      if (!stopped) timer = setTimeout(() => void check(), wait);
    });
    return running;
  };
  return {
    check,
    stop: () => {
      stopped = true;
      clearTimeout(timer);
    },
  };
}
