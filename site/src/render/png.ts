import { type Card, HEIGHT, WIDTH } from "./cards.ts";

/** Canvas text only uses web fonts that are already loaded, including the accented ranges a name may need. */
export async function loadFonts(sample: string): Promise<void> {
  const faces = ['700 40px "Space Grotesk"', '400 40px "Space Grotesk"', '500 24px "IBM Plex Mono"'];
  await Promise.all(faces.map((face) => document.fonts.load(face, sample))).catch(() => {});
}

/** Renders a card to a 1080 × 1350 PNG on this device. */
export async function toPng(card: Card): Promise<File> {
  const canvas = new OffscreenCanvas(WIDTH, HEIGHT);
  card.draw(canvas.getContext("2d") as OffscreenCanvasRenderingContext2D);
  const blob = await canvas.convertToBlob({ type: "image/png" });
  return new File([blob], `groupchat-autopsy-${card.id}.png`, { type: "image/png" });
}

export function download(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const canShare = (file: File): boolean => navigator.canShare?.({ files: [file] }) ?? false;
