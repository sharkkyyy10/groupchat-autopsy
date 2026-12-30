import { classify, cleanName, isSentenceStart, stripMarks } from "./normalize.ts";
import { type Message, plausibleYear } from "./types.ts";

const DATE = "(\\d{1,4})[/.\\-](\\d{1,2})[/.\\-](\\d{1,4})";
const TIME = "(\\d{1,2})[:.](\\d{2})(?:[:.](\\d{2}))?(?:\\s?([ap])\\.?\\s?m\\.?)?";
const BETWEEN = "(?:,|\\sà|\\sum|\\salle|\\sa las|\\sàs)?\\s";
const BRACKETED = new RegExp(`^\\[${DATE}${BETWEEN}${TIME}\\]\\s(.*)$`, "isu");
const DASHED = new RegExp(`^${DATE}${BETWEEN}${TIME}\\s[-–]\\s(.*)$`, "isu");
const LEADING = /^[\u200e\u200f\u202a-\u202c\ufeff]+/;

interface Stamp {
  /** The three date fields as written; which one is the day is only known once the whole file has been read. */
  a: number;
  b: number;
  c: number;
  /** Milliseconds since midnight. */
  ms: number;
}

export type DayOrder = "dmy" | "mdy" | "ymd";

const year = (y: number): number => (y < 100 ? 2000 + y : y);

function toTime(s: Stamp, order: DayOrder): number {
  if (order === "ymd") return Date.UTC(year(s.a), s.b - 1, s.c) + s.ms;
  return order === "dmy"
    ? Date.UTC(year(s.c), s.b - 1, s.a) + s.ms
    : Date.UTC(year(s.c), s.a - 1, s.b) + s.ms;
}

/**
 * Decides which field is the day. A value above 12 settles it. Without one, both readings are possible, so the one in
 * which time runs backwards less often wins; day first breaks a tie, unless the clock says AM/PM.
 */
class OrderVote {
  private firstMax = 0;
  private secondMax = 0;
  private iso = false;
  private twelveHour = false;
  private back = { dmy: 0, mdy: 0 };
  private last = { dmy: -Infinity, mdy: -Infinity };

  add(s: Stamp, twelveHour: boolean): void {
    if (s.a > 31) this.iso = true;
    this.firstMax = Math.max(this.firstMax, s.a);
    this.secondMax = Math.max(this.secondMax, s.b);
    this.twelveHour ||= twelveHour;
    for (const order of ["dmy", "mdy"] as const) {
      const t = toTime(s, order);
      if (t < this.last[order]) this.back[order]++;
      this.last[order] = t;
    }
  }

  result(): DayOrder {
    if (this.iso) return "ymd";
    if (this.firstMax > 12) return "dmy";
    if (this.secondMax > 12) return "mdy";
    if (this.back.dmy !== this.back.mdy) return this.back.dmy < this.back.mdy ? "dmy" : "mdy";
    return this.twelveHour ? "mdy" : "dmy";
  }
}

/** Reads a WhatsApp text export line by line. Feed it lines, then call `finish`. */
export class WhatsAppParser {
  private readonly messages: Message[] = [];
  private readonly stamps: Stamp[] = [];
  private readonly names = new Map<string, string>();
  private readonly vote = new OrderVote();
  private lines = 0;
  /** Raw text of the message being read, kept until the next header because messages can span lines. */
  private open: { author: string; parts: string[] } | null = null;
  /** How the previous line ended, and how many headers followed each kind of line end. */
  private afterCrlf = true;
  private headers = { crlf: 0, lf: 0 };
  /** Headers behind a bare line feed: their place in `messages`, and the line as written. */
  private readonly suspects = new Map<number, string>();

  /** `crlf` says how the line ended. */
  line(raw: string, crlf = false): void {
    const typed = !this.afterCrlf;
    this.afterCrlf = crlf;
    this.lines++;
    const line = raw.replace(LEADING, "");
    const first = line.charCodeAt(0);
    // Cheap test before the regular expressions: headers start with "[" or a digit.
    const match = first === 91 ? BRACKETED.exec(line) : first >= 48 && first <= 57 ? DASHED.exec(line) : null;
    const stamp = match && readStamp(match);
    if (!match || !stamp) {
      this.open?.parts.push(raw);
      return;
    }
    this.close();
    if (typed) {
      this.headers.lf++;
      this.suspects.set(this.messages.length, raw);
    } else this.headers.crlf++;
    this.vote.add(stamp, match[7] !== undefined);
    this.stamps.push(stamp);
    const rest = match[8] ?? "";
    const split = rest.indexOf(": ");
    const colonEnd = split < 0 && rest.endsWith(":") ? rest.length - 1 : split;
    const candidate = colonEnd < 0 ? "" : rest.slice(0, colonEnd);
    if (colonEnd < 0 || isSentenceStart(stripMarks(candidate))) {
      this.messages.push({ t: 0, author: "", text: stripMarks(rest).trim(), kind: "system" });
      return;
    }
    this.open = { author: this.intern(candidate), parts: [rest.slice(colonEnd + 2)] };
  }

  /** Lines seen and messages found so far, used to tell a chat from any other text file. */
  get progress(): { lines: number; messages: number } {
    return { lines: this.lines, messages: this.stamps.length };
  }

  finish(): Message[] {
    this.close();
    const order = this.vote.result();
    this.messages.forEach((m, i) => {
      m.t = toTime(this.stamps[i] as Stamp, order);
    });
    return this.rejoin();
  }

  /**
   * iPhones end every line of an export with CR LF. A header behind a bare line feed was then typed into a message, for
   * example to make it look as if somebody else had written it, and belongs to that message. When such headers are
   * common, the file only has mixed line ends and nothing is changed.
   */
  private rejoin(): Message[] {
    const { crlf, lf } = this.headers;
    if (lf === 0 || lf * 5 > crlf) return this.messages;
    const kept: Message[] = [];
    this.messages.forEach((m, i) => {
      const header = this.suspects.get(i);
      const before = kept[kept.length - 1];
      if (header === undefined || !before) {
        kept.push(m);
        return;
      }
      const rest = m.text.indexOf("\n");
      if (before.kind === "text")
        before.text += `\n${stripMarks(header).trim()}${rest < 0 ? "" : m.text.slice(rest)}`;
    });
    return kept;
  }

  private close(): void {
    if (!this.open) return;
    const { author, parts } = this.open;
    const { kind, text } = classify(parts.length === 1 ? (parts[0] as string) : parts.join("\n"));
    this.messages.push({ t: 0, author, text, kind });
    this.open = null;
  }

  private intern(raw: string): string {
    const known = this.names.get(raw);
    if (known !== undefined) return known;
    const name = cleanName(raw);
    this.names.set(raw, name);
    return name;
  }
}

function readStamp(m: RegExpExecArray): Stamp | null {
  const [a, b, c, hour, minute] = [m[1], m[2], m[3], m[4], m[5]].map(Number) as [
    number,
    number,
    number,
    number,
    number,
  ];
  const second = Number(m[6] ?? 0);
  const half = m[7]?.toLowerCase();
  const h = half === undefined ? hour : (hour % 12) + (half === "p" ? 12 : 0);
  if (h > 23 || minute > 59 || second > 59 || a < 1 || b < 1 || c < 1 || (a > 12 && a <= 31 && b > 12))
    return null;
  if (!plausibleYear(year(a > 31 ? a : c))) return null;
  return { a, b, c, ms: ((h * 60 + minute) * 60 + second) * 1000 };
}
