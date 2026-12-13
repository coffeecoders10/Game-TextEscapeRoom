/** Small shared helpers for clue writing and narration. */
import type { Motif } from "../content/themes.ts";

export const NUMBER_WORDS = [
  "no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
];

export const countLabel = (n: number) => NUMBER_WORDS[n] ?? String(n);

export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const article = (noun: string) => (/^[aeiou]/i.test(noun) ? `an ${noun}` : `a ${noun}`);

/** Reads a count back out of a scenery description. */
export const countIn = (description: string, motif: Motif) =>
  NUMBER_WORDS.findIndex(
    (w) =>
      description.includes(motif.sentence.replace("{n}", capital(w))) ||
      description.includes(motif.sentence.replace("{n}", w)),
  );
