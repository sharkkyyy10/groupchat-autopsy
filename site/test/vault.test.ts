import { afterEach, describe, expect, it, vi } from "vitest";
import { memberHash, newSalt } from "../src/consent/hash.ts";
import { type Ticket, vault } from "../src/consent/room.ts";
import { answers, countYes } from "../src/consent/seal.ts";

afterEach(() => vi.unstubAllGlobals());

describe("what the browser remembers about a room", () => {
  const ticket = (id: string): Ticket => ({
    id,
    adminKey: "k",
    salt: newSalt(),
    names: ["Ann", "Bo"],
    me: "Ann",
    leftOut: [],
    expiresAt: Date.now() / 1000 + 1000,
  });
  const storage = () => {
    const map = new Map<string, string>();
    return {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
      removeItem: (k: string) => void map.delete(k),
    };
  };
  const blocked = () => {
    const no = () => {
      throw new Error("blocked");
    };
    return { getItem: no, setItem: no, removeItem: no };
  };

  it("stays in memory when storage is blocked", () => {
    vi.stubGlobal("localStorage", blocked());
    vi.stubGlobal("sessionStorage", blocked());
    vault.save(ticket("a"));
    vault.saveKey("key");
    expect(vault.ticket()?.id).toBe("a");
    expect(vault.key()).toBe("key");
    expect(vault.clear("a")).toBe(true);
    expect(vault.ticket()).toBeNull();
    expect(vault.key()).toBeNull();
  });

  it("is only changed or cleared by the room it belongs to", () => {
    vi.stubGlobal("localStorage", storage());
    vi.stubGlobal("sessionStorage", storage());
    const [a, b] = [ticket("a"), ticket("b")];
    vault.save(a);
    vault.update({ ...a, leftOut: ["Bo"] });
    expect(vault.ticket()?.leftOut).toEqual(["Bo"]);
    vault.save(b);
    vault.update(a);
    expect(vault.clear("a")).toBe(false);
    expect(vault.ticket()?.id).toBe("b");
    expect(vault.clear("b")).toBe(true);
    // A file that is still being checked when the room is deleted must not bring the room back.
    vault.update(b);
    expect(vault.ticket()).toBeNull();
  });
});

it("a yes from somebody the uploader left out does not count", async () => {
  const salt = newSalt();
  const names = ["Ann", "Bo"];
  const consents = await Promise.all(
    names.map(async (n) => ({ memberHash: await memberHash(salt, n), choice: "in" as const })),
  );
  expect(countYes(await answers({ salt, names }, consents))).toBe(2);
  expect(countYes(await answers({ salt, names, leftOut: ["Bo"] }, consents))).toBe(1);
});
