import { deleteRoom, RoomError, type RoomView, readRoom } from "../consent/client.ts";
import { fromBase64Url } from "../consent/hash.ts";
import { choicesFrom, inviteLink, poll, type Ticket, vault } from "../consent/room.ts";
import { type Answer, answers, countYes } from "../consent/seal.ts";
import { t } from "../i18n.ts";
import type { Page } from "../router.ts";
import type { ChatSummary } from "../workers/protocol.ts";
import { fill, h, link } from "./dom.ts";
import { intake } from "./intake.ts";
import { reportView } from "./report.ts";
import { sealCheck } from "./seals.ts";
import { session } from "./session.ts";
import { explainRoom } from "./setup.ts";

const message = (title: string, text: string): HTMLElement =>
  h(
    "div",
    { class: "wrap stack page" },
    h("h1", {}, title),
    h("p", { class: "lede" }, text),
    h("p", {}, link("/", t().home)),
  );

export const roomPage: Page = (leaving) => {
  const s = t();
  const ticket = vault.ticket();
  if (!ticket) return message(s.noRoom, s.noRoomText);

  const top = h("div", { class: "stack" });
  const body = h("div");
  const status = h("div", { class: "status", role: "status" });
  let latest: RoomView | null = null;
  let deleted = false;

  const room = poll({
    read: () => readRoom(ticket.id),
    onView: (view) => {
      latest = view;
      fill(status);
      void refresh();
    },
    onError: (error) => {
      if (error instanceof RoomError && error.reason === "gone") void close();
      else fill(status, h("p", { class: "error" }, explainRoom(error)));
    },
  });
  leaving.addEventListener("abort", room.stop);
  document.addEventListener("visibilitychange", () => !document.hidden && !deleted && void room.check(), {
    signal: leaving,
  });

  /** Forgets everything about the room here. A report that is already open stays on screen. */
  async function close() {
    deleted = true;
    room.stop();
    vault.clear();
    await session.analyst.run("forget", null).catch(() => {});
    const open = body.querySelector(".report") !== null;
    fill(
      top,
      h("h1", { tabindex: "-1" }, s.roomDeleted),
      h("p", { class: "lede" }, s.roomDeletedText),
      open && h("p", {}, s.reportStays),
      h("p", {}, link("/", s.home)),
    );
    if (!open) fill(body);
    fill(status);
    top.querySelector("h1")?.focus();
  }

  const remove = h("button", { type: "button", class: "delete" }, s.deleteRoom);
  remove.addEventListener("click", async () => {
    remove.disabled = true;
    try {
      await deleteRoom(ticket.id, ticket.adminKey);
      await close();
    } catch (error) {
      if (error instanceof RoomError && error.reason === "gone") return close();
      remove.disabled = false;
      fill(status, h("p", { class: "error" }, explainRoom(error)));
    }
  });

  const seals = sealCheck(ticket, () => void refresh());
  let chain = Promise.resolve();
  /** Runs one after the other, so a slow analysis can't overwrite the result of a later answer. */
  const refresh = () => {
    chain = chain.then(async () => {
      const view = latest;
      if (!view || deleted || leaving.aborted) return;
      seals.update(view);
      // Counted here and not taken from the server, which doesn't know what was said in the chat.
      const all = await answers(ticket, view.consents);
      if (countYes(all) < view.threshold) {
        fill(top, h("h1", {}, s.roomLocked), h("p", { class: "lede" }, s.roomLockedText));
        fill(
          body,
          lockedView(ticket, view, all, () => room.check(), remove, seals.element),
        );
        return;
      }
      fill(top, h("p", {}, s.unlocked), seals.element, remove);
      const chat = await loadChat(ticket, body);
      if (!chat) return;
      fill(status, s.analyzing);
      try {
        const choices = await choicesFrom(
          ticket,
          view.consents,
          chat.members.map((m) => m.name),
          s.alias,
        );
        const { report, fading } = await session.analyst.run("analyze", { choices, me: ticket.me });
        if (deleted) return;
        fill(status);
        fill(
          body,
          report.members.length < 2
            ? h("p", {}, s.nobodyLeft)
            : reportView(report, { leaving, fading: __MOONSHOT__ ? fading : [], me: ticket.me }),
        );
      } catch (error) {
        fill(status, h("p", { class: "error" }, explainRoom(error)));
      }
    });
    return chain;
  };

  /** The chat from memory, from the encrypted copy, or, when its key is gone, from the same file dropped again. */
  async function loadChat(ticket: Ticket, slot: HTMLElement): Promise<ChatSummary | null> {
    if (session.chat) return session.chat;
    const key = vault.key();
    if (key)
      session.chat = await session.analyst.run("restore", { key: fromBase64Url(key) }).catch(() => null);
    if (session.chat) return session.chat;
    const problem = h("div", { role: "alert" });
    fill(
      slot,
      h("p", { class: "lede" }, s.dropAgainText),
      problem,
      intake({
        title: s.dropAgain,
        demo: false,
        onChat: (chat) => {
          const names = new Set(chat.members.map((m) => m.name));
          if (ticket.names.every((name) => names.has(name))) {
            session.chat = chat;
            void refresh();
          } else fill(problem, h("p", { class: "error" }, s.otherChat));
        },
      }),
    );
    return null;
  }

  void room.check();
  return h("div", { class: "wrap stack page" }, top, status, body);
};

function lockedView(
  ticket: Ticket,
  view: RoomView,
  all: Map<string, Answer>,
  check: () => Promise<void>,
  remove: HTMLElement,
  seals: HTMLElement,
): HTMLElement {
  const s = t();
  const yes = countYes(all);
  const url = inviteLink(location.origin, ticket);
  const field = h("input", { id: "invite", readonly: true, value: url, onfocus: () => field.select() });
  const copy = h("button", { type: "button", class: "primary" }, s.copy);
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(url);
      copy.textContent = s.copied;
      setTimeout(() => {
        copy.textContent = s.copy;
      }, 2000);
    } catch {
      field.focus();
    }
  });
  const share = h(
    "button",
    { type: "button", onclick: () => void navigator.share({ text: s.shareText, url }).catch(() => {}) },
    s.share,
  );
  // In a strict room somebody may still have to say their yes in the chat.
  const everyoneAnswered = [...all.values()].every((a) => a.choice !== null);

  return h(
    "div",
    { class: "locked" },
    h(
      "section",
      { class: "tag stack", "aria-label": s.yesSoFar(yes, view.threshold) },
      h("p", { class: "count", role: "status" }, s.yesSoFar(yes, view.threshold)),
      h(
        "div",
        { class: "dots", "aria-hidden": "true" },
        ...Array.from({ length: view.threshold }, (_, i) => h("span", { class: i < yes ? "dot on" : "dot" })),
      ),
      everyoneAnswered && h("p", {}, s.saidNo),
      h("p", {}, h("label", { for: "invite" }, s.inviteLabel), field),
      h("p", { class: "small" }, s.linkNote),
      h(
        "div",
        { class: "row" },
        copy,
        "share" in navigator && share,
        h("button", { type: "button", onclick: () => void check() }, s.checkNow),
      ),
    ),
    h(
      "div",
      { class: "stack" },
      h("h2", {}, s.leaveOutTitle),
      h("p", {}, s.leaveOutText),
      h(
        "ul",
        { class: "names" },
        ...ticket.names
          .filter((name) => name !== ticket.me)
          .map((name, i) => {
            const box = h("input", {
              type: "checkbox",
              id: `out-${i}`,
              checked: ticket.leftOut.includes(name),
            });
            box.addEventListener("change", () => {
              ticket.leftOut = box.checked
                ? [...ticket.leftOut, name]
                : ticket.leftOut.filter((n) => n !== name);
              vault.save(ticket);
            });
            return h("li", {}, box, h("label", { for: `out-${i}` }, name));
          }),
      ),
      seals,
      remove,
    ),
  );
}
