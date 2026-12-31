import type { Message } from "../parse/types.ts";
import type { Choice, RoomView } from "./client.ts";
import { memberHash } from "./hash.ts";
import type { Ticket } from "./room.ts";

/**
 * Seals. The room can check that somebody has the chat, but not which member they are. The chat itself can: only Sam's
 * account can post as Sam. So each answer has a short code, and a member who posts it in the group has said it
 * themselves. The code is no secret. What counts is who sent it.
 */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const CHOICES = ["in", "anon", "out"] as const;
/** From least to most private. */
const PRIVACY: Record<Choice, number> = { in: 0, anon: 1, out: 2 };

export async function sealCode(salt: string, room: string, hash: string, choice: Choice): Promise<string> {
  const bytes = new TextEncoder().encode(`${salt}seal:${room}:${hash}:${choice}`);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const code = Array.from(digest.subarray(0, 8), (b) => ALPHABET[b & 31]).join("");
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

/** The message a member posts in the group. */
export const sealMessage = (code: string): string => `Groupchat Autopsy ${code}`;

export interface Seal {
  name: string;
  choice: Choice;
  /** When it was posted, in the wall-clock time of the export. */
  t: number;
}

/** Every code that counts in a room. */
export async function sealBook(
  ticket: Pick<Ticket, "id" | "salt" | "names">,
): Promise<Map<string, Omit<Seal, "t">>> {
  const rows = await Promise.all(
    ticket.names.map(async (name) => {
      const hash = await memberHash(ticket.salt, name);
      return Promise.all(
        CHOICES.map(
          async (choice) => [await sealCode(ticket.salt, ticket.id, hash, choice), { name, choice }] as const,
        ),
      );
    }),
  );
  return new Map(rows.flat());
}

/** The latest seal of each member. A code sent by anyone but its owner means nothing. */
export function findSeals(messages: Message[], book: Map<string, Omit<Seal, "t">>): Seal[] {
  const latest = new Map<string, Seal>();
  for (const { kind, text, author, t } of messages) {
    if (kind !== "text" || !text.includes("Groupchat Autopsy")) continue;
    // Exactly one code: a message that lists several was not an answer.
    const codes = text.toUpperCase().match(/\b[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}\b/g);
    const entry = codes?.length === 1 ? book.get(codes[0]) : undefined;
    if (entry?.name === author) latest.set(author, { ...entry, t });
  }
  return [...latest.values()];
}

/** Seals found before stay valid: a shorter export must not make the site forget a no. */
export function mergeSeals(known: Seal[], found: Seal[]): Seal[] {
  const latest = new Map(known.map((s) => [s.name, s]));
  for (const s of found) if (s.t >= (latest.get(s.name)?.t ?? -Infinity)) latest.set(s.name, s);
  return [...latest.values()];
}

export interface Answer {
  choice: Choice | null;
  /** The member said it in the chat, from their own account. */
  sealed: boolean;
}

/**
 * Combines the answers on the server with the seals. When the two disagree the more private one wins, so nobody who
 * answers under another name can expose a member who has spoken. In a strict room an unsealed yes does not count, but an
 * unsealed no still does. Whoever the uploader left out by hand has said no in another way.
 */
export async function answers(
  ticket: Pick<Ticket, "salt" | "names"> & Partial<Ticket>,
  consents: RoomView["consents"],
): Promise<Map<string, Answer>> {
  const sent = new Map(consents.map((c) => [c.memberHash, c.choice]));
  const seals = new Map((ticket.seals ?? []).map((s) => [s.name, s.choice]));
  const leftOut = new Set(ticket.leftOut);
  const rows = await Promise.all(
    ticket.names.map(async (name): Promise<[string, Answer]> => {
      if (leftOut.has(name)) return [name, { choice: "out", sealed: false }];
      const remote = sent.get(await memberHash(ticket.salt, name)) ?? null;
      const seal = seals.get(name);
      if (seal === undefined) {
        const counts = !ticket.strict || name === ticket.me || remote === "out";
        return [name, { choice: counts ? remote : null, sealed: false }];
      }
      const choice = remote && PRIVACY[remote] > PRIVACY[seal] ? remote : seal;
      return [name, { choice, sealed: choice === seal }];
    }),
  );
  return new Map(rows);
}

export const countYes = (all: Map<string, Answer>): number =>
  [...all.values()].filter((a) => a.choice === "in" || a.choice === "anon").length;
