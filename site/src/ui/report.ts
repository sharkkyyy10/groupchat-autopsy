import { decimal, int } from "../format.ts";
import { lang, t } from "../i18n.ts";
import { buildCards, type Card, HEIGHT, WIDTH } from "../render/cards.ts";
import { memberColour } from "../render/palette.ts";
import { canShare, download, loadFonts, toPng } from "../render/png.ts";
import type { FadingBond } from "../stats/drift.ts";
import { phrase, pickInsights } from "../stats/insights.ts";
import type { MemberReport, Report } from "../stats/report.ts";
import { h } from "./dom.ts";
import { reunion } from "./reunion.ts";
import { solarFigure, sourceNote } from "./solar.ts";

export function reportView(
  report: Report,
  { leaving, fading, me }: { leaving: AbortSignal; fading: FadingBond[]; me: string | null },
): HTMLElement {
  const s = t();
  const own = { me: report.members.findIndex((m) => m.name === me), to: fading.map((b) => b.who) };
  return h(
    "div",
    { class: "report stack" },
    h("h1", {}, s.report.title(report.members.length)),
    solarFigure(report, { source: sourceNote(report), leaving, fading: own }),
    findings(report),
    fading.length > 0 && reunion(fading),
    cards(report),
    numbers(report),
  );
}

function findings(report: Report): HTMLElement {
  const insights = pickInsights(report);
  return h(
    "section",
    { "aria-labelledby": "findings" },
    h("h2", { id: "findings" }, t().report.findings),
    h(
      "div",
      { class: "findings" },
      ...report.members.map((m, who) =>
        h(
          "article",
          { class: "finding", style: `--chip:${memberColour(who)}` },
          h("h3", {}, m.name),
          m.shielded && h("p", { class: "soft" }, t().report.shielded),
          ...insights
            .filter((i) => i.who === who)
            .map((i) => h("p", { class: i.tone }, phrase(i, report, lang()))),
        ),
      ),
    ),
  );
}

function cards(report: Report): HTMLElement {
  const s = t();
  const list = buildCards(report, s, lang());
  const canvases = list.map((card) =>
    h("canvas", { width: WIDTH, height: HEIGHT, role: "img", "aria-label": card.text }),
  );
  const paint = () =>
    list.forEach((card, i) => {
      card.draw((canvases[i] as HTMLCanvasElement).getContext("2d") as CanvasRenderingContext2D);
    });
  void loadFonts(list.map((c) => c.text).join("")).then(paint);

  const actions = (card: Card) => {
    const title = card.text.split(/[:.]/)[0] as string;
    const save = h("button", { type: "button", "aria-label": `${s.report.save}: ${title}` }, s.report.save);
    save.addEventListener("click", async () => download(await toPng(card)));
    const share = h("button", { type: "button", "aria-label": `${s.share}: ${title}` }, s.share);
    share.addEventListener("click", async () => {
      const file = await toPng(card);
      if (canShare(file)) await navigator.share({ files: [file] }).catch(() => {});
      else download(file);
    });
    const shares = "share" in navigator && canShare(new File([""], "x.png", { type: "image/png" }));
    return h("div", { class: "row" }, save, shares && share);
  };
  return h(
    "section",
    { "aria-labelledby": "cards" },
    h("h2", { id: "cards" }, s.report.cards),
    h("p", {}, s.report.cardsText),
    h("div", { class: "cards" }, ...list.map((card, i) => h("figure", {}, canvases[i], actions(card)))),
  );
}

function numbers(report: Report): HTMLElement {
  const s = t();
  const l = lang();
  const ranked = report.members.map((m, i) => ({ m, i })).sort((a, b) => b.m.messages - a.m.messages);
  const most = ranked[0]?.m.messages ?? 1;
  const name = (i: number) => (report.members[i] as MemberReport).name;
  const pairs = [...report.pairs].sort((a, b) => b.count - a.count).slice(0, 10);
  return h(
    "section",
    { "aria-labelledby": "numbers" },
    h("h2", { id: "numbers" }, s.report.numbers),
    h(
      "div",
      { class: "tables" },
      h(
        "table",
        { class: "bars" },
        h("caption", {}, s.report.volume),
        h(
          "thead",
          {},
          h(
            "tr",
            {},
            h("th", { scope: "col" }, s.report.member),
            h("th", { scope: "col" }, s.report.messagesAxis),
          ),
        ),
        h(
          "tbody",
          {},
          ...ranked.map(({ m, i }) =>
            h(
              "tr",
              {},
              h("th", { scope: "row" }, m.name),
              h(
                "td",
                {},
                h("span", {
                  class: "bar-fill",
                  style: `--w:${(100 * m.messages) / most}%;--chip:${memberColour(i)}`,
                }),
                h("span", { class: "value" }, int(m.messages, l)),
              ),
            ),
          ),
        ),
      ),
      h(
        "table",
        {},
        h("caption", {}, s.report.replies),
        h(
          "thead",
          {},
          h(
            "tr",
            {},
            h("th", { scope: "col" }, s.report.pair),
            h("th", { scope: "col" }, s.report.answers),
            h("th", { scope: "col" }, s.report.minutes),
          ),
        ),
        h(
          "tbody",
          {},
          ...pairs.map((p) =>
            h(
              "tr",
              {},
              h("th", { scope: "row" }, `${name(p.from)} → ${name(p.to)}`),
              h("td", {}, int(p.count, l)),
              h("td", {}, p.medianMinutes === null ? "–" : decimal(p.medianMinutes, l)),
            ),
          ),
        ),
      ),
    ),
    h("p", { class: "small soft" }, sourceNote(report), " ", s.report.repliesNote),
  );
}
