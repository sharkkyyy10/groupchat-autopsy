import { t } from "../i18n.ts";
import { h } from "./dom.ts";

export function homePage(): HTMLElement {
  const s = t();
  return h(
    "div",
    { class: "wrap hero" },
    h("div", { class: "stack" }, h("h1", {}, s.tagline), h("p", { class: "lede" }, s.intro)),
  );
}
