import { type Choice, RoomError, sendChoice } from "../consent/client.ts";
import { memberHash } from "../consent/hash.ts";
import { type Invite, readInvite } from "../consent/room.ts";
import { t } from "../i18n.ts";
import type { Page } from "../router.ts";
import { fill, h, link } from "./dom.ts";
import { explainRoom } from "./setup.ts";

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
    { class: "wrap hero" },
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
    send.disabled = true;
    try {
      await sendChoice(invite.id, await memberHash(invite.salt, name), choice);
      done();
    } catch (error) {
      fill(status, h("p", { class: "error" }, explainRoom(error)));
      send.disabled = error instanceof RoomError && error.reason === "gone";
    }
  });
  return el;
}
