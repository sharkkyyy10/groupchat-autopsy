type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export const sans = (size: number, weight = 700): string => `${weight} ${size}px "Space Grotesk", sans-serif`;
export const mono = (size: number, weight = 500): string => `${weight} ${size}px "IBM Plex Mono", monospace`;

/** Breaks text into lines no wider than `width`. A single word that is too long is cut. */
export function wrap(ctx: Pick<Ctx, "measureText">, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (let word of text.split(/\s+/).filter(Boolean)) {
    const joined = line ? `${line} ${word}` : word;
    if (ctx.measureText(joined).width <= width) {
      line = joined;
      continue;
    }
    if (line) lines.push(line);
    while (ctx.measureText(word).width > width && word.length > 1) {
      const letters = [...word];
      let n = letters.length - 1;
      while (n > 1 && ctx.measureText(letters.slice(0, n).join("")).width > width) n--;
      lines.push(letters.slice(0, n).join(""));
      word = letters.slice(n).join("");
    }
    line = word;
  }
  if (line) lines.push(line);
  return lines;
}

/** Sets the largest font at which the text fits in `maxLines` lines, draws it, and returns the y below it. */
export function fitText(
  ctx: Ctx,
  text: string,
  box: { x: number; y: number; width: number; max: number; min: number; maxLines: number; leading?: number },
  font: (size: number) => string = sans,
): number {
  let size = box.max;
  let lines: string[] = [];
  for (; ; size = Math.max(box.min, size - 4)) {
    ctx.font = font(size);
    lines = wrap(ctx, text, box.width);
    const broken = lines.join("").length < text.replace(/\s/g, "").length;
    const cutWord = lines.length > text.trim().split(/\s+/).length;
    if ((lines.length <= box.maxLines && !broken && !cutWord) || size <= box.min) break;
  }
  if (lines.length > box.maxLines) {
    lines = lines.slice(0, box.maxLines);
    lines[box.maxLines - 1] = `${(lines[box.maxLines - 1] as string).replace(/.$/u, "")}…`;
  }
  const leading = size * (box.leading ?? 1.08);
  lines.forEach((line, i) => {
    ctx.fillText(line, box.x, box.y + size * 0.8 + i * leading);
  });
  return box.y + lines.length * leading;
}
