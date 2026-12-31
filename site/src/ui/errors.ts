import { RoomError } from "../consent/client.ts";
import { t } from "../i18n.ts";
import { AnalystError } from "../workers/client.ts";

/** The chat has too few different messages to tell members from strangers. */
export class TooShort extends Error {}

/** Says in the visitor's language what went wrong, whether with the file, the chat or the room. */
export function explain(error: unknown): string {
  const s = t();
  if (error instanceof TooShort) return s.tooShort;
  if (error instanceof RoomError) return s.roomErrors[error.reason];
  return s.errors[error instanceof AnalystError ? error.reason : "internal"];
}
