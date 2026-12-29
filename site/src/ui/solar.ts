import { day, int } from "../format.ts";
import { lang, t } from "../i18n.ts";
import { motionAllowed } from "../motion.ts";
import { memberColour } from "../render/palette.ts";
import { type Fading, SolarSystem } from "../render/solar.ts";
import { type Scene, scenes } from "../render/timelapse.ts";
import type { MemberReport, Report } from "../stats/report.ts";
import { h } from "./dom.ts";

/** The solar system with its controls: a quarter scrubber, pause, and one button per member. */
export function solarFigure(
  report: Report,
  options: { source: string; leaving?: AbortSignal | undefined; fading?: Fading },
): HTMLElement {
  const s = t();
  const l = lang();
  const steps = scenes(report);
  const all = steps.length - 1;
  const canvas = h("canvas", {
    class: "sky",
    role: "img",
    "aria-label": s.solar.describe(report.members.length),
  });
  const planets = report.members.map((m) => ({ name: m.name, medianHour: m.medianHour }));
  const system = new SolarSystem(canvas, planets, steps[all] as Scene, options.fading, options.leaving);

  let current = all;
  let selected = -1;
  const detail = h("p", { class: "detail", role: "status" });
  const describe = () => {
    const scene = steps[current] as Scene;
    const when = scene.label ?? s.solar.wholeChat;
    if (selected < 0) {
      const n =
        scene.label === null
          ? report.messages
          : (report.quarters[current]?.messages.reduce((a, b) => a + b, 0) ?? 0);
      detail.textContent = `${when}: ${s.solar.messages(int(n, l))}`;
      return;
    }
    const m = report.members[selected] as MemberReport;
    const n = scene.label === null ? m.messages : (report.quarters[current]?.messages[selected] ?? 0);
    const share = int((scene.bodies[selected]?.share ?? 0) * 100, l);
    detail.textContent = `${m.name}, ${when}: ${s.solar.member(int(n, l), share, m.medianHour)}`;
  };

  const label = h("output", { for: "quarter" }, s.solar.wholeChat);
  const scrub = h("input", { id: "quarter", type: "range", min: 0, max: all, value: all, step: 1 });
  const go = (index: number) => {
    current = index;
    scrub.value = String(index);
    const scene = steps[index] as Scene;
    label.textContent = scene.label ?? s.solar.wholeChat;
    scrub.setAttribute("aria-valuetext", label.textContent);
    system.show(scene);
    describe();
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const play = h("button", { type: "button" }, s.solar.play);
  const stop = () => {
    clearTimeout(timer);
    timer = undefined;
    play.textContent = s.solar.play;
  };
  play.addEventListener("click", () => {
    if (timer !== undefined) return stop();
    play.textContent = s.solar.stop;
    const next = (index: number) => {
      go(index);
      timer = index < all ? setTimeout(() => next(index + 1), 1400) : undefined;
      if (index === all) stop();
    };
    next(0);
  });
  scrub.addEventListener("input", () => {
    stop();
    go(Number(scrub.value));
  });
  options.leaving?.addEventListener("abort", stop);

  const pause = h("button", { type: "button", "aria-pressed": String(system.paused) }, s.solar.pause);
  pause.addEventListener("click", () => {
    system.setPaused(!system.paused);
    pause.setAttribute("aria-pressed", String(system.paused));
  });

  const buttons = report.members.map((m, i) => {
    const button = h(
      "button",
      { type: "button", class: "chip", "aria-pressed": "false", style: `--chip:${memberColour(i)}` },
      m.name,
    );
    button.addEventListener("click", () => select(selected === i ? -1 : i));
    return button;
  });
  const select = (who: number) => {
    selected = who;
    buttons.forEach((b, i) => {
      b.setAttribute("aria-pressed", String(i === who));
    });
    system.select(who);
    describe();
  };
  canvas.addEventListener("click", (e) => {
    const box = canvas.getBoundingClientRect();
    select(system.hit(e.clientX - box.left, e.clientY - box.top));
  });
  describe();
  scrub.setAttribute("aria-valuetext", s.solar.wholeChat);

  return h(
    "figure",
    { class: "solar" },
    canvas,
    h(
      "div",
      { class: "controls" },
      h("div", { class: "scrub" }, h("label", { for: "quarter" }, s.solar.time), scrub, label),
      h("div", { class: "row" }, play, motionAllowed() && pause),
    ),
    detail,
    h("div", { class: "chips", role: "group", "aria-label": s.solar.members }, ...buttons),
    h(
      "figcaption",
      { class: "small" },
      s.solar.caption,
      " ",
      options.fading?.to.length ? `${s.solar.fading} ` : null,
      options.source,
    ),
  );
}

export const sourceNote = (report: Report): string =>
  t().sourceNote(int(report.messages, lang()), day(report.from, lang()), day(report.to, lang()));
