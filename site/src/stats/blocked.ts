import { fold } from "./chat.ts";

/**
 * Words that must not appear in an insight or in a running joke on a card: health, mental state, appearance,
 * sexuality, religion and politics, in English and French. Entries match the start of a word, without accents.
 */
const STEMS = `
health sick ill illness disease cancer chemo diabet hospital doctor therap medic pill surger pregnan disab allerg covid
sante malad cancer chimio hopital medecin medicament pilule chirurg enceinte grossesse handicap
mental depress anxi bipolar autis adhd trauma suicid insan crazy psycho narciss addict alcoholi drunk lonel
depression anxieu anxiet bipolaire folle fou dingue psy tdah toxico alcoolique ivre solitude
fat thin skinny ugly pretty beautiful handsome weight bald hot sexy attractive
gros grosse maigre moche laid laide joli belle beau poids chauve seduisant
sex gay lesbian bisexual queer trans straight porn nude horny virgin
sexe sexuel homosex lesbienne bisex hetero porno nue vierge
god jesus allah church mosque synagogue christian muslim islam jew jewish hindu buddh atheis pray religio bible quran
dieu eglise mosquee chretien musulman juif juive bouddh athee priere coran
politic vote election president minister liberal conservative socialist communist fascist racis immigra
politique election ministre gauche droite socialiste communiste fasciste
`
  .trim()
  .split(/\s+/);

/** Short stems also start harmless words ("hot" in "hotel", "ill" in "illustrate"), so those must match whole words. */
const whole = new Set(STEMS.filter((s) => s.length <= 5));
const prefixes = [...new Set(STEMS.filter((s) => s.length > 5))];

export function blockedWord(text: string): string | null {
  for (const word of fold(text).split(/[^\p{L}]+/u))
    if (whole.has(word) || prefixes.some((p) => word.startsWith(p))) return word;
  return null;
}
