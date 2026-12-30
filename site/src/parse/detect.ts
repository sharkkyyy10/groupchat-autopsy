import { isTelegram, parseTelegram } from "./telegram.ts";
import { MAX_BYTES, type Message, type Parsed, ParseError } from "./types.ts";
import { WhatsAppParser } from "./whatsapp.ts";
import { findChat, listZip, openEntry } from "./zip.ts";

/** No message is this long. WhatsApp stops at 65,536 characters. */
const LONGEST_LINE = 4 * 1024 * 1024;

export type ByteStream = ReadableStream<Uint8Array<ArrayBuffer>>;

/** Opens the chat in a dropped file, looking inside zip archives, which is what WhatsApp on iPhone exports. */
export async function openExport(file: Blob): Promise<{ stream: ByteStream; size: number }> {
  const magic = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  if (magic[0] === 0x50 && magic[1] === 0x4b) {
    const entry = findChat(await listZip(file));
    if (!entry) throw new ParseError("unknown-format");
    if (entry.size > MAX_BYTES) throw new ParseError("too-big");
    return { stream: await openEntry(file, entry), size: entry.size };
  }
  if (file.size > MAX_BYTES) throw new ParseError("too-big");
  return { stream: file.stream() as ByteStream, size: file.size };
}

/**
 * Parses a chat from a byte stream. WhatsApp text is read line by line, so only messages are held in memory;
 * a Telegram export is one JSON document and is read whole. The size limit also covers what a zip expands to.
 */
export async function parseStream(
  stream: ByteStream,
  onBytes: (read: number) => void = () => {},
): Promise<Parsed> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  const whatsapp = new WhatsAppParser();
  const json: string[] = [];
  let isJson: boolean | null = null;
  let rest = "";
  let read = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (value) {
        read += value.byteLength;
        if (read > MAX_BYTES) throw new ParseError("too-big");
      }
      const text = decoder.decode(value, { stream: !done });
      if (isJson === null && text.trim()) isJson = /^\s*\{/.test(text);
      if (isJson) json.push(text);
      else {
        rest = feedLines(whatsapp, rest + text);
        // Without line breaks every chunk would be searched again from the start.
        if (rest.length > LONGEST_LINE) throw new ParseError("unknown-format");
        const seen = whatsapp.progress;
        if (seen.lines > 2000 && seen.messages === 0) throw new ParseError("unknown-format");
      }
      onBytes(read);
      if (done) break;
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    if (error instanceof ParseError) throw error;
    // A damaged zip fails inside the decompressor.
    throw new ParseError("bad-zip");
  }
  if (isJson) return finish("telegram", readJson(json));
  if (rest) whatsapp.line(rest);
  if (whatsapp.progress.lines > 0 && whatsapp.progress.messages === 0) throw new ParseError("unknown-format");
  return finish("whatsapp", whatsapp.finish());
}

function feedLines(parser: WhatsAppParser, text: string): string {
  let start = 0;
  for (let end = text.indexOf("\n"); end >= 0; end = text.indexOf("\n", start)) {
    const crlf = end > start && text.charCodeAt(end - 1) === 13;
    parser.line(text.slice(start, crlf ? end - 1 : end), crlf);
    start = end + 1;
  }
  return text.slice(start);
}

function readJson(parts: string[]): Message[] {
  let data: unknown;
  try {
    data = JSON.parse(parts.join(""));
  } catch {
    throw new ParseError("unknown-format");
  }
  if (!isTelegram(data)) throw new ParseError("unknown-format");
  return parseTelegram(data);
}

function finish(format: Parsed["format"], messages: Message[]): Parsed {
  if (!messages.some((m) => m.kind !== "system")) throw new ParseError("empty");
  return { format, messages };
}

export const parseText = (text: string): Promise<Parsed> =>
  parseStream(new Blob([text]).stream() as ByteStream);
