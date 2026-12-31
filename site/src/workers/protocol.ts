import type { Seal } from "../consent/seal.ts";
import type { Finding } from "../consent/witness.ts";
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
  /** Drops the loaded chat and the saved copy. */
  forget: { input: null; output: null };
  /** The chat's salted signature for the proof of shared history, or null when the chat is too short. */
  sign: { input: { salt: string }; output: number[] | null };
  /** Whether the loaded chat is the one with this signature. */
  matches: { input: { salt: string; signature: number[] }; output: boolean };
  /** One sketch per member, so each of them can check the uploader's copy of their messages. */
  witness: { input: { salt: string; names: string[] }; output: string[] };
  /** Compares the loaded export with the uploader's sketch of one member. */
  examine: { input: { salt: string; name: string; sealed: string }; output: Finding | null };
  /** Looks for answers in a newer export of the same chat, or null when it is another chat. The loaded one stays. */
  seals: {
    input: { file: Blob; salt: string; signature: number[] | null; book: Map<string, Omit<Seal, "t">> };
    output: Seal[] | null;
  };
  analyze: { input: { choices: Choices; me: string | null }; output: Analysis };
}
export type Op = keyof Operations;

export type Request = { [K in Op]: { id: number; op: K; input: Operations[K]["input"] } }[Op];
export type Reply =
  | { id: number; progress: number }
  | { id: number; value: Operations[Op]["output"] }
  | { id: number; error: ParseFailure | "internal" };
