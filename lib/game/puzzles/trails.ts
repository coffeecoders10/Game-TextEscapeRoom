/**
 * A trail is two clues that together give the combination. Every room has three,
 * and any one of them is enough. To add a new kind, write it here and list it in
 * `HARDER` or `QUICKER`; nothing else needs to change.
 */
import type { Motif, Theme } from "../content/themes.ts";
import type { Rng } from "../rng.ts";
import type { Entity, Recipe } from "../types.ts";
import { countIn } from "./kit.ts";

export interface Ctx {
  rng: Rng;
  theme: Theme;
  /** Trail id, used to namespace entity ids. */
  id: string;
  /** Stamp shared by both clues. */
  emblem: string;
  /** Four different figures, 2 to 9. */
  code: string;
  /** How many of each countable thing the room holds. */
  counts: Map<Motif, number>;
  /** Surfaces in this room that could carry hidden writing. */
  canvases: string[];
}

export type Clue = Omit<Entity, "place">;

export interface Trail {
  method: string;
  /** In plain sight from the start; points to where the second is hidden. */
  lead: Clue;
  second: Clue;
  /** Scenery that has to be read as well. */
  fixtureClues?: string[];
  recipe?: Recipe;
  product?: Clue;
  ink?: { fixture: string; tool: string; text: string };
  hints: [string, string, string];
  /** Work the combination out again from the clues alone. Used by validation. */
  derive(read: (id: string) => Entity): string;
}

type TrailMaker = (ctx: Ctx) => Trail;

const ORDINALS = ["first", "second", "third", "fourth"];

function clue(ctx: Ctx, key: string, noun: string, aliases: string[], description: string, text: string): Clue {
  const article = /^[aeiou]/.test(ctx.emblem) ? "An" : "A";
  return {
    id: `${ctx.id}-${key}`,
    name: `${ctx.emblem} ${noun}`,
    aliases: [noun, ...aliases, `${ctx.emblem} ${noun}`],
    mark: ctx.emblem,
    kind: "item",
    portable: true,
    description: `${description} ${article} ${ctx.emblem} is stamped in one corner.`,
    text,
  };
}

/* ---------------------------------------------------------------- sums --- */

const FACTS: [string, number][] = [
  ["the wheels of a bicycle", 2], ["the sides of a triangle", 3], ["the seasons of a year", 4],
  ["the fingers on one hand", 5], ["the faces of a die", 6], ["the days in a week", 7],
  ["the legs of a spider", 8],
];

const SUMS = FACTS.flatMap(([a, x]) =>
  FACTS.flatMap(([b, y]) => [
    ...(x - y >= 2 ? [{ value: x - y, text: `${a}, less ${b}` }] : []),
    ...(x + y <= 9 && a !== b ? [{ value: x + y, text: `${a}, together with ${b}` }] : []),
  ]),
);

const sums: TrailMaker = (ctx) => {
  const lines = [...ctx.code].map(
    (digit, i) => `The ${ORDINALS[i]} dial: ${ctx.rng.pick(SUMS.filter((s) => s.value === Number(digit))).text}.`,
  );
  return {
    method: "sums",
    lead: clue(ctx, "one", "sum sheet", ["sheet", "sums", "paper"], "A sheet of little sums, each labelled for a dial.", lines.slice(0, 2).join("\n")),
    second: clue(ctx, "two", "sum strip", ["strip", "sums", "paper"], "A strip torn from the foot of a sheet of sums.", lines.slice(2).join("\n")),
    hints: [
      "Each dial is described by two things everybody can count.",
      "Work out each sum in turn. The sheet gives two dials and the strip the other two.",
      `The dials read ${ctx.code}.`,
    ],
    derive: (read) =>
      `${read(`${ctx.id}-one`).text}\n${read(`${ctx.id}-two`).text}`
        .split("\n")
        .flatMap((line) => SUMS.find((s) => line.includes(`: ${s.text}.`))?.value ?? [])
        .join(""),
  };
};

/* --------------------------------------------------------------- nines --- */

const nines: TrailMaker = (ctx) => ({
  method: "nines",
  lead: clue(ctx, "one", "number slip", ["slip", "numbers", "figures", "paper"], "A slip with a short row of figures on it.", [...ctx.code].map((d) => 9 - Number(d)).join("  ")),
  second: clue(ctx, "two", "habit note", ["habit", "paper"], "A note about someone's peculiar habit with figures.", "Out of caution I never write a figure down. I write what it lacks of nine."),
  hints: [
    "The row of figures is not what you dial. Someone's habit explains the difference.",
    "Take each figure away from nine.",
    `The figures are ${ctx.code}.`,
  ],
  derive(read) {
    read(`${ctx.id}-two`);
    return read(`${ctx.id}-one`).text!.split("\n")[0].match(/\d/g)!.map((d) => 9 - Number(d)).join("");
  },
});

/* ------------------------------------------------------------- lengths --- */

const BY_LENGTH: Record<number, string[]> = {
  2: ["we", "in", "so"], 3: ["the", "old", "sea"], 4: ["dust", "rain", "keep"], 5: ["night", "clock", "stone"],
  6: ["window", "silent", "gather"], 7: ["whisper", "lantern", "evening"], 8: ["midnight", "shoulder", "remember"],
  9: ["something", "candlelit", "wandering"],
};

const lengths: TrailMaker = (ctx) => ({
  method: "lengths",
  lead: clue(ctx, "one", "word card", ["card", "words", "sentence", "paper"], "A line of words that means very little, copied out with great care.", [...ctx.code].map((d) => ctx.rng.pick(BY_LENGTH[Number(d)])).join(" ")),
  second: clue(ctx, "two", "margin ruler", ["ruler", "paper"], "A paper ruler with advice scribbled along it.", "Never mind what a sentence says. Measure it, one word at a time."),
  hints: [
    "The sentence is nonsense because the meaning was never the point.",
    "Count the letters in each word.",
    `The word lengths give ${ctx.code}.`,
  ],
  derive(read) {
    read(`${ctx.id}-two`);
    return read(`${ctx.id}-one`).text!.split("\n")[0].split(" ").map((w) => w.length).join("");
  },
});

/* ----------------------------------------------------------- deduction --- */

const EVERY_CODE = Array.from({ length: 10000 }, (_, i) => String(i).padStart(4, "0").split("").map(Number))
  .filter((d) => new Set(d).size === 4 && d.every((v) => v >= 2));

const P = "(first|second|third|fourth)";
const at = (word: string) => ORDINALS.indexOf(word);
const STATEMENTS: { re: RegExp; holds(m: RegExpMatchArray): (d: number[]) => boolean }[] = [
  { re: new RegExp(`The ${P} is exactly twice the ${P}\\.`), holds: (m) => (d) => d[at(m[1])] === 2 * d[at(m[2])] },
  { re: new RegExp(`The ${P} is (\\d) more than the ${P}\\.`), holds: (m) => (d) => d[at(m[1])] === d[at(m[3])] + Number(m[2]) },
  { re: new RegExp(`The ${P} and ${P} together make (\\d+)\\.`), holds: (m) => (d) => d[at(m[1])] + d[at(m[2])] === Number(m[3]) },
  { re: /All four together make (\d+)\./, holds: (m) => (d) => d[0] + d[1] + d[2] + d[3] === Number(m[1]) },
];

const readStatements = (text: string) =>
  text.split("\n").flatMap((line) => {
    for (const s of STATEMENTS) {
      const m = line.match(s.re);
      if (m) return [s.holds(m)];
    }
    return [];
  });

const fits = (text: string) => {
  const rules = readStatements(text);
  return EVERY_CODE.filter((d) => rules.every((holds) => holds(d)));
};

const RULE = "Four different figures, none below two.";

const deduction: TrailMaker = (ctx) => {
  const code = [...ctx.code].map(Number);
  const lines: string[] = [`All four together make ${code.reduce((a, b) => a + b, 0)}.`];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      if (i === j) continue;
      if (code[i] === 2 * code[j]) lines.push(`The ${ORDINALS[i]} is exactly twice the ${ORDINALS[j]}.`);
      if (code[i] > code[j]) lines.push(`The ${ORDINALS[i]} is ${code[i] - code[j]} more than the ${ORDINALS[j]}.`);
      if (i < j) lines.push(`The ${ORDINALS[i]} and ${ORDINALS[j]} together make ${code[i] + code[j]}.`);
    }
  }

  let open = EVERY_CODE;
  const chosen: string[] = [];
  for (const line of ctx.rng.shuffle(lines)) {
    const [holds] = readStatements(line);
    const next = open.filter(holds);
    if (next.length === open.length) continue;
    chosen.push(line);
    open = next;
    if (open.length === 1) break;
  }
  for (let i = chosen.length - 1; i >= 0; i--) {
    if (fits(chosen.filter((_, j) => j !== i).join("\n")).length === 1) chosen.splice(i, 1);
  }
  const half = Math.ceil(chosen.length / 2);

  return {
    method: "deduction",
    lead: clue(ctx, "one", "torn page", ["page", "half", "top half", "paper"], "The upper half of a page about four figures, torn straight across.", [RULE, ...chosen.slice(0, half)].join("\n")),
    second: clue(ctx, "two", "scrap", ["paper", "bottom half"], "A ragged lower half of a page, in the same handwriting as its missing top.", chosen.slice(half).join("\n")),
    hints: [
      "Both halves of the page describe the same four figures. Neither is enough alone.",
      "Start with the statement that ties two places together most tightly, then strike out what breaks another line.",
      `The figures are ${ctx.code}.`,
    ],
    derive(read) {
      const found = fits(`${read(`${ctx.id}-one`).text}\n${read(`${ctx.id}-two`).text}`);
      return found.length === 1 ? found[0].join("") : "";
    },
  };
};

/* -------------------------------------------------------------- census --- */

const census: TrailMaker = (ctx) => {
  // Four things in the room whose counts happen to spell the combination.
  const motifs = ctx.rng.take(ctx.theme.motifs, 4);
  motifs.forEach((m, i) => ctx.counts.set(m, Number(ctx.code[i])));
  const [a, b, c, d] = motifs;
  return {
    method: "census",
    lead: clue(ctx, "one", "rhyme", ["poem", "paper"], "A slip of paper carrying a scrap of doggerel.", `Count me the ${a.plural},\nthen count me the ${b.plural}.`),
    second: clue(ctx, "two", "last verse", ["verse", "paper"], "The end of a rhyme, in the same looping hand.", `After those, count the ${c.plural},\nand last of all the ${d.plural}.`),
    fixtureClues: motifs.map((m) => m.fixture),
    hints: [
      "The rhyme asks you to count. Everything it names is somewhere in this room.",
      `Examine these: the ${motifs.map((m) => ctx.theme.fixtures.find((f) => f.id === m.fixture)!.name).join(", the ")}.`,
      `The counts, in order, give ${ctx.code}.`,
    ],
    derive(read) {
      const rhyme = `${read(`${ctx.id}-one`).text}\n${read(`${ctx.id}-two`).text}`;
      return [...motifs]
        .sort((x, y) => rhyme.indexOf(x.plural) - rhyme.indexOf(y.plural))
        .map((m) => countIn(read(m.fixture).description, m))
        .join("");
    },
  };
};

/* ----------------------------------------------------------------- ink --- */

const ink: TrailMaker = (ctx) => {
  const { tool } = ctx.theme;
  const canvas = ctx.rng.pick(ctx.canvases);
  const where = ctx.theme.fixtures.find((f) => f.id === canvas)!.name;
  const writing = `In faint, glowing strokes: ${[...ctx.code].reverse().join(" ")} (and beneath, “backwards, as I wrote it”).`;
  const lit = `${ctx.id}-lit`;
  const base: Clue = { ...tool.base, id: `${ctx.id}-one`, mark: ctx.emblem, kind: "item", portable: true, text: "Scratched on the handle: “Some things are only written for a different light.”" };
  const part: Clue = { ...tool.part, id: `${ctx.id}-two`, mark: ctx.emblem, kind: "item", portable: true };
  return {
    method: "ink",
    lead: base,
    second: part,
    product: { ...tool.result, id: lit, mark: ctx.emblem, kind: "item", portable: true },
    recipe: { parts: [base.id, part.id], result: lit, text: tool.joinText },
    ink: { fixture: canvas, tool: lit, text: writing },
    fixtureClues: [canvas],
    hints: [
      "Something here is written in ink that ordinary light will not show.",
      `Fit the ${tool.part.name} to the ${tool.base.name}, then shine it on the ${where}.`,
      `The hidden writing gives ${ctx.code} once you read it in the right direction.`,
    ],
    derive: (read) => read(canvas).ink!.text.split("(")[0].match(/\d/g)!.reverse().join(""),
  };
};

/** Each room takes one of these... */
export const HARDER: TrailMaker[] = [deduction, census, ink];
/** ...and two of these. */
export const QUICKER: TrailMaker[] = [sums, nines, lengths];

export const describeSpot = (by: string, pointer: string) =>
  `Find ${pointer}, and look ${by === "on" ? "on top of" : by} it`;
