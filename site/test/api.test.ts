import { beforeEach, describe, expect, it } from "vitest";
import { createEdgeEnv, edgeFetch } from "../tools/edge.ts";

let edge: ReturnType<typeof createEdgeEnv>;
beforeEach(() => {
  edge = createEdgeEnv();
});

const hash = (n: number) => n.toString(16).padStart(64, "0");
const members = [1, 2, 3, 4].map(hash);
const signature = (from: number) => Array.from({ length: 128 }, (_, i) => from + i);

async function call(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
  const init: RequestInit = { method, headers: { "cf-connecting-ip": "198.51.100.7", ...headers } };
  if (body !== undefined) init.body = typeof body === "string" ? body : JSON.stringify(body);
  const reply = await edgeFetch(edge.env, new Request(`https://edge.test${path}`, init));
  return { status: reply.status, body: (await reply.json()) as Record<string, unknown> };
}
async function room(extra: object = {}) {
  const { status, body } = await call("POST", "/api/rooms", { members, threshold: 2, ...extra });
  expect(status).toBe(201);
  return { id: String(body.id), adminKey: String(body.adminKey) };
}
const consent = (id: string, memberHash: string, choice: string, extra: object = {}) =>
  call("POST", `/api/rooms/${id}/consent`, { memberHash, choice, ...extra });

describe("rooms", () => {
  it("reports database health", async () => {
    expect(await call("GET", "/api/health")).toEqual({ status: 200, body: { db: "ok" } });
  });

  it("are created locked, with 60% as the default threshold", async () => {
    const { status, body } = await call("POST", "/api/rooms", { members });
    expect([status, body.threshold, body.proofRequired]).toEqual([201, 3, false]);
    const view = await call("GET", `/api/rooms/${body.id}`);
    expect(view.body).toMatchObject({ memberCount: 4, threshold: 3, consents: [], unlocked: false });
    expect(JSON.stringify(view.body)).not.toContain(String(body.adminKey));
  });

  it.each([
    ["one member", { members: [hash(1)] }],
    ["too many members", { members: Array.from({ length: 257 }, (_, i) => hash(i)) }],
    ["a plain name", { members: ["Ann", hash(2)] }],
    ["duplicates", { members: [hash(1), hash(1)] }],
    ["a threshold of one", { members, threshold: 1 }],
    ["a threshold above the group", { members, threshold: 5 }],
    ["a short signature", { members, minhash: [1, 2] }],
    ["broken JSON", "{"],
    ["an oversized body", `"${"x".repeat(40_000)}"`],
  ])("are refused with %s", async (_, body) => {
    expect((await call("POST", "/api/rooms", body)).status).toBe(400);
  });

  it("refuse strangers and unknown choices", async () => {
    const { id } = await room();
    expect((await consent(id, hash(99), "in")).status).toBe(403);
    expect((await consent(id, hash(1), "maybe")).status).toBe(400);
  });

  it("do not count an opt-out, count an anonymous yes, and unlock at the threshold", async () => {
    const { id } = await room();
    expect((await consent(id, hash(1), "in")).body.unlocked).toBe(false);
    expect((await consent(id, hash(2), "out")).body.unlocked).toBe(false);
    expect((await consent(id, hash(3), "anon")).body.unlocked).toBe(true);
    // A changed mind replaces the first answer, and can lock the room again.
    const changed = await consent(id, hash(3), "out");
    expect(changed.body.unlocked).toBe(false);
    expect(changed.body.consents).toHaveLength(3);
  });

  it("are deleted only with the admin key, together with every answer", async () => {
    const { id, adminKey } = await room();
    await consent(id, hash(1), "in");
    expect((await call("DELETE", `/api/rooms/${id}`)).status).toBe(403);
    expect((await call("DELETE", `/api/rooms/${id}`, undefined, { "x-admin-key": "wrong" })).status).toBe(
      403,
    );
    expect((await call("DELETE", `/api/rooms/${id}`, undefined, { "x-admin-key": adminKey })).status).toBe(
      200,
    );
    expect((await call("GET", `/api/rooms/${id}`)).status).toBe(404);
    for (const table of ["rooms", "members", "consents"])
      expect(edge.db.prepare(`SELECT * FROM ${table}`).all()).toEqual([]);
  });

  it("disappear after they expire", async () => {
    const { id } = await room();
    const { expires_at } = edge.db.prepare("SELECT expires_at FROM rooms").get() as { expires_at: number };
    expect(expires_at - Date.now() / 1000).toBeGreaterThan(7 * 86_400 - 60);
    edge.db.prepare("UPDATE rooms SET expires_at = 1").run();
    expect((await call("GET", `/api/rooms/${id}`)).status).toBe(404);
    expect((await consent(id, hash(1), "in")).status).toBe(404);
  });

  it("leave nothing behind once they expire and the next room is opened", async () => {
    const old = await room();
    await consent(old.id, hash(1), "in");
    edge.db.prepare("UPDATE rooms SET expires_at = 1").run();
    const next = await room();
    await consent(next.id, hash(2), "in");
    for (const table of ["members", "consents"])
      expect(edge.db.prepare(`SELECT DISTINCT room_id FROM ${table}`).all()).toEqual([{ room_id: next.id }]);
  });

  it("are limited to 20 a day per address, and the address is not stored", async () => {
    for (let i = 0; i < 20; i++) await room();
    expect((await call("POST", "/api/rooms", { members })).status).toBe(429);
    expect(
      (await call("POST", "/api/rooms", { members }, { "cf-connecting-ip": "198.51.100.8" })).status,
    ).toBe(201);
    expect(JSON.stringify(edge.db.prepare("SELECT * FROM ip_hits").all())).not.toContain("198.51.100");
  });

  it("can ask for proof of shared history, and never return the signature", async () => {
    const { id } = await room({ minhash: signature(1000) });
    expect((await consent(id, hash(1), "in")).status).toBe(422);
    expect((await consent(id, hash(1), "in", { minhash: signature(5000) })).status).toBe(403);
    const close = signature(1000).map((v, i) => (i < 60 ? v + 1_000_000 : v));
    const accepted = await consent(id, hash(1), "in", { minhash: close });
    expect(accepted.status).toBe(200);
    const text = JSON.stringify([accepted.body, (await call("GET", `/api/rooms/${id}`)).body]);
    expect(text).toContain('"proofRequired":true');
    expect(text).not.toMatch(/minhash|1064/);
  });
});
