import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { type ByteStream, openExport, parseStream, parseText } from "../src/parse/detect.ts";
import { type Message, ParseError } from "../src/parse/types.ts";
import { listZip } from "../src/parse/zip.ts";

const dir = new URL("fixtures/exports/", import.meta.url);
const exports = readdirSync(dir).filter((f) => !f.endsWith(".golden.json"));

/** One line per message, so a golden file can be checked by eye against its export. */
const row = (m: Message) => [
  new Date(m.t).toISOString().slice(0, 19),
  m.kind,
  m.author,
  m.text,
  ...(m.id ? [m.id] : []),
  ...(m.replyTo ? [m.replyTo] : []),
];

describe("exports parse to their golden files", () => {
  it("covers 12 exports", () => expect(exports).toHaveLength(12));

  it.each(exports)("%s", async (name) => {
    const { format, messages } = await parseText(readFileSync(new URL(name, dir), "utf8"));
    const got = `{"format":${JSON.stringify(format)},"messages":[\n${messages.map((m) => JSON.stringify(row(m))).join(",\n")}\n]}\n`;
    const golden = new URL(`${name}.golden.json`, dir);
    if (process.env.UPDATE_GOLDENS) writeFileSync(golden, got);
    expect(got).toBe(readFileSync(golden, "utf8"));
  });
});

describe("day and month order", () => {
  const first = async (...lines: string[]) =>
    new Date((await parseText(lines.join("\n"))).messages[0]?.t ?? 0).toISOString().slice(0, 10);
  it("a value above 12 anywhere in the file decides", async () => {
    expect(await first("03/04/2025, 10:00 - A: x", "13/04/2025, 10:00 - A: x")).toBe("2025-04-03");
    expect(await first("03/04/2025, 10:00 - A: x", "03/14/2025, 10:00 - A: x")).toBe("2025-03-04");
  });
  it("otherwise the order in which time moves forward wins", async () => {
    expect(await first("1/2/24, 10:00 - A: x", "1/3/24, 10:00 - A: x", "2/1/24, 10:00 - A: x")).toBe(
      "2024-01-02",
    );
    expect(await first("1/2/24, 10:00 - A: x", "2/2/24, 10:00 - A: x", "1/3/24, 10:00 - A: x")).toBe(
      "2024-02-01",
    );
  });
  it("and day first is the default when nothing tells them apart", async () => {
    expect(await first("03/04/2025, 10:00 - A: x")).toBe("2025-04-03");
    expect(await first("03/04/2025, 10:00 AM - A: x")).toBe("2025-03-04");
  });
});

describe("streaming", () => {
  it("gives the same result however the bytes are cut", async () => {
    const bytes = readFileSync(new URL("ios-fr-crlf.txt", dir));
    const whole = await parseText(bytes.toString("utf8"));
    for (const size of [1, 2, 3, 7, 64]) {
      const chunks: Uint8Array<ArrayBuffer>[] = [];
      for (let i = 0; i < bytes.length; i += size) chunks.push(new Uint8Array(bytes.subarray(i, i + size)));
      const stream: ByteStream = new ReadableStream({
        pull(c) {
          const chunk = chunks.shift();
          if (chunk) c.enqueue(chunk);
          else c.close();
        },
      });
      expect(await parseStream(stream)).toEqual(whole);
    }
  });

  it.each([
    ["not a chat\nat all\n", "unknown-format"],
    ['{"hello": 1}', "unknown-format"],
    ['{"messages": [', "unknown-format"],
    ['{"messages": []}', "empty"],
    ["", "empty"],
  ])("rejects %j as %s", async (text, reason) => {
    await expect(parseText(text)).rejects.toMatchObject({ reason });
  });
});

function zip(files: [string, string, boolean][]): Blob {
  const parts: Buffer[] = [];
  const directory: Buffer[] = [];
  let offset = 0;
  for (const [name, text, deflate] of files) {
    const raw = Buffer.from(text);
    const data = deflate ? deflateRawSync(raw) : raw;
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt16LE(name.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(deflate ? 8 : 0, 10);
    entry.writeUInt32LE(data.length, 20);
    entry.writeUInt32LE(raw.length, 24);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(offset, 42);
    parts.push(head, Buffer.from(name), data);
    directory.push(entry, Buffer.from(name));
    offset += 30 + name.length + data.length;
  }
  const dirBytes = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(dirBytes.length, 12);
  end.writeUInt32LE(offset, 16);
  return new Blob([Buffer.concat([...parts, dirBytes, end])]);
}

describe("zip archives", () => {
  const chat = readFileSync(new URL("ios-en.txt", dir), "utf8");
  it.each([true, false])("finds the chat next to other files (compressed: %s)", async (deflate) => {
    const file = zip([
      ["notes.txt", "x".repeat(9000), false],
      ["_chat.txt", chat, deflate],
    ]);
    expect((await listZip(file)).map((e) => e.name)).toEqual(["notes.txt", "_chat.txt"]);
    const { stream, size } = await openExport(file);
    expect(size).toBe(Buffer.byteLength(chat));
    expect(await parseStream(stream)).toEqual(await parseText(chat));
  });

  it("explains damaged archives and archives without a chat", async () => {
    await expect(openExport(new Blob(["PK\u0003\u0004 broken"]))).rejects.toMatchObject({
      reason: "bad-zip",
    });
    await expect(openExport(zip([["photo.jpg", "x", false]]))).rejects.toMatchObject({
      reason: "unknown-format",
    });
    const damaged = new Uint8Array(await zip([["_chat.txt", chat, true]]).arrayBuffer());
    damaged.fill(255, 45, 80);
    const { stream } = await openExport(new Blob([damaged]));
    await expect(parseStream(stream)).rejects.toBeInstanceOf(ParseError);
  });

  it("does not trust the size a zip declares", async () => {
    const chunk = new Uint8Array(32 * 1024 * 1024).fill(10);
    const stream: ByteStream = new ReadableStream({ pull: (c) => c.enqueue(chunk) });
    await expect(parseStream(stream)).rejects.toBeInstanceOf(ParseError);
  });
});
