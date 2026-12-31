import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRoom, deleteRoom, type RoomView, readRoom, sendChoice } from "../src/consent/client.ts";
import { fromBase64Url, memberHash, newSalt, toBase64Url } from "../src/consent/hash.ts";
import {
  choicesFrom,
  defaultThreshold,
  invited,
  inviteLink,
  letters,
  poll,
  readInvite,
} from "../src/consent/room.ts";
import { createEdgeEnv, edgeFetch } from "../tools/edge.ts";

const SALT = "AAECAwQFBgcICQoLDA0ODw";
afterEach(() => vi.unstubAllGlobals());

describe("hashing", () => {
  it("matches a known vector", async () => {
    // printf 'AAECAwQFBgcICQoLDA0ODwLéa' | sha256sum
    expect(await memberHash(SALT, "Léa")).toBe(
      createHash("sha256").update(`${SALT}Léa`, "utf8").digest("hex"),
    );
    expect(await memberHash(SALT, "Léa")).toBe(
      "a24a9edc6821f6633bdcb6c57d1ca1f7fe70aaf5f79eb6e5eff7251478545d2a",
    );
  });
  it("treats different encodings of a name as one", async () => {
    expect(await memberHash(SALT, " Le\u0301a ")).toBe(await memberHash(SALT, "Léa"));
    expect(await memberHash(newSalt(), "Léa")).not.toBe(await memberHash(SALT, "Léa"));
  });
  it("makes 16-byte salts", () => {
    expect(fromBase64Url(newSalt())).toHaveLength(16);
    expect(toBase64Url(fromBase64Url(SALT))).toBe(SALT);
  });
});

describe("the invite link", () => {
  const invite = { id: "abcdEFGH0123-_xy", salt: SALT, names: ["Léa", "O'Brien & 🎉", "Zoë"] };
  it("carries everything behind the #, and survives the round trip", () => {
    const link = new URL(inviteLink("https://example.org", invite));
    expect(link.pathname + link.search).toBe("/join");
    expect(readInvite(link.hash)).toEqual(invite);
  });
  it.each([
    "",
    "#r=short&s=x&n=y",
    `#r=abcdEFGH0123-_xy&s=${SALT}&n=%%%`,
    `#r=abcdEFGH0123-_xy&s=${SALT}&n=${toBase64Url(new TextEncoder().encode('[1,{"a":2}]'))}`,
  ])("is refused when damaged: %j", (hash) => expect(readInvite(hash)).toBeNull());
});

describe("what the server is sent", () => {
  it("never contains the salt or a name, through a room's whole life", async () => {
    const edge = createEdgeEnv();
    const sent: string[] = [];
    vi.stubGlobal("fetch", async (path: string, init: RequestInit) => {
      sent.push(JSON.stringify([path, init]));
      return edgeFetch(edge.env, new Request(`https://edge.test${path}`, init));
    });
    const salt = newSalt();
    const signature = Array.from({ length: 128 }, (_, i) => i);
    const names = ["Léa", "Marcus", "Priyanka"];
    const hashes = await Promise.all(names.map((n) => memberHash(salt, n)));
    const room = await createRoom(hashes, 2, signature);
    await sendChoice(room.id, hashes[0] as string, "in", signature);
    expect((await sendChoice(room.id, hashes[1] as string, "anon", signature)).unlocked).toBe(true);
    expect((await readRoom(room.id)).consents).toHaveLength(2);
    await deleteRoom(room.id, room.adminKey);
    await expect(readRoom(room.id)).rejects.toMatchObject({ reason: "gone" });
    expect(sent).toHaveLength(6);
    for (const request of sent) for (const secret of [salt, ...names]) expect(request).not.toContain(secret);
  });
  it("turns failures into reasons the page can explain", async () => {
    const answer = (status: number) =>
      vi.stubGlobal("fetch", async () => Response.json({ error: "x" }, { status }));
    for (const [status, reason] of [
      [403, "mismatch"],
      [404, "gone"],
      [429, "limit"],
      [400, "rejected"],
      [500, "offline"],
    ] as const) {
      answer(status);
      await expect(readRoom("x")).rejects.toMatchObject({ reason });
    }
    vi.stubGlobal("fetch", async () => Promise.reject(new TypeError("network")));
    await expect(readRoom("x")).rejects.toMatchObject({ reason: "offline" });
  });
});

describe("choices", () => {
  const names = ["Ann", "Bob", "Cat", "Dan", "Eve"];
  const alias = (l: string) => `Member ${l}`;
  const answers = async (map: Record<string, "in" | "out" | "anon">): Promise<RoomView["consents"]> =>
    Promise.all(
      Object.entries(map).map(async ([n, choice]) => ({ memberHash: await memberHash(SALT, n), choice })),
    );

  it("leave out a no, hide an anonymous yes and hide silence", async () => {
    const choices = await choicesFrom(
      { salt: SALT, names, leftOut: ["Eve"] },
      await answers({ Ann: "in", Bob: "out", Cat: "anon", Eve: "in" }),
      [...names, "Uninvited"],
      alias,
    );
    expect(choices.out.sort()).toEqual(["Bob", "Eve", "Uninvited"]);
    expect(Object.keys(choices.hidden).sort()).toEqual(["Cat", "Dan"]);
    expect(Object.values(choices.hidden).sort()).toEqual(["Member A", "Member B"]);
  });
  it("order aliases by salted hash, not by name", async () => {
    const orders = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const { hidden } = await choicesFrom({ salt: newSalt(), names, leftOut: [] }, [], names, alias);
      orders.add(Object.keys(hidden).join());
    }
    expect(orders.size).toBeGreaterThan(5);
  });
  it("count letters past Z", () =>
    expect([0, 25, 26, 27, 701, 702].map(letters)).toEqual(["A", "Z", "AA", "AB", "ZZ", "AAA"]));
  it("use a threshold of 60%, and never one person", () => {
    expect([2, 3, 5, 6, 10].map(defaultThreshold)).toEqual([2, 2, 3, 4, 6]);
  });
  it("invite the 1,500 most active members of a very large group", () => {
    const large = Array.from({ length: 1544 }, (_, i) => ({
      name: `m${String(i).padStart(4, "0")}`,
      messages: i,
    }));
    const list = invited(large);
    expect(list).toHaveLength(1500);
    expect(list[0]).toBe("m0044");
  });
});

describe("polling", () => {
  it("shows the room again after an error, even when nothing changed", async () => {
    vi.useFakeTimers();
    let online = true;
    const seen: string[] = [];
    const room = poll({
      read: async () => {
        if (!online) throw new Error("offline");
        return { consents: [] } as unknown as RoomView;
      },
      onView: () => seen.push("view"),
      onError: () => seen.push("error"),
    });
    await room.check();
    online = false;
    await room.check();
    online = true;
    await room.check();
    await room.check();
    expect(seen).toEqual(["view", "error", "view"]);
    room.stop();
    vi.useRealTimers();
  });
  it("backs off while nothing changes and speeds up again on a change", async () => {
    vi.useFakeTimers();
    let consents = 0;
    let asked = 0;
    const seen: number[] = [];
    const room = poll({
      read: async () => {
        asked++;
        return { consents: Array.from({ length: consents }) } as unknown as RoomView;
      },
      onView: (v) => seen.push(v.consents.length),
      onError: () => {},
    });
    await room.check();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(asked).toBe(2);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(asked).toBe(2);
    consents = 1;
    await vi.advanceTimersByTimeAsync(5_000);
    expect(seen).toEqual([0, 1]);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(asked).toBe(4);
    room.stop();
    await vi.advanceTimersByTimeAsync(600_000);
    expect(asked).toBe(4);
    vi.useRealTimers();
  });
});
