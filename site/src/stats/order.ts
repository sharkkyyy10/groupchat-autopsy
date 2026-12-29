/** Orders names by code unit, so ties resolve the same way in every browser and locale. */
export const compareNames = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
