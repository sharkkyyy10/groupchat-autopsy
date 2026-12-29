import type { Format, ParseFailure } from "../parse/types.ts";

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
}
export type Op = keyof Operations;

export type Request = { [K in Op]: { id: number; op: K; input: Operations[K]["input"] } }[Op];
export type Reply =
  | { id: number; progress: number }
  | { id: number; value: Operations[Op]["output"] }
  | { id: number; error: ParseFailure | "internal" };
