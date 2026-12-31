// Right after a deploy, a page and its scripts can briefly come from different versions. The missing script
// then arrives as an HTML page and nothing starts. Reload a few times, with a pause, until they match.
(() => {
  const KEY = "groupchat-autopsy:reloads";
  let waiting = false;
  // Leaving a page cuts off its loads. That is not a failure, and a reload would cancel the departure.
  let leaving = false;
  addEventListener("beforeunload", () => {
    leaving = true;
  });
  addEventListener("pageshow", () => {
    leaving = false;
  });
  const retry = () => {
    // Several scripts can fail on one page. That is still one attempt.
    if (waiting || leaving) return;
    try {
      const n = Number(sessionStorage.getItem(KEY) ?? 0);
      if (n >= 4) return;
      sessionStorage.setItem(KEY, String(n + 1));
      waiting = true;
      setTimeout(() => leaving || location.reload(), 500 * 2 ** n);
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

// The frame-ancestors header already forbids this. Copies served without that header refuse here.
if (window.top !== window.self) {
  window.stop();
  document.documentElement.replaceChildren();
}
