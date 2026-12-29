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

/** Everything the server is ever sent: salted hashes, a threshold, choices and keys. */
export const createRoom = (members: string[], threshold: number): Promise<CreatedRoom> =>
  call("POST", "/api/rooms", { members, threshold });

export const readRoom = (id: string): Promise<RoomView> => call("GET", `/api/rooms/${id}`);

export const sendChoice = (id: string, hash: string, choice: Choice): Promise<RoomView> =>
  call("POST", `/api/rooms/${id}/consent`, { memberHash: hash, choice });

export const deleteRoom = (id: string, adminKey: string): Promise<{ deleted: true }> =>
  call("DELETE", `/api/rooms/${id}`, undefined, { "x-admin-key": adminKey });
