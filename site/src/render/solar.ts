import { motionAllowed } from "../motion.ts";
import { INK, memberColour, PAPER } from "./palette.ts";
import { sans } from "./text.ts";
import type { Scene } from "./timelapse.ts";

export interface Planet {
  name: string;
  /** Median hour of activity; it sets the length of a lap. */
  medianHour: number;
}

/** The uploader's own fading bonds: these planets slowly drift outwards. Only ever drawn on the uploader's screen. */
export interface Fading {
  me: number;
  to: number[];
}
const DRIFT = 0.3;

interface Body {
  size: number;
  orbit: number;
  angle: number;
  x: number;
  y: number;
}

/** One lap takes 40 to 86 seconds: morning people circle faster, late ones slower. */
export const lapSeconds = (medianHour: number): number => 40 + 2 * ((medianHour + 19) % 24);

/** Draws the group as a solar system. `show` moves to another scene; `select` highlights one member. */
export class SolarSystem {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly planets: Planet[];
  private readonly bodies: Body[];
  private readonly pulls: Map<string, number> = new Map();
  private scene: Scene;
  private selected = -1;
  private readonly fading: Fading;
  private drift = 0;
  private frame = 0;
  private last = 0;
  private visible = false;
  private width = 0;
  private height = 0;
  paused = !motionAllowed();

  constructor(
    canvas: HTMLCanvasElement,
    planets: Planet[],
    scene: Scene,
    fading: Fading = { me: -1, to: [] },
    leaving?: AbortSignal,
  ) {
    this.fading = fading;
    if (this.paused) this.drift = DRIFT;
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
    this.planets = planets;
    this.scene = scene;
    this.bodies = scene.bodies.map((b, i) => ({
      size: b.share,
      orbit: b.orbit,
      angle: (i * 2 * Math.PI) / scene.bodies.length - 0.4,
      x: 0,
      y: 0,
    }));
    for (const l of scene.links) this.pulls.set(`${l.a}-${l.b}`, l.pull);
    const resize = new ResizeObserver(() => this.resize());
    resize.observe(canvas);
    const watch = new IntersectionObserver(([entry]) => {
      this.visible = entry?.isIntersecting ?? false;
      this.run();
    });
    watch.observe(canvas);
    leaving?.addEventListener("abort", () => {
      resize.disconnect();
      watch.disconnect();
      cancelAnimationFrame(this.frame);
    });
  }

  show(scene: Scene): void {
    this.scene = scene;
    if (this.paused) this.settle(1);
    this.run();
  }

  select(who: number): void {
    this.selected = who;
    this.run();
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.run();
  }

  /** The member under a point given in CSS pixels, or -1. */
  hit(x: number, y: number): number {
    let best = -1;
    let nearest = Infinity;
    this.bodies.forEach((b, i) => {
      const d = Math.hypot(b.x - x, b.y - y) - this.radius(b);
      if (d < 12 && d < nearest) {
        nearest = d;
        best = i;
      }
    });
    return best;
  }

  private radius(b: Body): number {
    return b.size <= 0 ? 0 : 5 + Math.sqrt(b.size) * Math.min(this.width, this.height) * 0.115;
  }

  private resize(): void {
    const ratio = Math.min(2, devicePixelRatio || 1);
    this.width = this.canvas.clientWidth;
    this.height = this.canvas.clientHeight;
    this.canvas.width = Math.round(this.width * ratio);
    this.canvas.height = Math.round(this.height * ratio);
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.draw();
  }

  /** Moves every value a step towards the current scene. */
  private settle(step: number): void {
    this.scene.bodies.forEach((target, i) => {
      const body = this.bodies[i] as Body;
      body.size += (target.share - body.size) * step;
      body.orbit += (target.orbit - body.orbit) * step;
    });
    const targets = new Map(this.scene.links.map((l) => [`${l.a}-${l.b}`, l.pull]));
    for (const key of new Set([...this.pulls.keys(), ...targets.keys()])) {
      const now = this.pulls.get(key) ?? 0;
      const next = now + ((targets.get(key) ?? 0) - now) * step;
      if (next < 0.004 && !targets.has(key)) this.pulls.delete(key);
      else this.pulls.set(key, next);
    }
  }

  private run(): void {
    cancelAnimationFrame(this.frame);
    if (this.paused || !this.visible) {
      this.draw();
      return;
    }
    this.last = performance.now();
    const tick = (now: number) => {
      const seconds = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      this.bodies.forEach((b, i) => {
        b.angle += (seconds * 2 * Math.PI) / lapSeconds((this.planets[i] as Planet).medianHour);
      });
      this.drift = Math.min(DRIFT, this.drift + seconds * 0.02);
      this.settle(1 - Math.exp(-seconds * 4));
      this.draw();
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }

  private draw(): void {
    const { ctx, width, height, bodies } = this;
    if (width === 0) return;
    const cx = width / 2;
    const cy = height / 2;
    const outer = Math.min(width, height) / 2 - Math.min(width, height) * 0.085;
    const inner = outer * 0.34;
    const wide = Math.max(1, Math.min(1.7, (width / 2 - 60) / outer));
    const tall = Math.max(1, Math.min(1.5, (height / 2 - 44) / outer));
    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = "round";

    for (const [i, b] of bodies.entries()) {
      const away = this.fading.to.includes(i) ? this.drift : 0;
      const r = inner + (outer - inner) * Math.min(1, b.orbit + away);
      b.x = cx + r * wide * Math.cos(b.angle);
      b.y = cy + r * tall * Math.sin(b.angle);
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * wide, r * tall, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(244, 239, 230, 0.16)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    for (const [key, pull] of this.pulls) {
      const [a, b] = key.split("-").map((i) => bodies[Number(i)]) as [Body, Body];
      const [ia, ib] = key.split("-").map(Number);
      const on = this.selected < 0 || this.selected === ia || this.selected === ib;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = `rgba(244, 239, 230, ${on ? 0.12 + 0.6 * pull : 0.05})`;
      ctx.lineWidth = 0.5 + 6 * pull;
      ctx.stroke();
    }
    ctx.setLineDash([4, 8]);
    for (const i of this.fading.to) {
      const [a, b] = [bodies[this.fading.me], bodies[i]];
      if (!a || !b) continue;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = "#F2B8B5";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // The group's shared centre.
    ctx.beginPath();
    ctx.arc(cx, cy, inner * 0.3, 0, Math.PI * 2);
    ctx.fillStyle = PAPER;
    ctx.fill();

    const names = bodies.length <= 14;
    ctx.textAlign = "center";
    bodies.forEach((b, i) => {
      const r = this.radius(b);
      if (r < 0.5) return;
      const on = this.selected < 0 || this.selected === i;
      ctx.globalAlpha = on ? 1 : 0.45;
      ctx.beginPath();
      ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
      ctx.fillStyle = memberColour(i);
      ctx.fill();
      if (this.selected === i) {
        ctx.lineWidth = 3;
        ctx.strokeStyle = PAPER;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    });
    // Names go on top, so no planet covers them.
    bodies.forEach((b, i) => {
      const r = this.radius(b);
      if (r < 0.5) return;
      ctx.globalAlpha = this.selected < 0 || this.selected === i ? 1 : 0.45;
      if (names || this.selected === i) {
        ctx.font = sans(15, 600);
        ctx.lineWidth = 4;
        ctx.strokeStyle = INK;
        ctx.lineJoin = "round";
        const label = (this.planets[i] as Planet).name;
        const y = b.y + r + 18 > height - 4 ? b.y - r - 8 : b.y + r + 18;
        ctx.strokeText(label, b.x, y);
        ctx.fillStyle = PAPER;
        ctx.fillText(label, b.x, y);
      }
      ctx.globalAlpha = 1;
    });
  }
}
