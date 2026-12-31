import { vault } from "../consent/room.ts";
import { t } from "../i18n.ts";
import type { Page } from "../router.ts";
import { Analyst } from "../workers/client.ts";
import type { ChatSummary } from "../workers/protocol.ts";
import { about } from "./about.ts";
import { fill, h, link } from "./dom.ts";
import { fetchDemo, intake } from "./intake.ts";
import { session } from "./session.ts";
import { setup } from "./setup.ts";
import { solarFigure } from "./solar.ts";

/** The figure under the fold: the demo chat, read and measured in this browser like any other. */
function demoFigure(leaving: AbortSignal): HTMLElement {
  const s = t();
  const slot = h("div", { class: "sky-slot" });
  const section = h(
    "section",
    { class: "wrap demo stack", "aria-labelledby": "demo-title" },
    h("h2", { id: "demo-title" }, s.demoTitle),
    slot,
  );
  const analyst = new Analyst();
  void (async () => {
    await analyst.run("load", { file: await fetchDemo() });
    const { report } = await analyst.run("analyze", { choices: { out: [], hidden: {} }, me: null });
    if (!leaving.aborted) slot.replaceWith(solarFigure(report, { source: s.demoSource, leaving }));
  })()
    .catch(() => section.remove())
    .finally(() => analyst.close());
  return section;
}

export const homePage: Page = (leaving) => {
  const s = t();
  const slot = h("div");
  const start = () => fill(slot, intake({ title: s.dropTitle, demo: true, onChat }));
  const onChat = (chat: ChatSummary) => {
    const step = setup(chat, start);
    fill(slot, step);
    step.querySelector("h2")?.focus();
  };
  // After a change of language the chat is still loaded.
  if (session.chat && !vault.ticket()) fill(slot, setup(session.chat, start));
  else start();
  const hero = h(
    "div",
    { class: "wrap hero" },
    h(
      "div",
      { class: "stack" },
      h("h1", {}, s.tagline),
      h("p", { class: "lede" }, s.intro),
      vault.ticket() && h("p", { class: "note" }, link("/room", s.returnToRoom)),
    ),
    slot,
  );
  return h("div", {}, hero, demoFigure(leaving), about());
};
