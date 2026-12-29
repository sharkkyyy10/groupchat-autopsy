import { decimal, int } from "../format.ts";
import { lang, t } from "../i18n.ts";
import type { FadingBond } from "../stats/drift.ts";
import { h } from "./dom.ts";

const NS = "http://www.w3.org/2000/svg";
function svg(tag: string, attributes: Record<string, string | number>, text?: string): SVGElement {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attributes)) el.setAttribute(k, String(v));
  if (text !== undefined) el.textContent = text;
  return el;
}

/** Bars of the bond's strength per quarter, with the scale and the ends of the time axis labelled. */
function chart(bond: FadingBond): SVGElement {
  const s = t();
  const [width, height, left, base] = [420, 170, 44, 136];
  const max = Math.max(...bond.quarters.map((q) => q.strength), 1e-9);
  const step = (width - left) / bond.quarters.length;
  const el = svg("svg", {
    viewBox: `0 0 ${width} ${height}`,
    role: "img",
    "aria-label": s.reunion.chart(bond.name),
  });
  bond.quarters.forEach((q, i) => {
    const size = Math.max(2, (100 * q.strength) / max);
    el.append(
      svg("rect", { x: left + i * step + 3, y: base - size, width: Math.max(2, step - 6), height: size }),
    );
  });
  el.append(
    svg("line", { x1: left, x2: width, y1: base, y2: base }),
    svg("text", { x: 0, y: base - 92 }, decimal(max, lang()).replace(/^0$/, "<0.1")),
    svg("text", { x: 0, y: base }, "0"),
    svg("text", { x: left, y: 16 }, s.reunion.axis),
    svg("text", { x: left, y: base + 24 }, bond.quarters[0]?.label ?? ""),
    svg(
      "text",
      { x: width, y: base + 24, "text-anchor": "end" },
      bond.quarters[bond.quarters.length - 1]?.label ?? "",
    ),
  );
  return el;
}

/** Private cards about the uploader's own fading bonds, each with a message they can edit and copy. */
export function reunion(bonds: FadingBond[]): HTMLElement {
  const s = t().reunion;
  const l = lang();
  return h(
    "section",
    { class: "reunion", "aria-labelledby": "reunion" },
    h("h2", { id: "reunion" }, s.title),
    h("p", {}, s.private),
    ...bonds.map((bond) => {
      const begin = bond.quarters[0] as FadingBond["quarters"][number];
      const end = bond.quarters[bond.quarters.length - 1] as FadingBond["quarters"][number];
      const id = `nudge-${bond.who}`;
      const text = h("textarea", { id, rows: 3 });
      text.value = s.template(bond.name);
      const copy = h("button", { type: "button" }, s.copy);
      copy.addEventListener("click", async () => {
        await navigator.clipboard.writeText(text.value).catch(() => text.select());
        copy.textContent = t().copied;
        setTimeout(() => {
          copy.textContent = s.copy;
        }, 2000);
      });
      return h(
        "article",
        { class: "tag" },
        h(
          "div",
          { class: "stack" },
          h("h3", {}, bond.name),
          bond.usedToTake !== null &&
            h("p", {}, s.used(bond.name, int(Math.max(1, Math.ceil(bond.usedToTake)), l))),
          h("p", {}, s.counts(begin.label, int(begin.answers, l), end.label, int(end.answers, l))),
          bond.monthsSince >= 2 && h("p", {}, s.since(int(bond.monthsSince, l))),
          chart(bond),
        ),
        h(
          "div",
          { class: "stack" },
          h("label", { for: id }, s.nudge),
          text,
          h("div", { class: "row" }, copy),
          h("p", { class: "small" }, s.never),
        ),
      );
    }),
    h("p", { class: "small soft" }, s.method),
  );
}
