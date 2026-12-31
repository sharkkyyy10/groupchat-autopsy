import { lang, setLang, t } from "./i18n.ts";
import { h, link } from "./ui/dom.ts";
import { homePage } from "./ui/home.ts";
import { joinPage } from "./ui/join.ts";
import { privacyPage } from "./ui/privacy.ts";
import { roomPage } from "./ui/room.ts";

/** A page gets a signal that aborts when the visitor leaves it, to stop timers and listeners. */
export type Page = (leaving: AbortSignal) => HTMLElement;
const pages: Record<string, Page> = {
  "/": homePage,
  "/room": roomPage,
  "/join": joinPage,
  "/privacy": privacyPage,
};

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

const main = h("main", { id: "main", tabindex: "-1" });
let leave = new AbortController();
let shown = "";

/** Draws the current page again from scratch. */
export function refresh(): void {
  leave.abort();
  leave = new AbortController();
  shown = location.pathname;
  const page = pages[location.pathname.replace(/\/+$/, "") || "/"] ?? missing;
  main.replaceChildren(page(leave.signal));
}

/** Shows another page without reloading, which keeps the chat in memory. */
export function go(path: string): void {
  history.pushState(null, "", path);
  refresh();
  scrollTo(0, 0);
  main.focus();
}

/** Links to a section of the page fire this event too. They must not wipe a form or a chat that is already open. */
const navigated = () => {
  if (location.pathname !== shown) refresh();
};

export function start(app: HTMLElement): void {
  const s = t();
  document.documentElement.lang = lang();
  const other = lang() === "fr" ? "en" : "fr";
  const language = h("button", { type: "button", class: "plain", lang: other }, s.language);
  language.addEventListener("click", () => {
    setLang(other);
    start(app);
  });
  const skip = h("a", { class: "skip", href: "#main" }, s.skip);
  // An invite sits after the "#", so following this link would replace it.
  skip.addEventListener("click", (event) => {
    event.preventDefault();
    main.focus();
    main.scrollIntoView();
  });
  app.replaceChildren(
    skip,
    h(
      "header",
      { class: "wrap bar" },
      h("a", { class: "mark", href: "/" }, mark(), "Groupchat Autopsy"),
      h(
        "nav",
        { "aria-label": s.navLabel },
        link("/#how", s.how.title),
        link("/privacy", s.privacyLink),
        link("https://github.com/sharkkyyy10/groupchat-autopsy", s.source),
        language,
      ),
    ),
    main,
    h("footer", { class: "wrap foot" }, h("p", {}, s.footer)),
  );
  addEventListener("popstate", navigated);
  refresh();
  // The page is built by script, so the browser could not jump to the section by itself.
  if (/^#[\w-]+$/.test(location.hash)) document.querySelector(location.hash)?.scrollIntoView();
}
