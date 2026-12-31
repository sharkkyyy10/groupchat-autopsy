import { createRoom, deleteRoom, sendChoice } from "../consent/client.ts";
import { fromBase64Url, memberHash, newSalt, randomBase64Url } from "../consent/hash.ts";
import { busiest, defaultThreshold, invited, MAX_MEMBERS, minThreshold, vault } from "../consent/room.ts";
import { MAX_WITNESSED } from "../consent/witness.ts";
import { t } from "../i18n.ts";
import { go } from "../router.ts";
import type { ChatSummary } from "../workers/protocol.ts";
import { fill, h } from "./dom.ts";
import { explain, TooShort } from "./errors.ts";
import { describeChat } from "./intake.ts";
import { session } from "./session.ts";

/**
 * Opens a room for this chat, records the uploader's own yes, and stores the export encrypted. A browser holds one
 * room, so the one before is deleted: without its ticket nobody could delete it any more.
 */
async function openRoom(
  names: string[],
  me: string | null,
  threshold: number,
  strict: boolean,
): Promise<void> {
  const salt = newSalt();
  const signature = await session.analyst.run("sign", { salt });
  if (!signature) throw new TooShort();
  const hashes = await Promise.all(names.map((name) => memberHash(salt, name)));
  const sketched = busiest(session.chat?.members ?? [], MAX_WITNESSED).filter((name) => names.includes(name));
  const sketches = await session.analyst.run("witness", { salt, names: sketched });
  const byName = new Map(sketched.map((name, i) => [name, sketches[i] as string]));
  const witnesses = names.map((name) => byName.get(name) ?? null);
  const room = await createRoom(hashes, threshold, signature, witnesses);
  try {
    if (me !== null) await sendChoice(room.id, await memberHash(salt, me), "in", signature);
  } catch (error) {
    await deleteRoom(room.id, room.adminKey).catch(() => {});
    throw error;
  }
  const before = vault.ticket();
  vault.save({
    id: room.id,
    adminKey: room.adminKey,
    salt,
    names,
    me,
    leftOut: [],
    expiresAt: room.expiresAt,
    strict,
    signature,
  });
  session.assign(room.id);
  // When this fails, the server still deletes the room after 7 days.
  if (before) await deleteRoom(before.id, before.adminKey).catch(() => {});
  const key = randomBase64Url(32);
  vault.saveKey(key);
  // Without room on the disk the chat still sits in this tab's memory, so a failed save must not stop the room.
  await session.analyst.run("save", { key: fromBase64Url(key) }).catch(() => {});
}

export function setup(chat: ChatSummary, restart: () => void): HTMLElement {
  const s = t();
  const again = h("button", { type: "button", class: "plain", onclick: restart }, s.otherFile);
  const title = h("h2", { id: "setup-title", tabindex: "-1" }, s.setupTitle);
  if (chat.members.length < 2)
    return h(
      "section",
      { class: "tag setup stack", "aria-labelledby": "setup-title" },
      title,
      h("p", {}, s.tooFew),
      again,
    );

  const names = invited(chat.members);
  const who = h(
    "select",
    { id: "me" },
    h("option", { value: "" }, s.joinPick),
    ...names.map((name, i) => h("option", { value: i }, name)),
    h("option", { value: "none" }, s.neverWrote),
  );
  const count = h("output", { for: "threshold" });
  const threshold = h("input", {
    id: "threshold",
    type: "range",
    min: minThreshold(names.length),
    max: names.length,
    value: defaultThreshold(names.length),
  });
  const show = () => {
    count.textContent = s.ofMembers(Number(threshold.value), names.length);
  };
  threshold.addEventListener("input", show);
  show();

  const strict = h("input", { type: "checkbox", id: "strict", "aria-describedby": "about-strict" });
  const status = h("div", { class: "status", role: "status" });
  const button = h("button", { class: "primary", type: "submit" }, s.createRoom);
  const form = h(
    "form",
    { class: "stack" },
    h("p", {}, h("label", { for: "me" }, s.whoAreYou), who),
    h("p", {}, h("label", { for: "threshold" }, s.yesNeeded), threshold, count),
    h("p", { class: "small" }, s.youCount),
    vault.ticket() && h("p", { class: "note" }, s.replacesRoom),
    h(
      "div",
      { class: "option" },
      strict,
      h("label", { for: "strict" }, s.seal.strict),
      h("p", { id: "about-strict", class: "small" }, s.seal.strictHint),
    ),
    chat.members.length > MAX_MEMBERS && h("p", { class: "small" }, s.onlyTop(MAX_MEMBERS)),
    h("div", { class: "row" }, button, again),
    status,
  );
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (who.value === "") {
      fill(status, h("p", { class: "error" }, s.joinNeedName));
      who.focus();
      return;
    }
    button.disabled = again.disabled = true;
    fill(status, s.creating);
    try {
      await openRoom(
        names,
        who.value === "none" ? null : (names[Number(who.value)] as string),
        Number(threshold.value),
        strict.checked,
      );
      go("/room");
    } catch (error) {
      fill(status, h("p", { class: "error" }, explain(error)));
      button.disabled = again.disabled = false;
    }
  });
  return h(
    "section",
    { class: "tag setup stack", "aria-labelledby": "setup-title" },
    title,
    h("p", {}, describeChat(chat)),
    h("p", {}, s.setupText),
    form,
  );
}
