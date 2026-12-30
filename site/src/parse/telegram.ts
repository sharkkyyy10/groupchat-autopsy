import { cleanName } from "./normalize.ts";
import { type Message, plausibleYear } from "./types.ts";

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);

/** Telegram writes text as a string, or as a list of strings and formatted pieces. */
function flatten(text: unknown): string {
  if (typeof text === "string") return text;
  if (!Array.isArray(text)) return "";
  return text
    .map((part) =>
      typeof part === "string" ? part : isObject(part) && typeof part.text === "string" ? part.text : "",
    )
    .join("");
}

function readDate(value: unknown): number | null {
  const m = typeof value === "string" && /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)/.exec(value);
  if (!m) return null;
  const [y, mo, d, h, mi, s] = m.slice(1).map(Number) as [number, number, number, number, number, number];
  if (!plausibleYear(y)) return null;
  return Date.UTC(y, mo - 1, d, h, mi, s);
}

const MEDIA_KEYS = [
  "media_type",
  "photo",
  "file",
  "sticker_emoji",
  "contact_information",
  "location_information",
];

export const isTelegram = (data: unknown): data is { messages: unknown[] } =>
  isObject(data) && Array.isArray(data.messages);

/** Reads the `messages` list of a Telegram Desktop JSON export. */
export function parseTelegram(data: { messages: unknown[] }): Message[] {
  const names = new Map<string, string>();
  const out: Message[] = [];
  for (const entry of data.messages) {
    if (!isObject(entry)) continue;
    const t = readDate(entry.date);
    if (t === null) continue;
    const service = entry.type === "service";
    const raw = service ? entry.actor : entry.from;
    // Deleted accounts have no name; their id keeps them apart.
    const fallback = service
      ? ""
      : `Deleted account ${String(entry.from_id ?? "").replace(/\D/g, "")}`.trim();
    const label = typeof raw === "string" && raw.trim() ? raw : fallback;
    let author = names.get(label);
    if (author === undefined) {
      author = cleanName(label);
      names.set(label, author);
    }
    const text = flatten(entry.text).trim();
    const message: Message = service
      ? { t, author, text: typeof entry.action === "string" ? entry.action : "", kind: "system" }
      : { t, author, text, kind: text === "" || MEDIA_KEYS.some((k) => k in entry) ? "media" : "text" };
    if (typeof entry.id === "number") message.id = entry.id;
    if (typeof entry.reply_to_message_id === "number") message.replyTo = entry.reply_to_message_id;
    out.push(message);
  }
  return out;
}
