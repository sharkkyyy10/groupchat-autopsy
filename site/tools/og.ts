// Draws the social card. Run `npm run og` after changing the wording; the PNG is committed.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";

const font = (path: string, name: string) =>
  GlobalFonts.registerFromPath(
    fileURLToPath(new URL(`../node_modules/@fontsource/${path}`, import.meta.url)),
    name,
  );
font("space-grotesk/files/space-grotesk-latin-700-normal.woff2", "Display");
font("ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2", "Mono");

const INK = "#1E1B18";
const PAPER = "#F4EFE6";
const canvas = createCanvas(1200, 630);
const g = canvas.getContext("2d");
g.fillStyle = "#CDBBE8";
g.fillRect(0, 0, 1200, 630);

// The solar system, half hidden behind the tag.
g.strokeStyle = INK;
g.lineWidth = 2;
const planets = [
  [130, 0.4, 22, "#F2B8B5"],
  [210, 5.2, 34, "#F0E199"],
  [300, 0.9, 26, "#B5DCC0"],
  [390, 5.75, 40, "#AECBEB"],
] as const;
for (const [r] of planets) {
  g.beginPath();
  g.arc(870, 315, r, 0, Math.PI * 2);
  g.stroke();
}
g.fillStyle = INK;
g.beginPath();
g.arc(870, 315, 46, 0, Math.PI * 2);
g.fill();
for (const [r, a, size, colour] of planets) {
  g.fillStyle = colour;
  g.beginPath();
  g.arc(870 + r * Math.cos(a), 315 + r * Math.sin(a), size, 0, Math.PI * 2);
  g.fill();
  g.stroke();
}

g.beginPath();
g.moveTo(110, 60);
g.lineTo(640, 60);
g.lineTo(700, 120);
g.lineTo(700, 570);
g.lineTo(50, 570);
g.lineTo(50, 120);
g.closePath();
g.fillStyle = PAPER;
g.fill();
g.lineWidth = 5;
g.stroke();
g.beginPath();
g.arc(375, 112, 17, 0, Math.PI * 2);
g.fillStyle = "#CDBBE8";
g.fill();
g.stroke();

g.fillStyle = INK;
g.font = "700 84px Display";
g.fillText("Groupchat", 96, 252);
g.fillText("Autopsy", 96, 338);
g.font = "700 34px Display";
g.fillText("The shape of your group,", 96, 430);
g.fillText("never its messages.", 96, 474);
g.font = "500 21px Mono";
g.fillText("Unlocked only when the group agrees", 96, 534);
writeFileSync(fileURLToPath(new URL("../public/og.png", import.meta.url)), await canvas.encode("png"));
