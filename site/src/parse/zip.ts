import { ParseError } from "./types.ts";

export interface ZipEntry {
  name: string;
  method: number;
  compressed: number;
  size: number;
  offset: number;
}

const view = async (blob: Blob, start: number, end: number): Promise<DataView<ArrayBuffer>> =>
  new DataView(await blob.slice(start, end).arrayBuffer());

/** Lists a zip archive's files from its central directory. Zip64 is not needed for exports of this size. */
export async function listZip(blob: Blob): Promise<ZipEntry[]> {
  const tail = await view(blob, Math.max(0, blob.size - 65_557), blob.size);
  let end = tail.byteLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new ParseError("bad-zip");
  const count = tail.getUint16(end + 10, true);
  const size = tail.getUint32(end + 12, true);
  const start = tail.getUint32(end + 16, true);
  const dir = await view(blob, start, start + size);
  const entries: ZipEntry[] = [];
  let p = 0;
  for (let i = 0; i < count; i++) {
    if (p + 46 > dir.byteLength || dir.getUint32(p, true) !== 0x02014b50) throw new ParseError("bad-zip");
    const nameLength = dir.getUint16(p + 28, true);
    entries.push({
      name: new TextDecoder().decode(
        new Uint8Array(dir.buffer, p + 46, Math.min(nameLength, dir.byteLength - p - 46)),
      ),
      method: dir.getUint16(p + 10, true),
      compressed: dir.getUint32(p + 20, true),
      size: dir.getUint32(p + 24, true),
      offset: dir.getUint32(p + 42, true),
    });
    p += 46 + nameLength + dir.getUint16(p + 30, true) + dir.getUint16(p + 32, true);
  }
  return entries;
}

/** The chat inside an export archive: `_chat.txt`, `WhatsApp Chat with X.txt` or `result.json`. */
export function findChat(entries: ZipEntry[]): ZipEntry | undefined {
  const candidates = entries.filter((e) => !e.name.startsWith("__MACOSX") && /\.(txt|json)$/i.test(e.name));
  const known = candidates.find((e) => /(^|\/)(_chat\.txt|result\.json|whatsapp[^/]*\.txt)$/i.test(e.name));
  return known ?? candidates.sort((a, b) => b.size - a.size)[0];
}

export async function openEntry(
  blob: Blob,
  entry: ZipEntry,
): Promise<ReadableStream<Uint8Array<ArrayBuffer>>> {
  const head = await view(blob, entry.offset, entry.offset + 30);
  if (head.byteLength < 30 || head.getUint32(0, true) !== 0x04034b50) throw new ParseError("bad-zip");
  const start = entry.offset + 30 + head.getUint16(26, true) + head.getUint16(28, true);
  const body = blob.slice(start, start + entry.compressed).stream() as ReadableStream<
    Uint8Array<ArrayBuffer>
  >;
  if (entry.method === 0) return body;
  if (entry.method !== 8) throw new ParseError("bad-zip");
  return body.pipeThrough(new DecompressionStream("deflate-raw"));
}
