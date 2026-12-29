import { vault } from "../consent/room.ts";
import { t } from "../i18n.ts";
import type { ChatSummary } from "../workers/protocol.ts";
import { fill, h, link } from "./dom.ts";
import { intake } from "./intake.ts";
import { session } from "./session.ts";
import { setup } from "./setup.ts";

export function homePage(): HTMLElement {
  const s = t();
  const slot = h("div");
  const start = () => fill(slot, intake({ title: s.dropTitle, demo: true, onChat }));
  const onChat = (chat: ChatSummary) => {
    session.chat = chat;
    const step = setup(chat, start);
    fill(slot, step);
    step.querySelector("h2")?.focus();
  };
  start();
  return h(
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
}
