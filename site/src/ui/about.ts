import { t } from "../i18n.ts";
import { h, link } from "./dom.ts";

/** The lower half of the home page: how it works, its limits, and earlier work. */
export function about(): HTMLElement {
  const s = t();
  return h(
    "div",
    { class: "wrap about" },
    h(
      "section",
      { id: "how", "aria-labelledby": "how-title" },
      h("h2", { id: "how-title" }, s.how.title),
      h(
        "ol",
        { class: "steps" },
        ...s.how.steps.map(([title, text]) => h("li", {}, h("h3", {}, title), h("p", {}, text))),
      ),
    ),
    h(
      "div",
      { class: "pair" },
      h(
        "section",
        { "aria-labelledby": "limits-title" },
        h("h2", { id: "limits-title" }, s.limits.title),
        h("ul", {}, ...s.limits.items.map((item) => h("li", {}, item))),
      ),
      h(
        "section",
        { "aria-labelledby": "prior-title" },
        h("h2", { id: "prior-title" }, s.prior.title),
        h(
          "ul",
          {},
          ...s.prior.items.map(([before, name, url, after]) => h("li", {}, before, link(url, name), after)),
        ),
        h("p", {}, s.prior.novelty),
      ),
    ),
  );
}
