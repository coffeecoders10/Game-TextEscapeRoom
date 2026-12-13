/** Tokenising, typo tolerance, and splitting a sentence into separate actions. */
import { COMMON, FILLERS, PHRASES } from "./lexicon.ts";

export function normalize(input: string): string {
  return input
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\bi'd\b/g, "i would")
    .replace(/\bi'm\b/g, "i am")
    .replace(/\bi'll\b/g, "i will")
    .replace(/\blet's\b/g, "lets")
    .replace(/\b(what|where|there|that|it|here)'s\b/g, "$1 is")
    .replace(/'s\b/g, "")
    .replace(/'/g, "")
    .replace(/[^a-z0-9,.;!? -]/g, " ")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export const tokens = (text: string) => text.replace(/[,.;!?]/g, " ").split(" ").filter(Boolean);

export function stripFillers(text: string): string {
  let out = text.replace(/^[,.;!? ]+|[,.;!? ]+$/g, "");
  for (;;) {
    const filler = FILLERS.find((f) => out === f || out.startsWith(`${f} `) || out.startsWith(`${f}, `));
    if (!filler || out === filler) return out;
    out = out.slice(filler.length).replace(/^[, ]+/, "");
  }
}

const startsWithVerb = (text: string) => {
  const rest = stripFillers(text);
  return PHRASES.some(([p]) => rest === p || rest.startsWith(`${p} `));
};

/**
 * "open the drawer and take the key" is two actions; "the lens and the frame" is
 * one. A break only counts when what follows it starts with a verb.
 */
export function splitClauses(input: string): string[] {
  const parts = normalize(input).split(/(?:\s*[,.;!?]+\s*|\s+)(?:and then|then|and)\s+|\s*[.;!?]+\s*|\s*,\s*/);
  const out: string[] = [];
  for (const part of parts.map((p) => p.trim()).filter(Boolean)) {
    if (!out.length || startsWithVerb(part)) out.push(part);
    else out[out.length - 1] += ` and ${part}`;
  }
  return out.slice(0, 4);
}

/** True if the words differ by at most one edit (including a swapped pair). */
export function nearly(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length < 4 || b.length < 4 || COMMON.has(a) || Math.abs(a.length - b.length) > 1) return false;
  if (a[0] !== b[0]) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) {
    return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  }
  const [long, short] = a.length > b.length ? [a, b] : [b, a];
  return long.slice(i + 1) === short.slice(i);
}
