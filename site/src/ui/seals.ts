import type { RoomView } from "../consent/client.ts";
import { type Ticket, vault } from "../consent/room.ts";
import { answers, mergeSeals, sealBook } from "../consent/seal.ts";
import { day, time } from "../format.ts";
import { lang, t } from "../i18n.ts";
import { fill, h } from "./dom.ts";
import { session } from "./session.ts";
import { explainRoom } from "./setup.ts";

/** Lets the uploader open a newer export and see which answers were also given in the chat itself. */
export function sealCheck(
  ticket: Ticket,
  changed: () => void,
): { element: HTMLElement; update: (view: RoomView) => void } {
  const s = t().seal;
  const list = h("ul", { class: "seals" });
  const status = h("div", { class: "status", role: "status" });
  const update = async ({ consents }: RoomView) => {
    const all = await answers({ ...ticket, strict: false }, consents);
    const when = new Map((ticket.seals ?? []).map((x) => [x.name, x.t]));
    const rows = [...all].filter(([name, a]) => name !== ticket.me && a.choice !== null);
    fill(
      list,
      ...rows.map(([name, a]) => {
        const at = when.get(name);
        const note =
          at === undefined
            ? s.unconfirmed
            : a.sealed
              ? s.confirmed(`${day(at, lang())}, ${time(at)}`)
              : s.conflict(`${day(at, lang())}, ${time(at)}`);
        return h(
          "li",
          { class: at === undefined ? "" : a.sealed ? "ok" : "odd" },
          h("strong", {}, name),
          " ",
          note,
        );
      }),
    );
  };

  const file = h("input", {
    type: "file",
    id: "newer-export",
    accept: ".txt,.zip,.json",
    "aria-describedby": "about-newer",
  });
  file.addEventListener("change", async () => {
    const chosen = file.files?.[0];
    if (!chosen) return;
    fill(status, s.reading);
    try {
      const found = await session.analyst.run("seals", {
        file: chosen,
        salt: ticket.salt,
        signature: ticket.signature ?? null,
        book: await sealBook(ticket),
      });
      if (!found) {
        fill(status, h("p", { class: "error" }, t().otherChat));
        return;
      }
      ticket.seals = mergeSeals(ticket.seals ?? [], found);
      vault.save(ticket);
      fill(status, s.found(found.length));
      changed();
    } catch (error) {
      fill(status, h("p", { class: "error" }, explainRoom(error)));
    }
  });
  const element = h(
    "details",
    { class: "seal-check", open: ticket.strict },
    h("summary", {}, s.title),
    h(
      "div",
      { class: "stack" },
      h("p", { id: "about-newer" }, ticket.strict ? s.strictText : s.text),
      h("p", {}, h("label", { for: "newer-export" }, s.newer), file),
      status,
      list,
      h("p", { class: "small" }, s.caution),
    ),
  );
  return { element, update: (view) => void update(view) };
}
