import { RoomError } from "../consent/client.ts";
import { day, int } from "../format.ts";
import { lang, t } from "../i18n.ts";
import type { ChatSummary } from "../workers/protocol.ts";
import { fill, h } from "./dom.ts";
import { explain } from "./errors.ts";
import { session } from "./session.ts";

export async function fetchDemo(): Promise<Blob> {
  try {
    const reply = await fetch("/samples/demo-chat.txt");
    if (reply.ok) return await reply.blob();
  } catch {
    // Explained below, like any other answer that isn't the file.
  }
  throw new RoomError("offline");
}

export function describeChat(chat: ChatSummary): string {
  const l = lang();
  return t().chatFound(int(chat.messages, l), chat.members.length, day(chat.from, l), day(chat.to, l));
}

/**
 * The tag you drop an export on. `onChat` gets the summary once the worker has read the file; the messages stay in
 * the worker.
 */
export function intake(options: {
  title: string;
  demo: boolean;
  onChat: (chat: ChatSummary) => void;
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
  const demo = h("button", { type: "button", onclick: () => void read(fetchDemo) }, s.tryDemo);
  let busy = false;

  const read = async (open: () => Blob | Promise<Blob>) => {
    if (busy) return;
    busy = true;
    choose.disabled = demo.disabled = true;
    const bar = h("progress", { max: "1", value: "0", "aria-label": s.reading(0) });
    const label = h("span", { "aria-hidden": "true" }, s.reading(0));
    fill(status, bar, label);
    try {
      const chat = await session.load(await open(), (share) => {
        bar.value = share;
        label.textContent = s.reading(Math.round(share * 100));
      });
      fill(status, h("p", {}, describeChat(chat)));
      options.onChat(chat);
    } catch (error) {
      fill(status, h("p", { class: "error" }, explain(error)));
    } finally {
      busy = false;
      choose.disabled = demo.disabled = false;
      input.value = "";
    }
  };

  input.addEventListener("change", () => {
    const file = input.files?.[0];
    if (file) void read(() => file);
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
    if (file) void read(() => file);
  });
  return tag;
}
