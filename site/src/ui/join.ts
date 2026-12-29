import { type Choice, RoomError, sendChoice } from "../consent/client.ts";
import { memberHash } from "../consent/hash.ts";
import { type Invite, readInvite } from "../consent/room.ts";
import { int } from "../format.ts";
import { lang, t } from "../i18n.ts";
import type { Page } from "../router.ts";
import { fill, h, link } from "./dom.ts";
import { session } from "./session.ts";
import { explainRoom, TooShort } from "./setup.ts";

export const joinPage: Page = (leaving) => {
  const s = t();
  // Opening another invite in the same tab only changes the part after "#".
  addEventListener("hashchange", () => dispatchEvent(new PopStateEvent("popstate")), { signal: leaving });
  const invite = readInvite(location.hash);
  if (!invite)
    return h(
      "div",
      { class: "wrap stack page" },
      h("h1", {}, s.joinBroken),
      h("p", { class: "lede" }, s.joinBrokenText),
      h("p", {}, link("/", s.home)),
    );
  const slot = h("div");
  const ask = () => fill(slot, form(invite, done));
  const done = () => {
    const title = h("h2", { tabindex: "-1" }, s.joinDone);
    fill(
      slot,
      h(
        "section",
        { class: "tag done stack" },
        title,
        h("p", {}, s.joinDoneText),
        h("button", { type: "button", onclick: ask }, s.joinChange),
      ),
    );
    title.focus();
  };
  ask();
  return h(
    "div",
    { class: "wrap hero top" },
    h(
      "div",
      { class: "stack" },
      h("h1", { class: "smaller" }, s.joinTitle),
      h("p", { class: "lede" }, s.joinText),
      h("p", {}, s.joinSilence),
    ),
    slot,
  );
};

function form(invite: Invite, done: () => void): HTMLElement {
  const s = t();
  const who = h(
    "select",
    { id: "who" },
    h("option", { value: "" }, s.joinPick),
    ...invite.names.map((name, i) => h("option", { value: i }, name)),
  );
  const option = (value: Choice, title: string, text: string) =>
    h(
      "div",
      { class: "option" },
      h("input", {
        type: "radio",
        name: "choice",
        id: `choice-${value}`,
        value,
        "aria-describedby": `about-${value}`,
      }),
      h("label", { for: `choice-${value}` }, title),
      h("p", { id: `about-${value}`, class: "small" }, text),
    );
  const proof = exportField(invite.salt);
  const status = h("div", { class: "status", role: "status" });
  const send = h("button", { class: "primary", type: "submit" }, s.joinSend);
  const el = h(
    "form",
    { class: "tag join stack" },
    h("p", {}, h("label", { for: "who" }, s.joinName), who),
    h(
      "fieldset",
      {},
      h("legend", {}, s.joinChoice),
      option("in", s.choiceIn, s.choiceInText),
      option("anon", s.choiceAnon, s.choiceAnonText),
      option("out", s.choiceOut, s.choiceOutText),
    ),
    proof.element,
    send,
    status,
  );
  el.addEventListener("submit", async (event) => {
    event.preventDefault();
    const name = who.value === "" ? undefined : invite.names[Number(who.value)];
    if (name === undefined) {
      fill(status, h("p", { class: "error" }, s.joinNeedName));
      who.focus();
      return;
    }
    // Nothing is ticked in advance: an answer nobody gave is not consent.
    const choice = new FormData(el).get("choice") as Choice | null;
    if (choice === null) {
      fill(status, h("p", { class: "error" }, s.joinNeedChoice));
      return;
    }
    const signature = proof.signature();
    if (!signature) {
      fill(status, h("p", { class: "error" }, s.joinNeedExport));
      return;
    }
    send.disabled = true;
    try {
      await sendChoice(invite.id, await memberHash(invite.salt, name), choice, signature);
      done();
    } catch (error) {
      fill(status, h("p", { class: "error" }, explainRoom(error)));
      send.disabled = error instanceof RoomError && error.reason === "gone";
    }
  });
  return el;
}

/** Lets a member open their own export. It is read and reduced to a signature here; the file goes nowhere. */
function exportField(salt: string): { element: HTMLElement; signature: () => number[] | null } {
  const s = t();
  let signature: number[] | null = null;
  const note = h("div", { class: "status", role: "status" });
  const file = h("input", {
    type: "file",
    id: "own-export",
    accept: ".txt,.zip,.json",
    "aria-describedby": "about-export",
  });
  file.addEventListener("change", async () => {
    signature = null;
    const chosen = file.files?.[0];
    if (!chosen) return fill(note);
    fill(note, s.reading(0));
    try {
      const chat = await session.analyst.run("load", { file: chosen }, (share) =>
        fill(note, s.reading(Math.round(share * 100))),
      );
      const signed = await session.analyst.run("sign", { salt });
      // A newer choice may have arrived while this one was being read.
      if (file.files?.[0] !== chosen) return;
      if (!signed) throw new TooShort();
      signature = signed;
      fill(note, s.joinExportReady(int(chat.messages, lang())));
    } catch (error) {
      fill(note, h("p", { class: "error" }, explainRoom(error)));
    }
  });
  const element = h(
    "div",
    { class: "proof stack" },
    h("label", { for: "own-export" }, s.joinExport),
    h("p", { id: "about-export", class: "small" }, s.joinExportText),
    file,
    note,
    h(
      "details",
      {},
      h("summary", {}, s.howExport),
      h("ul", {}, h("li", {}, s.exportWhatsApp), h("li", {}, s.exportTelegram)),
    ),
  );
  return { element, signature: () => signature };
}
