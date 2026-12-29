import type { Format, ParseFailure } from "../parse/types.ts";
import type { Choices } from "../stats/chat.ts";
import type { Analysis } from "../stats/report.ts";

export interface MemberCount {
  name: string;
  messages: number;
}

/** What the page may know about a chat before the group has agreed: who is in it, and how big it is. */
export interface ChatSummary {
  format: Format;
  messages: number;
  from: number;
  to: number;
  members: MemberCount[];
}

export interface Operations {
  load: { input: { file: Blob }; output: ChatSummary };
  /** Encrypts the loaded export into IndexedDB. */
  save: { input: { key: Uint8Array<ArrayBuffer> }; output: null };
  /** Loads the export saved earlier, or null when there is none this key can open. */
  restore: { input: { key: Uint8Array<ArrayBuffer> }; output: ChatSummary | null };
  forget: { input: null; output: null };
  /** The chat's salted signature for the proof of shared history, or null when the chat is too short. */
  sign: { input: { salt: string }; output: number[] | null };
  analyze: { input: { choices: Choices; me: string | null }; output: Analysis };
}
export type Op = keyof Operations;

export type Request = { [K in Op]: { id: number; op: K; input: Operations[K]["input"] } }[Op];
export type Reply =
  | { id: number; progress: number }
  | { id: number; value: Operations[Op]["output"] }
  | { id: number; error: ParseFailure | "internal" };
