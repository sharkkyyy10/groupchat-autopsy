export type Choice = "in" | "out" | "anon";

export interface RoomView {
  id: string;
  memberCount: number;
  threshold: number;
  consents: { memberHash: string; choice: Choice }[];
  unlocked: boolean;
  expiresAt: number;
  proofRequired: boolean;
}

export interface CreatedRoom {
  id: string;
  adminKey: string;
  threshold: number;
  expiresAt: number;
  proofRequired: boolean;
}

export type RoomFailure = "gone" | "limit" | "mismatch" | "rejected" | "offline";

export class RoomError extends Error {
  readonly reason: RoomFailure;
  constructor(reason: RoomFailure, detail = "") {
    super(detail || reason);
    this.name = "RoomError";
    this.reason = reason;
  }
}

const REASONS: Record<number, RoomFailure> = { 403: "mismatch", 404: "gone", 429: "limit" };

async function call<T>(
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
): Promise<T> {
  let reply: Response;
  try {
    reply = await fetch(path, {
      method,
      headers: body === undefined ? headers : { ...headers, "content-type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      cache: "no-store",
      credentials: "omit",
    });
  } catch {
    throw new RoomError("offline");
  }
  const data = (await reply.json().catch(() => null)) as (T & { error?: string }) | null;
  if (reply.ok && data) return data;
  throw new RoomError(REASONS[reply.status] ?? (reply.status >= 500 ? "offline" : "rejected"), data?.error);
}

// Everything the server is ever sent: salted hashes, a salted signature, salted sketches, a threshold, choices and keys.

/** `minhash` is the uploader's signature: from then on, an answer needs one that is close enough. */
export const createRoom = (
  members: string[],
  threshold: number,
  minhash: number[],
  witnesses?: (string | null)[],
): Promise<CreatedRoom> => call("POST", "/api/rooms", { members, threshold, minhash, witnesses });

/** The uploader's sketch of one member's messages, or null when the room has none. */
export const readWitness = async (id: string, memberHash: string): Promise<string | null> => {
  try {
    return (await call<{ witness: string }>("GET", `/api/rooms/${id}/witness/${memberHash}`)).witness;
  } catch (error) {
    if (error instanceof RoomError && error.reason === "gone") return null;
    throw error;
  }
};

export const readRoom = (id: string): Promise<RoomView> => call("GET", `/api/rooms/${id}`);

export const sendChoice = (
  id: string,
  memberHash: string,
  choice: Choice,
  minhash: number[],
): Promise<RoomView> => call("POST", `/api/rooms/${id}/consent`, { memberHash, choice, minhash });

export const deleteRoom = (id: string, adminKey: string): Promise<{ deleted: true }> =>
  call("DELETE", `/api/rooms/${id}`, undefined, { "x-admin-key": adminKey });
