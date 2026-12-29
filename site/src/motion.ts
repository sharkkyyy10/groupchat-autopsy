const query = (): MediaQueryList => matchMedia("(prefers-reduced-motion: reduce)");

/** Mirrors the reduced-motion setting on <html data-motion>, where the styles and the tests read it. */
export function watchMotion(): void {
  const setting = query();
  const apply = () => {
    document.documentElement.dataset.motion = setting.matches ? "off" : "on";
  };
  apply();
  setting.addEventListener("change", apply);
}

export const motionAllowed = (): boolean => !query().matches;
