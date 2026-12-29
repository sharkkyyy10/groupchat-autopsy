import { t } from "../i18n.ts";
import { h, link } from "./dom.ts";

export function privacyPage(): HTMLElement {
  const s = t();
  return h(
    "div",
    { class: "wrap page privacy" },
    h("h1", {}, s.privacy.title),
    h("p", { class: "lede" }, s.privacy.intro),
    ...s.privacy.sections.map(([title, items]) =>
      h("section", {}, h("h2", {}, title), h("ul", {}, ...items.map((item) => h("li", {}, item)))),
    ),
    h("p", {}, link("/", s.home)),
  );
}
