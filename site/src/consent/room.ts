import type { Choices } from "../stats/chat.ts";
import { compareNames } from "../stats/order.ts";
import type { MemberCount } from "../workers/protocol.ts";
import type { RoomView } from "./client.ts";
import { fromBase64Url, memberHash, toBase64Url } from "./hash.ts";
import { answers, type Seal } from "./seal.ts";

/** The API accepts up to 1,500 members per room, more than a WhatsApp group officially holds. */
export const MAX_MEMBERS = 1500;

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
  /** Only a yes that was also said in the chat counts. */
  strict?: boolean;
  /** Answers found in the chat itself. */
  seals?: Seal[];
  /** The chat's salted signature, to recognise a newer export of the same chat. */
  signature?: number[];
}

export interface Invite {
  id: string;
  salt: string;
  names: string[];
  strict?: boolean;
}

export const defaultThreshold = (members: number): number =>
  Math.max(minThreshold(members), Math.ceil(members * 0.6));
export const minThreshold = (members: number): number => Math.min(2, members);

/** The members who get a say: all of them, or the 1,500 most active ones in a larger group. */
export const invited = (members: MemberCount[]): string[] => busiest(members, MAX_MEMBERS).sort(compareNames);

export const busiest = (members: MemberCount[], count: number): string[] =>
  [...members]
    .sort((a, b) => b.messages - a.messages || compareNames(a.name, b.name))
    .slice(0, count)
    .map((m) => m.name);

/** Id, salt and names all sit after the "#", so no server sees them, not even this site's. */
export function inviteLink(origin: string, { id, salt, names, strict }: Invite): string {
  const list = toBase64Url(new TextEncoder().encode(JSON.stringify(names)));
  return `${origin}/join#r=${id}&s=${salt}&n=${list}${strict ? "&c=1" : ""}`;
}

export function readInvite(hash: string): Invite | null {
  const fields = new URLSearchParams(hash.replace(/^#/, ""));
  const [id, salt, list] = ["r", "s", "n"].map((k) => fields.get(k) ?? "") as [string, string, string];
  if (!/^[A-Za-z0-9_-]{16}$/.test(id) || !/^[A-Za-z0-9_-]{22}$/.test(salt)) return null;
  try {
    const names: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(fromBase64Url(list)));
    if (!Array.isArray(names) || names.length < 2 || names.length > MAX_MEMBERS) return null;
    if (!names.every((n) => typeof n === "string" && n.length > 0)) return null;
    return fields.get("c") === "1" ? { id, salt, names, strict: true } : { id, salt, names };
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
 *
 * Members who never answered get no role and no description: they agreed to nothing. Neither does somebody who is the
 * only hidden member, because everyone else has a name and so the alias would hide nothing.
 */
export async function choicesFrom(
  ticket: Pick<Ticket, "salt" | "names" | "leftOut"> & Partial<Ticket>,
  consents: RoomView["consents"],
  everyone: string[],
  alias: (letter: string) => string,
): Promise<Choices> {
  const said = await answers(ticket, consents);
  const choice = (name: string) => said.get(name)?.choice ?? null;
  const rows = await Promise.all(
    ticket.names.map(async (name) => ({ name, hash: await memberHash(ticket.salt, name) })),
  );
  const asked = new Set(ticket.names);
  const out = [
    ...rows.filter((r) => choice(r.name) === "out").map((r) => r.name),
    // Beyond 1,500 members nobody could ask them, so they are not counted either.
    ...everyone.filter((name) => !asked.has(name)),
  ];
  const gone = new Set(out);
  const hidden = rows
    .filter((r) => !gone.has(r.name) && choice(r.name) !== "in")
    .sort((a, b) => compareNames(a.hash, b.hash))
    .map((r, i): [string, string] => [r.name, alias(letters(i))]);
  const shielded = hidden
    .map(([name]) => name)
    .filter((name) => hidden.length === 1 || choice(name) === null);
  return { out, hidden: Object.fromEntries(hidden), ...(shielded.length > 0 && { shielded }) };
}

const TICKET = "groupchat-autopsy:room";
const KEY = "groupchat-autopsy:key";

/** One value in the browser's storage. When storage is blocked it is kept in memory, until the page is left. */
function slot(storage: () => Storage, key: string) {
  let memory: string | null = null;
  return {
    get(): string | null {
      if (memory !== null) return memory;
      try {
        return storage().getItem(key);
      } catch {
        return null;
      }
    },
    set(value: string): void {
      try {
        storage().setItem(key, value);
        memory = null;
      } catch {
        memory = value;
      }
    },
    remove(): void {
      memory = null;
      try {
        storage().removeItem(key);
      } catch {
        // Nothing was stored.
      }
    },
  };
}
const ticketSlot = slot(() => localStorage, TICKET);
const keySlot = slot(() => sessionStorage, KEY);

/** The room ticket survives closing the tab; the key that decrypts the stored export does not. */
export const vault = {
  ticket(): Ticket | null {
    try {
      const ticket = JSON.parse(ticketSlot.get() ?? "null") as Ticket | null;
      if (ticket && ticket.expiresAt * 1000 > Date.now()) return ticket;
    } catch {
      // The ticket is damaged: there is no room to return to.
    }
    ticketSlot.remove();
    return null;
  },
  save: (ticket: Ticket): void => ticketSlot.set(JSON.stringify(ticket)),
  /** Saves a change, unless the room was deleted or replaced in the meantime. */
  update(ticket: Ticket): void {
    if (vault.ticket()?.id === ticket.id) vault.save(ticket);
  },
  key: (): string | null => keySlot.get(),
  saveKey: (key: string): void => keySlot.set(key),
  /** Forgets this room. Returns false, and leaves everything alone, when another room has taken its place. */
  clear(id: string): boolean {
    const now = vault.ticket();
    if (now && now.id !== id) return false;
    ticketSlot.remove();
    keySlot.remove();
    return true;
  },
};

export interface PollOptions {
  read: () => Promise<RoomView>;
  /** Called when the room has changed, and when it can be read again after an error. */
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
      last = "";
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
