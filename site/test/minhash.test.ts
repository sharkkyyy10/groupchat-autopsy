import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { canonical, elements, HASHES, minhash, mix, overlap, signSet } from "../src/consent/minhash.ts";
import { sha256Head } from "../src/consent/sha256.ts";
import { parseText } from "../src/parse/detect.ts";
import { mulberry32 } from "../src/stats/random.ts";
import { exportAs, lose, randomChat, script } from "./helpers.ts";

const SALT = "AAECAwQFBgcICQoLDA0ODw";
const P = 2 ** 31 - 1;

describe("arithmetic", () => {
  it("SHA-256 agrees with Node's for every length around a block boundary, and for any text", () => {
    const texts = [
      ...Array.from({ length: 200 }, (_, n) => "x".repeat(n)),
      "Léa 🎉 日本語",
      "é".repeat(5000),
    ];
    for (const text of texts)
      expect(sha256Head(text)).toBe(createHash("sha256").update(text).digest().readUInt32BE(0));
  });
  it("(a·x + b) mod p agrees with exact integers", () => {
    const next = mulberry32(5);
    const cases = Array.from({ length: 20_000 }, () => [next() % P, next() % P, next()] as const);
    cases.push(
      [P - 1, P - 1, 2 ** 32 - 1],
      [1, 0, 0],
      [P - 1, 0, 65_535],
      [1, 0, P],
      [2, 0, P],
      [1, P - 1, 1],
    );
    for (const [a, b, x] of cases)
      expect(mix(a, b, x)).toBe(Number((BigInt(a) * BigInt(x) + BigInt(b)) % BigInt(P)));
  });
  it("the fast loop gives the same values as the plain definition", () => {
    const next = mulberry32(0x6a7);
    const functions = Array.from({ length: HASHES }, () => [(next() % P) | 1, next() % P] as const);
    const random = mulberry32(9);
    const xs = [0, 1, P - 1, P, P + 1, 2 ** 32 - 1, ...Array.from({ length: 3000 }, random)];
    // One element at a time, so an error can't hide behind a smaller value.
    for (const x of xs) expect(signSet(new Set([x]))).toEqual(functions.map(([a, b]) => mix(a, b, x)));
  });
});

describe("signatures", () => {
  it("are pinned for a fixed input", () => {
    const signature = minhash(
      script(Array.from({ length: 10 }, (_, i) => `2025-01-06 10:0${i} Ann: message number ${i}`).join("\n")),
      SALT,
    );
    expect(signature).toHaveLength(128);
    expect(signature?.slice(0, 4)).toEqual([96381704, 306593138, 177008337, 31780546]);
    expect(createHash("sha256").update(JSON.stringify(signature)).digest("hex").slice(0, 16)).toBe(
      "91c2421e48ba423c",
    );
  });
  it("ignore case, spacing, mentions, media and very short messages", () => {
    expect(canonical("  Hello\n  WORLD \u200e ﬁne")).toBe("hello world fine");
    expect(canonical("hey @\u2068Léo B\u2069 look")).toBe(canonical("hey @33612345678 look"));
    expect(
      elements(
        script(
          "2025-01-06 10:00 Ann: short\n2025-01-06 10:01 Ann: [media]\n2025-01-06 10:02 Ann: long enough",
        ),
        SALT,
      ).size,
    ).toBe(1);
  });
  it("are refused for a chat that is too short", () => {
    expect(minhash(script("2025-01-06 10:00 Ann: hello there"), SALT)).toBeNull();
  });
  it("match across iOS, Android and US exports that each lost 10% of the messages", async () => {
    for (let seed = 0; seed < 12; seed++) {
      const chat = randomChat(seed, 600);
      const signed = [];
      for (const [i, style] of (["ios", "android", "us"] as const).entries())
        signed.push(
          minhash(
            (await parseText(exportAs(style, lose(chat, 0.1, seed * 10 + i)))).messages,
            SALT,
          ) as number[],
        );
      const [a, b, c] = signed as [number[], number[], number[]];
      for (const [x, y] of [
        [a, b],
        [a, c],
        [b, c],
      ] as const)
        expect(overlap(x, y)).toBeGreaterThanOrEqual(0.6);
    }
  });
  it("differ between different chats", () => {
    const signed = Array.from({ length: 20 }, (_, seed) => minhash(randomChat(seed, 600), SALT) as number[]);
    for (let i = 0; i < 20; i++)
      for (let j = i + 1; j < 20; j++)
        expect(overlap(signed[i] as number[], signed[j] as number[])).toBeLessThanOrEqual(0.1);
  });
  it("change completely with the salt", () => {
    const chat = randomChat(1, 600);
    expect(
      overlap(minhash(chat, SALT) as number[], minhash(chat, "BBECAwQFBgcICQoLDA0ODw") as number[]),
    ).toBeLessThanOrEqual(0.02);
  });
});
