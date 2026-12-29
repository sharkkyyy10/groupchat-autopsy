// Right after a deploy, a page and its scripts can briefly come from different versions. The missing script
// then arrives as an HTML page and nothing starts. Reload a few times, with a pause, until they match.
(() => {
  const KEY = "groupchat-autopsy:reloads";
  const retry = () => {
    try {
      const n = Number(sessionStorage.getItem(KEY) ?? 0);
      if (n >= 4) return;
      sessionStorage.setItem(KEY, String(n + 1));
      setTimeout(() => location.reload(), 500 * 2 ** n);
    } catch {
      // Without storage there is no way to count, and so no safe way to retry.
    }
  };
  addEventListener("error", (e) => e.target instanceof HTMLScriptElement && retry(), true);
  addEventListener("vite:preloadError", retry);
  addEventListener("load", () => {
    if (!document.querySelector("main")) return;
    setTimeout(() => {
      try {
        sessionStorage.removeItem(KEY);
      } catch {
        // Nothing was counted.
      }
    }, 10_000);
  });
})();

// The deployed site cannot send a frame-ancestors header, so refuse to run inside another site's frame here.
if (window.top !== window.self) {
  window.stop();
  document.documentElement.replaceChildren();
}
