const query = matchMedia("(prefers-reduced-motion: reduce)");

/** Mirrors the reduced-motion setting on <html data-motion>, where the styles and the tests read it. */
export function watchMotion(): void {
  const apply = () => {
    document.documentElement.dataset.motion = query.matches ? "off" : "on";
  };
  apply();
  query.addEventListener("change", apply);
}

export const motionAllowed = (): boolean => !query.matches;
