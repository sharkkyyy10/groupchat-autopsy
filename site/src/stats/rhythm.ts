import type { Chat } from "./chat.ts";

export interface Rhythm {
  /** 7 × 24 message counts, Monday first: `heat[weekday * 24 + hour]`. */
  heat: number[];
  /** Share of messages written from 00:00 to 04:59. */
  owl: number;
  /** Longest run of consecutive days with at least one message. */
  streak: number;
  /** The hour that splits this member's day in half, counted from 05:00 so a night does not wrap around. */
  medianHour: number;
}

const DAY = 86_400_000;

export function rhythm(chat: Chat): Rhythm[] {
  const rows = chat.members.map(() => ({
    heat: new Array<number>(168).fill(0),
    streak: 0,
    run: 0,
    day: -Infinity,
  }));
  for (const e of chat.entries) {
    const row = rows[e.who] as (typeof rows)[number];
    const day = Math.floor(e.t / DAY);
    // Day 0 of the epoch was a Thursday, which is index 3 when Monday is 0.
    const slot = ((day + 3) % 7) * 24 + Math.floor((e.t - day * DAY) / 3_600_000);
    row.heat[slot] = (row.heat[slot] as number) + 1;
    if (day !== row.day) {
      row.run = day === row.day + 1 ? row.run + 1 : 1;
      row.streak = Math.max(row.streak, row.run);
      row.day = day;
    }
  }
  return rows.map(({ heat, streak }) => {
    const hours = Array.from({ length: 24 }, (_, hour) =>
      heat.reduce((sum, n, slot) => (slot % 24 === hour ? sum + n : sum), 0),
    );
    const total = hours.reduce((a, b) => a + b, 0);
    let seen = 0;
    let medianHour = 12;
    for (let i = 0; i < 24; i++) {
      const hour = (i + 5) % 24;
      seen += hours[hour] as number;
      if (seen * 2 >= total) {
        medianHour = hour;
        break;
      }
    }
    return {
      heat,
      owl: hours.slice(0, 5).reduce((a, b) => a + b, 0) / Math.max(1, total),
      streak,
      medianHour,
    };
  });
}
