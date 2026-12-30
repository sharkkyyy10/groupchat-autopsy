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
    ["too many members", { members: Array.from({ length: 1501 }, (_, i) => hash(i)) }],
    ["a plain name", { members: ["Ann", hash(2)] }],
    ["duplicates", { members: [hash(1), hash(1)] }],
    ["a threshold of one", { members, threshold: 1 }],
    ["a threshold above the group", { members, threshold: 5 }],
    ["a short signature", { members, minhash: [1, 2] }],
    ["broken JSON", "{"],
    ["an oversized body", `"${"x".repeat(1_100_000)}"`],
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

  it("keep one sketch per member, for those who know the room and the member", async () => {
    const witnesses = members.map((_, i) => String(i).repeat(3083));
    const { id, adminKey } = await room({ witnesses });
    expect((await call("GET", `/api/rooms/${id}/witness/${hash(2)}`)).body).toEqual({
      witness: witnesses[1],
    });
    expect((await call("GET", `/api/rooms/${id}/witness/${hash(9)}`)).status).toBe(404);
    expect((await call("GET", `/api/rooms/${id}/witness/x`)).status).toBe(400);
    expect(JSON.stringify((await call("GET", `/api/rooms/${id}`)).body)).not.toContain("0000000000");
    edge.db.prepare("UPDATE rooms SET expires_at = 1").run();
    expect((await call("GET", `/api/rooms/${id}/witness/${hash(2)}`)).status).toBe(404);
    await room();
    expect(edge.db.prepare("SELECT * FROM witnesses").all()).toEqual([]);
    const next = await room({ witnesses });
    await call("DELETE", `/api/rooms/${next.id}`, undefined, { "x-admin-key": next.adminKey });
    expect(edge.db.prepare("SELECT * FROM witnesses").all()).toEqual([]);
    expect(adminKey).not.toBe(next.adminKey);
  });

  it.each([
    ["too few", ["a".repeat(3083)]],
    ["the wrong size", members.map(() => "a".repeat(3082))],
    ["other characters", members.map(() => "é".repeat(3083))],
    ["no list", "x"],
  ])("refuse sketches that are %s", async (_, witnesses) => {
    expect((await call("POST", "/api/rooms", { members, witnesses })).status).toBe(400);
  });

  it("take at most 2,000 answers a day per address", async () => {
    const { id } = await room();
    for (let i = 0; i < 2000; i++) await consent(id, hash(99), "in");
    expect((await consent(id, hash(1), "in")).status).toBe(429);
    expect(
      (
        await call(
          "POST",
          `/api/rooms/${id}/consent`,
          { memberHash: hash(1), choice: "in" },
          { "cf-connecting-ip": "198.51.100.8" },
        )
      ).status,
    ).toBe(200);
  });

  it("refuse changes sent by other sites", async () => {
    const headers = { "sec-fetch-site": "cross-site" };
    expect((await call("POST", "/api/rooms", { members }, headers)).status).toBe(403);
    expect((await call("GET", "/api/health", undefined, headers)).status).toBe(200);
  });

  it("stop reading a body without a declared length once it is too large", async () => {
    let sent = 0;
    const body = new ReadableStream({
      pull(c) {
        sent++;
        c.enqueue(new Uint8Array(16 * 1024).fill(32));
        if (sent > 1000) c.close();
      },
    });
    const request = new Request("https://edge.test/api/rooms", {
      method: "POST",
      body,
      duplex: "half",
    } as RequestInit);
    expect((await edgeFetch(edge.env, request)).status).toBe(400);
    expect(sent).toBeLessThan(80);
  });

  it("answer with headers that forbid framing, sniffing and other origins", async () => {
    const { headers } = await edgeFetch(edge.env, new Request("https://edge.test/api/health"));
    expect(headers.get("x-content-type-options")).toBe("nosniff");
    expect(headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    expect(headers.get("cross-origin-resource-policy")).toBe("same-origin");
  });

  it("hold a group of 1,500, with sketches for 256 of them", async () => {
    const large = Array.from({ length: 1500 }, (_, i) => hash(i + 1));
    const witnesses = large.map((_, i) => (i < 256 ? "b".repeat(3083) : null));
    const { id } = await room({ members: large, witnesses });
    expect((await consent(id, hash(1500), "in")).status).toBe(200);
    expect((await call("GET", `/api/rooms/${id}/witness/${hash(256)}`)).status).toBe(200);
    expect((await call("GET", `/api/rooms/${id}/witness/${hash(257)}`)).status).toBe(404);
    const more = large.map((_, i) => (i < 257 ? "b".repeat(3083) : null));
    expect((await call("POST", "/api/rooms", { members: large, witnesses: more })).status).toBe(400);
  });
});
