/** Dates in messages are wall-clock times stored as UTC, so they are also printed as UTC. */
export const day = (t: number, lang: string): string =>
  new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
    t,
  );

export const int = (n: number, lang: string): string =>
  new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(n);

export const decimal = (n: number, lang: string): string =>
  new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(n);

export const time = (t: number): string => new Date(t).toISOString().slice(11, 16);
