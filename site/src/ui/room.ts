import { deleteRoom, RoomError, type RoomView, readRoom } from "../consent/client.ts";
import { fromBase64Url } from "../consent/hash.ts";
import { choicesFrom, inviteLink, poll, type Ticket, vault } from "../consent/room.ts";
import { type Answer, answers, countYes } from "../consent/seal.ts";
import { t } from "../i18n.ts";
import type { Page } from "../router.ts";
import { serial } from "../serial.ts";
import type { ChatSummary } from "../workers/protocol.ts";
import { copyButton, fill, h, link } from "./dom.ts";
import { explain } from "./errors.ts";
import { intake } from "./intake.ts";
import { reportView } from "./report.ts";
import { sealCheck } from "./seals.ts";
import { session } from "./session.ts";

const message = (title: string, text: string): HTMLElement =>
  h(
    "div",
    { class: "wrap stack page" },
    h("h1", {}, title),
    h("p", { class: "lede" }, text),
    h("p", {}, link("/", t().home)),
  );

/** Moves parts of the page around without taking the keyboard focus away from them. */
function keepFocus(change: () => void): void {
  const focused = document.activeElement;
  change();
  if (focused instanceof HTMLElement && focused.isConnected) focused.focus({ preventScroll: true });
}

export const roomPage: Page = (leaving) => {
  const s = t();
  const ticket = vault.ticket();
  if (!ticket) return message(s.noRoom, s.noRoomText);

  const top = h("div", { class: "stack" });
  const body = h("div");
  const status = h("div", { class: "status", role: "status" });
  const fail = (error: unknown) => fill(status, h("p", { class: "error" }, explain(error)));
  let latest: RoomView | null = null;
  let deleted = false;
  const over = () => deleted || leaving.aborted;

  const room = poll({
    read: () => readRoom(ticket.id),
    onView: (view) => {
      latest = view;
      fill(status);
      void refresh();
    },
    onError: (error) => {
      if (error instanceof RoomError && error.reason === "gone") void close();
      else fail(error);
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
    // Another tab may have opened a new room since. That one, and its saved chat, are left alone.
    if (vault.clear((ticket as Ticket).id)) await session.forget().catch(() => {});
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
      fail(error);
    }
  });

  const seals = sealCheck(ticket, () => void refresh());
  const leaveOut = leaveOutList(ticket, () => void refresh());
  const locked = lockedView(ticket, () => room.check());
  const problem = h("div", { role: "alert" });
  const again = h(
    "div",
    { class: "stack" },
    h("p", { class: "lede" }, s.dropAgainText),
    problem,
    intake({
      title: s.dropAgain,
      demo: false,
      onChat: async () => {
        fill(problem);
        try {
          if (await session.claim(ticket)) void refresh();
          else fill(problem, h("p", { class: "error" }, s.otherChat));
        } catch (error) {
          fill(problem, h("p", { class: "error" }, explain(error)));
        }
      },
    }),
  );

  /** What the page shows now. Parts that stay are left in place, so nobody loses what they are doing there. */
  let shown: "nothing" | "locked" | "unlocked" = "nothing";
  /** The answers behind the open report. */
  let reported = "";
  let report = new AbortController();
  leaving.addEventListener("abort", () => report.abort());
  const show = (...content: Parameters<typeof fill>[1][]) => {
    report.abort();
    report = new AbortController();
    reported = "";
    fill(body, ...content);
  };

  const update = async () => {
    const view = latest;
    if (!view || over()) return;
    await seals.update(view);
    // Counted here and not taken from the server, which doesn't know what was said in the chat.
    const all = await answers(ticket, view.consents);
    if (over()) return;
    if (countYes(all) < view.threshold) {
      locked.update(view, all);
      if (shown === "locked") return;
      shown = "locked";
      keepFocus(() => {
        leaveOut.open = true;
        locked.aside.append(leaveOut, seals.element, remove);
        fill(top, h("h1", {}, s.roomLocked), h("p", { class: "lede" }, s.roomLockedText));
        show(locked.element);
        fill(status);
      });
      return;
    }
    if (shown !== "unlocked") {
      shown = "unlocked";
      keepFocus(() => {
        const inside = leaveOut.contains(document.activeElement);
        leaveOut.open = false;
        fill(top, h("p", {}, s.unlocked), leaveOut, seals.element, remove);
        show();
        if (inside) leaveOut.querySelector("summary")?.focus();
      });
    }
    const chat = await loadChat(ticket);
    if (over()) return;
    if (!chat) {
      if (!again.isConnected) show(again);
      return;
    }
    const names = chat.members.map((m) => m.name);
    const choices = await choicesFrom(ticket, view.consents, names, s.alias);
    const key = JSON.stringify(choices);
    if (over() || key === reported) return;
    fill(status, s.analyzing);
    const result = await session.analyst.run("analyze", { choices, me: ticket.me });
    if (over()) return;
    fill(status);
    show();
    reported = key;
    fill(
      body,
      result.report.members.length < 2
        ? h("p", {}, s.nobodyLeft)
        : reportView(result.report, {
            leaving: report.signal,
            fading: __MOONSHOT__ ? result.fading : [],
            me: ticket.me,
          }),
    );
  };
  /** Runs one after the other, so a slow analysis can't overwrite the result of a later answer. */
  const inTurn = serial();
  const refresh = () => inTurn(update).catch((error) => void (over() || fail(error)));

  void room.check();
  return h("div", { class: "wrap stack page" }, top, status, body);
};

/** The room's chat from memory, or from the encrypted copy. Null when its key is gone or the copy is. */
async function loadChat(ticket: Ticket): Promise<ChatSummary | null> {
  if (session.holds(ticket)) return session.chat;
  const key = vault.key();
  return key ? session.restore(ticket, fromBase64Url(key)).catch(() => null) : null;
}

/** Lets the uploader leave people out who said no in another way. */
function leaveOutList(ticket: Ticket, changed: () => void): HTMLDetailsElement {
  const s = t();
  const rows = ticket.names
    .filter((name) => name !== ticket.me)
    .map((name, i) => {
      const box = h("input", { type: "checkbox", id: `out-${i}`, checked: ticket.leftOut.includes(name) });
      box.addEventListener("change", () => {
        ticket.leftOut = box.checked ? [...ticket.leftOut, name] : ticket.leftOut.filter((n) => n !== name);
        vault.update(ticket);
        changed();
      });
      return h("li", {}, box, h("label", { for: `out-${i}` }, name));
    });
  return h(
    "details",
    { class: "leave-out" },
    h("summary", {}, s.leaveOutTitle),
    h("p", {}, s.leaveOutText),
    h("ul", { class: "names" }, ...rows),
  );
}

function lockedView(
  ticket: Ticket,
  check: () => Promise<void>,
): { element: HTMLElement; aside: HTMLElement; update: (view: RoomView, all: Map<string, Answer>) => void } {
  const s = t();
  const url = inviteLink(location.origin, ticket);
  const field = h("input", { id: "invite", readonly: true, value: url, onfocus: () => field.select() });
  const share = h(
    "button",
    { type: "button", onclick: () => void navigator.share({ text: s.shareText, url }).catch(() => {}) },
    s.share,
  );
  const count = h("p", { class: "count", role: "status" });
  const dots = h("div", { class: "dots", "aria-hidden": "true" });
  const verdict = h("div", { role: "status" });
  const aside = h("div", { class: "stack" });
  const progress = h(
    "section",
    { class: "tag stack" },
    count,
    dots,
    verdict,
    h("p", {}, h("label", { for: "invite" }, s.inviteLabel), field),
    h("p", { class: "small" }, s.linkNote),
    h(
      "div",
      { class: "row" },
      copyButton(s.copy, s.copied, field, { class: "primary" }),
      "share" in navigator && share,
      h("button", { type: "button", onclick: () => void check() }, s.checkNow),
    ),
  );
  return {
    element: h("div", { class: "locked" }, progress, aside),
    aside,
    update({ threshold }, all) {
      const yes = countYes(all);
      const text = s.yesSoFar(yes, threshold);
      progress.setAttribute("aria-label", text);
      fill(count, text);
      fill(
        dots,
        ...Array.from({ length: threshold }, (_, i) => h("span", { class: i < yes ? "dot on" : "dot" })),
      );
      // In a strict room somebody may still have to say their yes in the chat.
      const everyoneAnswered = [...all.values()].every((a) => a.choice !== null);
      fill(verdict, everyoneAnswered && h("p", {}, s.saidNo));
    },
  };
}
