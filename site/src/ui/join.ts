import { type Choice, RoomError, readWitness, sendChoice } from "../consent/client.ts";
import { memberHash } from "../consent/hash.ts";
import { type Invite, readInvite } from "../consent/room.ts";
import { sealCode, sealMessage } from "../consent/seal.ts";
import type { Finding } from "../consent/witness.ts";
import { day, int } from "../format.ts";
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
  const done = (code: string) => {
    const title = h("h2", { tabindex: "-1" }, s.joinDone);
    fill(
      slot,
      h(
        "section",
        { class: "tag done stack" },
        title,
        h("p", {}, s.joinDoneText),
        sealNote(code, invite.strict === true),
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

/** The message that turns an answer into one only this member could have given. */
function sealNote(code: string, needed: boolean): HTMLElement {
  const s = t();
  const text = sealMessage(code);
  const field = h("input", { id: "seal", readonly: true, value: text, onfocus: () => field.select() });
  const copy = h("button", { type: "button", class: "primary" }, s.seal.copy);
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(text);
      copy.textContent = s.copied;
    } catch {
      field.focus();
    }
  });
  return h(
    "div",
    { class: "seal stack" },
    h("h3", {}, needed ? s.seal.sayNeeded : s.seal.say),
    h("p", {}, s.seal.sayText),
    h("p", {}, h("label", { for: "seal" }, s.seal.message), field),
    copy,
  );
}

/** What the comparison with the uploader's copy found, in words. */
function explainFinding(f: Finding, name: string): HTMLElement {
  const s = t().witness;
  const since = f.since === null ? "" : day(f.since, lang());
  const text = {
    same: () => s.same(since),
    differs: () => s.differs(f.foreign, since),
    unclear: () => s.unclear,
    short: () => s.short,
    stranger: () => s.stranger(name),
  }[f.verdict]();
  return h(
    "div",
    { class: `finding-note ${f.verdict}` },
    h("p", {}, text),
    f.verdict !== "stranger" && f.missing > 0 && h("p", { class: "small" }, s.missing(f.missing)),
    f.earlierUnclear && h("p", { class: "small" }, s.earlier),
  );
}

function form(invite: Invite, done: (code: string) => void): HTMLElement {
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
  const compared = h("div", { class: "compared", role: "status" });
  let round = 0;
  /** Checks what the uploader's copy says under this name, once both the name and the export are known. */
  const compare = async () => {
    const mine = ++round;
    fill(compared);
    const name = who.value === "" ? undefined : invite.names[Number(who.value)];
    if (name === undefined || !proof.signature()) return;
    try {
      const sealed = await readWitness(invite.id, await memberHash(invite.salt, name));
      if (sealed === null) return;
      const finding = await session.analyst.run("examine", { salt: invite.salt, name, sealed });
      if (finding && mine === round) fill(compared, explainFinding(finding, name));
    } catch {
      // The comparison is an extra. Sending the answer reports any problem with the room itself.
    }
  };
  who.addEventListener("change", () => void compare());
  const proof = exportField(invite.salt, () => void compare());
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
    compared,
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
      const hash = await memberHash(invite.salt, name);
      await sendChoice(invite.id, hash, choice, signature);
      done(await sealCode(invite.salt, invite.id, hash, choice));
    } catch (error) {
      fill(status, h("p", { class: "error" }, explainRoom(error)));
      send.disabled = error instanceof RoomError && error.reason === "gone";
    }
  });
  return el;
}

/** Lets a member open their own export. It is read and reduced to a signature here; the file goes nowhere. */
function exportField(
  salt: string,
  ready: () => void,
): { element: HTMLElement; signature: () => number[] | null } {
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
    ready();
    const chosen = file.files?.[0];
    if (!chosen) return fill(note);
    fill(note, s.reading(0));
    // The worker holds one chat at a time, so an earlier one is gone from here on.
    session.chat = null;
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
      ready();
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
