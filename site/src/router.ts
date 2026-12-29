import { t } from "./i18n.ts";
import { h, link } from "./ui/dom.ts";
import { homePage } from "./ui/home.ts";

type Page = () => HTMLElement;
const pages: Record<string, Page> = { "/": homePage };

function mark(): SVGSVGElement {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 32 32");
  svg.setAttribute("width", "28");
  svg.setAttribute("height", "28");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS(NS, "image");
  use.setAttribute("href", "/favicon.svg");
  use.setAttribute("width", "32");
  use.setAttribute("height", "32");
  svg.append(use);
  return svg;
}

function missing(): HTMLElement {
  return h("div", { class: "wrap stack" }, h("h1", {}, t().notFound), h("p", {}, link("/", t().home)));
}

export function start(app: HTMLElement): void {
  const page = pages[location.pathname.replace(/\/+$/, "") || "/"] ?? missing;
  const s = t();
  app.replaceChildren(
    h("a", { class: "skip", href: "#main" }, s.skip),
    h(
      "header",
      { class: "wrap bar" },
      h("a", { class: "mark", href: "/" }, mark(), "Groupchat Autopsy"),
      h(
        "nav",
        { "aria-label": s.navLabel },
        link("https://github.com/sharkkyyy10/groupchat-autopsy", s.source),
      ),
    ),
    h("main", { id: "main", tabindex: "-1" }, page()),
    h("footer", { class: "wrap foot" }, h("p", {}, s.footer)),
  );
}
