import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/600.css";
import "@fontsource/space-grotesk/700.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./style.css";
import { watchMotion } from "./motion.ts";
import { start } from "./router.ts";

watchMotion();
const app = document.getElementById("app");
if (app) start(app);
