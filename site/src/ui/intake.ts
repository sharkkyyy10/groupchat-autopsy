import { day, int } from "../format.ts";
import { lang, t } from "../i18n.ts";
import type { ParseFailure } from "../parse/types.ts";
import { AnalystError } from "../workers/client.ts";
import type { ChatSummary } from "../workers/protocol.ts";
import { fill, h } from "./dom.ts";
import { session } from "./session.ts";

export const DEMO_URL = "/samples/demo-chat.txt";

export function describeChat(chat: ChatSummary): string {
  const l = lang();
  return t().chatFound(int(chat.messages, l), chat.members.length, day(chat.from, l), day(chat.to, l));
}

export function explain(error: unknown): string {
  const reason: ParseFailure | "internal" = error instanceof AnalystError ? error.reason : "internal";
  return t().errors[reason];
}

/**
 * The tag you drop an export on. `onChat` gets the summary once the worker has read the file; the messages stay in
 * the worker.
 */
export function intake(options: {
  title: string;
  demo: boolean;
  onChat: (chat: ChatSummary, file: Blob, demo: boolean) => void;
}): HTMLElement {
  const s = t();
  const input = h("input", {
    type: "file",
    accept: ".txt,.zip,.json",
    class: "hidden",
    id: "export-file",
    tabindex: "-1",
    "aria-hidden": "true",
  });
  const status = h("div", { class: "status", role: "status" });
  const choose = h("button", { class: "primary", type: "button", onclick: () => input.click() }, s.choose);
  const demo = h("button", { type: "button", onclick: () => void loadDemo() }, s.tryDemo);
  let busy = false;

  const read = async (file: Blob, isDemo: boolean) => {
    if (busy) return;
    busy = true;
    choose.disabled = demo.disabled = true;
    const bar = h("progress", { max: "1", value: "0", "aria-label": s.reading(0) });
    const label = h("span", { "aria-hidden": "true" }, s.reading(0));
    fill(status, bar, label);
    try {
      const chat = await session.analyst.run("load", { file }, (share) => {
        bar.value = share;
        label.textContent = s.reading(Math.round(share * 100));
      });
      fill(status, h("p", {}, describeChat(chat)));
      options.onChat(chat, file, isDemo);
    } catch (error) {
      fill(status, h("p", { class: "error" }, explain(error)));
    } finally {
      busy = false;
      choose.disabled = demo.disabled = false;
      input.value = "";
    }
  };
  const loadDemo = async () => read(await (await fetch(DEMO_URL)).blob(), true);

  input.addEventListener("change", () => {
    const file = input.files?.[0];
    if (file) void read(file, false);
  });

  const tag = h(
    "section",
    { class: "tag intake stack", "aria-labelledby": "drop-title" },
    h("h2", { id: "drop-title" }, options.title),
    h("p", {}, s.dropHint),
    h("div", { class: "row" }, choose, options.demo && demo, input),
    status,
    h(
      "details",
      {},
      h("summary", {}, s.howExport),
      h("ul", {}, h("li", {}, s.exportWhatsApp), h("li", {}, s.exportTelegram)),
    ),
  );
  for (const type of ["dragenter", "dragover"] as const)
    tag.addEventListener(type, (e) => {
      e.preventDefault();
      tag.classList.add("over");
    });
  tag.addEventListener("dragleave", (e) => {
    if (!tag.contains(e.relatedTarget as Node | null)) tag.classList.remove("over");
  });
  tag.addEventListener("drop", (e) => {
    e.preventDefault();
    tag.classList.remove("over");
    const file = e.dataTransfer?.files[0];
    if (file) void read(file, false);
  });
  return tag;
}
