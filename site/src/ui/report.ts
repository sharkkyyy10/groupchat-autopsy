import { lang } from "../i18n.ts";
import { phrase, pickInsights } from "../stats/insights.ts";
import type { Report } from "../stats/report.ts";
import { h } from "./dom.ts";

export function reportView(report: Report): HTMLElement {
  return h(
    "div",
    { class: "report" },
    h("ul", {}, ...pickInsights(report).map((i) => h("li", {}, phrase(i, report, lang())))),
  );
}
