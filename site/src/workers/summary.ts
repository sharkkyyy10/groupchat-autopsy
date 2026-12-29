import type { Parsed } from "../parse/types.ts";
import { compareNames } from "../stats/order.ts";
import type { ChatSummary } from "./protocol.ts";

export function summarize({ format, messages }: Parsed): ChatSummary {
  const counts = new Map<string, number>();
  let from = Infinity;
  let to = -Infinity;
  let total = 0;
  for (const m of messages) {
    if (m.kind === "system") continue;
    total++;
    counts.set(m.author, (counts.get(m.author) ?? 0) + 1);
    if (m.t < from) from = m.t;
    if (m.t > to) to = m.t;
  }
  const members = [...counts]
    .map(([name, count]) => ({ name, messages: count }))
    .sort((a, b) => compareNames(a.name, b.name));
  return { format, messages: total, from, to, members };
}
