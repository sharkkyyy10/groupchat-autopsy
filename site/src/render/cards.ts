import { day, decimal, int } from "../format.ts";
import type { Lang, Strings } from "../i18n.ts";
import type { MemberReport, Report } from "../stats/report.ts";
import { assignRoles, type Role, type RoleId } from "../stats/roles.ts";
import { INK, memberColour, PAPER, PASTELS, ROLE_COLOUR } from "./palette.ts";
import { fitText, mono, sans } from "./text.ts";

export const WIDTH = 1080;
export const HEIGHT = 1350;
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export interface Card {
  id: string;
  /** Everything the card says, for screen readers. */
  text: string;
  draw(ctx: Ctx): void;
}

const LEFT = 130;
const INNER = WIDTH - 2 * LEFT;

/** The mortuary tag every card is printed on: clipped corners, a reinforced hole and a loop of string. */
function tag(ctx: Ctx, colour: string, foot: string): void {
  ctx.fillStyle = colour;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.strokeStyle = INK;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(540, 172);
  ctx.bezierCurveTo(470, 70, 500, 30, 420, -20);
  ctx.moveTo(540, 172);
  ctx.bezierCurveTo(600, 90, 620, 40, 600, -20);
  ctx.stroke();
  ctx.beginPath();
  for (const [x, y] of [
    [190, 90],
    [890, 90],
    [1010, 210],
    [1010, 1280],
    [70, 1280],
    [70, 210],
  ] as const)
    ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.stroke();
  for (const [r, fill] of [
    [38, colour],
    [18, INK],
  ] as const) {
    ctx.beginPath();
    ctx.arc(540, 172, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.stroke();
  }
  ctx.fillStyle = INK;
  ctx.fillRect(LEFT, 1172, INNER, 4);
  ctx.font = sans(30);
  ctx.fillText("Groupchat Autopsy", LEFT, 1228);
  ctx.font = mono(23);
  ctx.textAlign = "right";
  ctx.fillText(foot, WIDTH - LEFT, 1228);
  ctx.textAlign = "left";
}

/** One line drawing per role, in a 360 × 360 box around the origin. */
const GLYPH: Record<RoleId, (ctx: Ctx) => void> = {
  spark: (ctx) => {
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const r = i % 2 ? 78 : 172;
      const a = (i * Math.PI) / 12 - Math.PI / 2;
      ctx.lineTo(r * Math.cos(a), r * Math.sin(a));
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  },
  glue: (ctx) => {
    const around = [0, 1, 2, 3, 4].map((i) => (i * 2 * Math.PI) / 5 - Math.PI / 2);
    for (const a of around) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(140 * Math.cos(a), 140 * Math.sin(a));
      ctx.stroke();
    }
    for (const a of around) disc(ctx, 140 * Math.cos(a), 140 * Math.sin(a), 32, PAPER);
    disc(ctx, 0, 0, 66);
  },
  owl: (ctx) => {
    ctx.beginPath();
    ctx.arc(0, 0, 160, 0.35 * Math.PI, 1.75 * Math.PI);
    ctx.arc(56, -34, 118, 1.68 * Math.PI, 0.42 * Math.PI, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    for (const [x, y, r] of [
      [70, -60, 14],
      [128, 10, 9],
      [40, 20, 9],
    ] as const)
      disc(ctx, x, y, r);
  },
  archivist: (ctx) => {
    for (const [angle, fill] of [
      [-0.2, PAPER],
      [0.12, PAPER],
      [0, null],
    ] as const) {
      ctx.save();
      ctx.rotate(angle);
      if (fill) ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.rect(-130, -150, 260, 300);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.rect(-100, -120, 200, 190);
    ctx.fillStyle = PAPER;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-100, 70);
    ctx.lineTo(-30, -30);
    ctx.lineTo(20, 30);
    ctx.lineTo(50, 0);
    ctx.lineTo(100, 70);
    ctx.stroke();
    disc(ctx, 52, -72, 20);
  },
  closer: (ctx) => {
    ctx.beginPath();
    ctx.roundRect(-165, -130, 330, 210, 30);
    ctx.moveTo(-90, 80);
    ctx.lineTo(-110, 150);
    ctx.lineTo(-20, 80);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    disc(ctx, 0, -25, 34, INK);
  },
  ghost: (ctx) => {
    ctx.beginPath();
    ctx.arc(0, -40, 120, Math.PI, 0);
    ctx.lineTo(120, 150);
    for (let i = 0; i < 3; i++) ctx.arc(80 - i * 80, 150, 40, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    disc(ctx, -40, -40, 13, INK);
    disc(ctx, 40, -40, 13, INK);
  },
  hype: (ctx) => {
    ctx.beginPath();
    ctx.moveTo(-160, 160);
    ctx.lineTo(-80, -30);
    ctx.lineTo(30, 80);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    PASTELS.forEach((colour, i) => {
      const a = -1.45 + i * 0.27;
      const r = i % 2 ? 205 : 150;
      ctx.save();
      ctx.translate(-70 + r * Math.cos(a), 60 + r * Math.sin(a));
      ctx.rotate(i);
      ctx.fillStyle = colour;
      ctx.beginPath();
      if (i % 3 === 0) ctx.arc(0, 0, 20, 0, Math.PI * 2);
      else ctx.rect(-20, -12, 40, 24);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
  },
  essayist: (ctx) => {
    ctx.beginPath();
    ctx.rect(-130, -165, 260, 330);
    ctx.fill();
    ctx.stroke();
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.moveTo(-92, -115 + i * 38);
      ctx.lineTo(i === 6 ? 10 : 92, -115 + i * 38);
      ctx.stroke();
    }
  },
};

function disc(ctx: Ctx, x: number, y: number, r: number, fill?: string): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  const before = ctx.fillStyle;
  if (fill) ctx.fillStyle = fill;
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = before;
}

export function buildCards(report: Report, s: Strings, lang: Lang): Card[] {
  const period = `${day(report.from, lang)} – ${day(report.to, lang)}`;
  const cards = [overview(report, s, lang, period)];
  for (const role of assignRoles(report)) cards.push(roleCard(role, report, s, lang, period));
  if (report.jokes.length > 0) cards.push(jokesCard(report, s, lang, period));
  cards.push(nightCard(report, s, lang, period));
  return cards;
}

function overview(report: Report, s: Strings, lang: Lang, period: string): Card {
  const c = s.cards;
  const facts = [
    [int(report.messages, lang), c.messages],
    [int(report.members.length, lang), c.people],
    [int(report.threads, lang), c.threads],
  ] as const;
  return {
    id: "overview",
    text: `${c.overview}. ${facts.map((f) => f.join(" ")).join(", ")}. ${period}.`,
    draw(ctx) {
      tag(ctx, PASTELS[4], period);
      ctx.fillStyle = INK;
      let y = fitText(ctx, c.overview, { x: LEFT, y: 262, width: INNER, max: 92, min: 48, maxLines: 2 });
      drawMap(ctx, report, 540, y + 270, 220);
      y = 1010;
      facts.forEach(([value, label], i) => {
        const x = LEFT + (i * INNER) / 3;
        ctx.fillStyle = INK;
        ctx.font = sans(value.length > 6 ? 54 : 68);
        ctx.fillText(value, x, y + 60);
        ctx.font = mono(25);
        ctx.fillText(label, x, y + 104);
      });
    },
  };
}

/** The reply graph on a circle: line width shows answers, disc size shows messages. */
function drawMap(ctx: Ctx, report: Report, cx: number, cy: number, radius: number): void {
  const top = report.members
    .map((m, i) => ({ m, i }))
    .sort((a, b) => b.m.messages - a.m.messages)
    .slice(0, 16)
    .sort((a, b) => a.i - b.i);
  const place = new Map(
    top.map(({ i }, k) => {
      const a = (k * 2 * Math.PI) / top.length - Math.PI / 2;
      return [i, [cx + radius * 1.45 * Math.cos(a), cy + radius * Math.sin(a)] as const];
    }),
  );
  const heaviest = Math.max(1, ...report.graph.edges.map((e) => e.weight));
  ctx.strokeStyle = INK;
  for (const { a, b, weight } of report.graph.edges) {
    const [p, q] = [place.get(a), place.get(b)];
    if (!p || !q) continue;
    ctx.lineWidth = 1 + (15 * weight) / heaviest;
    ctx.beginPath();
    ctx.moveTo(...p);
    ctx.lineTo(...q);
    ctx.stroke();
  }
  ctx.lineWidth = 5;
  const biggest = Math.max(...top.map(({ m }) => m.messages));
  for (const { m, i } of top) {
    const [x, y] = place.get(i) as readonly [number, number];
    disc(ctx, x, y, 16 + 40 * Math.sqrt(m.messages / biggest), memberColour(i));
  }
}

export const roleValue = (role: Role, s: Strings, lang: Lang): string => {
  const line = s.roles[role.role].line;
  const share = role.role === "spark" || role.role === "owl" || role.role === "archivist";
  if (share) return line(int(role.value * 100, lang));
  return line(
    role.role === "hype" || role.role === "essayist" ? decimal(role.value, lang) : int(role.value, lang),
  );
};

function roleCard(role: Role, report: Report, s: Strings, lang: Lang, period: string): Card {
  const member = report.members[role.who] as MemberReport;
  const { name, why } = s.roles[role.role];
  const value = roleValue(role, s, lang);
  return {
    id: role.role,
    text: `${name}: ${member.name}. ${value} ${why}`,
    draw(ctx) {
      const colour = ROLE_COLOUR[role.role];
      tag(ctx, colour, period);
      ctx.save();
      ctx.translate(540, 445);
      ctx.fillStyle = colour;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 8;
      GLYPH[role.role](ctx);
      ctx.restore();
      ctx.fillStyle = INK;
      const y = fitText(ctx, name, { x: LEFT, y: 680, width: INNER, max: 58, min: 40, maxLines: 1 });
      const below = fitText(ctx, member.name, {
        x: LEFT,
        y: y + 14,
        width: INNER,
        max: 150,
        min: 64,
        maxLines: 2,
      });
      fitText(
        ctx,
        value,
        { x: LEFT, y: Math.max(below + 24, 960), width: INNER, max: 44, min: 32, maxLines: 3, leading: 1.25 },
        (n) => sans(n, 400),
      );
    },
  };
}

function jokesCard(report: Report, s: Strings, lang: Lang, period: string): Card {
  const c = s.cards;
  const jokes = report.jokes.slice(0, 5);
  const laugh = report.stretches[0];
  const laughLine = laugh ? c.laugh(laugh.longest, int(laugh.count, lang)) : "";
  return {
    id: "jokes",
    text: `${c.jokes}: ${jokes.map((j) => `${j.phrase}, ${c.times(int(j.count, lang))}`).join("; ")}. ${laughLine}`,
    draw(ctx) {
      tag(ctx, PASTELS[2], period);
      ctx.fillStyle = INK;
      let y = fitText(ctx, c.jokes, { x: LEFT, y: 262, width: INNER, max: 92, min: 48, maxLines: 2 }) + 34;
      const step = Math.min(138, (1080 - y) / jokes.length);
      for (const joke of jokes) {
        ctx.fillStyle = INK;
        fitText(ctx, joke.phrase, { x: LEFT, y, width: INNER, max: 56, min: 30, maxLines: 1 });
        ctx.font = mono(25);
        ctx.fillText(
          `${c.times(int(joke.count, lang))}, ${c.burst(decimal(joke.burst, lang))}`,
          LEFT,
          y + 88,
        );
        y += step;
      }
      if (laughLine)
        fitText(ctx, laughLine, { x: LEFT, y: 1104, width: INNER, max: 32, min: 22, maxLines: 1 });
    },
  };
}

export const groupHeat = (report: Report): number[] =>
  Array.from({ length: 168 }, (_, slot) =>
    report.members.reduce((sum, m) => sum + (m.heat[slot] as number), 0),
  );

function nightCard(report: Report, s: Strings, lang: Lang, period: string): Card {
  const c = s.cards;
  const heat = groupHeat(report);
  const max = Math.max(1, ...heat);
  const night =
    heat.reduce((sum, n, slot) => (slot % 24 < 5 ? sum + n : sum), 0) / Math.max(1, report.messages);
  const peak = heat.indexOf(Math.max(...heat));
  const nightLine = c.night(int(night * 100, lang));
  const peakLine = c.peak(s.weekdays[Math.floor(peak / 24)] as string, peak % 24);
  return {
    id: "night",
    text: `${c.nightTitle}. ${nightLine} ${peakLine}`,
    draw(ctx) {
      tag(ctx, PASTELS[1], period);
      ctx.fillStyle = INK;
      const y =
        fitText(ctx, c.nightTitle, { x: LEFT, y: 262, width: INNER, max: 92, min: 48, maxLines: 2 }) + 44;
      const x0 = LEFT + 66;
      const w = (WIDTH - LEFT - x0) / 24;
      const rowHeight = 64;
      ctx.font = mono(24);
      ctx.fillText(c.hourAxis, x0, y + 8);
      for (let h = 0; h < 24; h += 6) ctx.fillText(String(h).padStart(2, "0"), x0 + h * w, y + 44);
      heat.forEach((n, slot) => {
        const [d, h] = [Math.floor(slot / 24), slot % 24];
        ctx.fillStyle = h < 5 ? "#40307A" : INK;
        ctx.globalAlpha = 0.05 + 0.95 * Math.sqrt(n / max);
        ctx.fillRect(x0 + h * w + 1.5, y + 60 + d * rowHeight + 1.5, w - 3, rowHeight - 3);
        ctx.globalAlpha = 1;
      });
      ctx.fillStyle = INK;
      ctx.font = mono(24);
      s.weekdaysShort.forEach((name, d) => {
        ctx.fillText(name, LEFT, y + 60 + d * rowHeight + 40);
      });
      const under = y + 60 + 7 * rowHeight + 20;
      ctx.font = mono(21);
      ctx.fillText(c.scale(int(max, lang)), x0, under + 14);
      const next = fitText(ctx, nightLine, {
        x: LEFT,
        y: under + 44,
        width: INNER,
        max: 40,
        min: 28,
        maxLines: 2,
        leading: 1.2,
      });
      fitText(
        ctx,
        peakLine,
        { x: LEFT, y: next + 6, width: INNER, max: 32, min: 24, maxLines: 2, leading: 1.2 },
        (n) => sans(n, 400),
      );
    },
  };
}
