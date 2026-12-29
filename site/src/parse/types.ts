export type Kind = "text" | "media" | "system";

export interface Message {
  /** Wall-clock time of the export, stored as if it were UTC so results don't depend on the reader's time zone. */
  t: number;
  author: string;
  text: string;
  kind: Kind;
  /** Only Telegram exports carry ids and explicit replies. */
  id?: number;
  replyTo?: number;
}

export type Format = "whatsapp" | "telegram";

export interface Parsed {
  format: Format;
  messages: Message[];
}

export const MAX_BYTES = 200 * 1024 * 1024;

export type ParseFailure = "too-big" | "unknown-format" | "empty" | "bad-zip";

export class ParseError extends Error {
  readonly reason: ParseFailure;
  constructor(reason: ParseFailure) {
    super(reason);
    this.reason = reason;
    this.name = "ParseError";
  }
}
