import { t } from "../i18n.ts";
import { Analyst } from "../workers/client.ts";
import { h } from "./dom.ts";
import { intake } from "./intake.ts";

export function homePage(): HTMLElement {
  const s = t();
  const analyst = new Analyst();
  return h(
    "div",
    { class: "wrap hero" },
    h("div", { class: "stack" }, h("h1", {}, s.tagline), h("p", { class: "lede" }, s.intro)),
    intake(analyst, { title: s.dropTitle, demo: true, onChat: () => {} }),
  );
}
