/**
 * A trail is one self-sufficient way to the answer, written as two halves. The
 * generator either scatters the halves (one in plain sight pointing at the
 * other) or locks both on a single card inside a box. Players are never told
 * which clues belong together.
 *
 * To add a kind of trail, write it here and list it in `METHODS`.
 */
import { ACROSTIC, WORDS } from "../content/words.ts";
import type { Motif, Theme } from "../content/themes.ts";
import type { Rng } from "../rng.ts";
import type { Entity } from "../types.ts";
import { countIn } from "./kit.ts";

/** figures: a four-dial door. word: letter wheels. slot: which numbered drawer holds the key. */
export type AnswerKind = "figures" | "word" | "slot";

export interface Ctx {
  rng: Rng;
  theme: Theme;
  /** What every trail must arrive at. */
  answer: string;
  /** How many of each countable thing the room holds. */
  counts: Map<Motif, number>;
}

export interface Half {
  noun: string;
  aliases: string[];
  description: string;
  text: string;
}

export interface Trail {
  halves: [Half, Half];
  /** Scenery that has to be read as well. */
  scenery?: string[];
  hints: [string, string, string];
  /** Work the answer out again from the writing alone. Used by validation. */
  derive(writing: string, read: (id: string) => Entity): string;
}

export interface Method {
  name: string;
  /** Harder ones take a real moment of thought. */
  hard: boolean;
  kinds: AnswerKind[];
  make(ctx: Ctx): Trail;
}

const ORDINALS = ["first", "second", "third", "fourth"];

const half = (noun: string, aliases: string[], description: string, text: string): Half => ({
  noun,
  aliases,
  description,
  text,
});

const solution = (answer: string) => `It comes to ${answer}.`;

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

const sums: Method = {
  name: "sums",
  hard: false,
  kinds: ["figures", "slot"],
  make(ctx) {
    const lines = [...ctx.answer].map(
      (digit, i) => `The ${ORDINALS[i]} figure: ${ctx.rng.pick(SUMS.filter((s) => s.value === Number(digit))).text}.`,
    );
    const cut = Math.ceil(lines.length / 2);
    return {
      halves: [
        half("sum sheet", ["sheet", "sums", "paper"], "A sheet of little sums.", lines.slice(0, cut).join("\n")),
        half("sum strip", ["strip", "paper"], "A strip torn from the foot of a sheet of sums.", lines.slice(cut).join("\n")),
      ],
      hints: [
        "Each figure is described by two things everybody can count.",
        "Work out each sum in turn, and keep them in the order given.",
        solution(ctx.answer),
      ],
      derive: (writing) =>
        writing
          .split("\n")
          .flatMap((line) => SUMS.find((s) => line.includes(`figure: ${s.text}.`))?.value ?? [])
          .join(""),
    };
  },
};

/* --------------------------------------------------------------- nines --- */

const nines: Method = {
  name: "nines",
  hard: false,
  kinds: ["figures", "slot"],
  make: (ctx) => ({
    halves: [
      half("number slip", ["slip", "numbers", "paper"], "A slip with a short row of figures on it.", [...ctx.answer].map((d) => 9 - Number(d)).join("  ")),
      half("habit note", ["habit", "paper"], "A note about someone's peculiar habit with figures.", "Out of caution I never write a figure down. I write what it lacks of nine."),
    ],
    hints: [
      "The row of figures is not the answer as it stands. Someone's habit explains the difference.",
      "Take each figure away from nine.",
      solution(ctx.answer),
    ],
    derive: (writing) => writing.split("\n")[0].match(/\d/g)!.map((d) => 9 - Number(d)).join(""),
  }),
};

/* ------------------------------------------------------------- lengths --- */

const BY_LENGTH: Record<number, string[]> = {
  2: ["we", "in", "so"], 3: ["the", "old", "sea"], 4: ["dust", "rain", "keep"], 5: ["night", "clock", "stone"],
  6: ["window", "silent", "gather"], 7: ["whisper", "lantern", "evening"], 8: ["midnight", "shoulder", "remember"],
  9: ["something", "candlelit", "wandering"],
};

const lengths: Method = {
  name: "lengths",
  hard: false,
  kinds: ["figures", "slot"],
  make: (ctx) => ({
    halves: [
      half("copied line", ["line", "sentence", "paper"], "A line of words that means very little, copied out with great care.", [...ctx.answer].map((d) => ctx.rng.pick(BY_LENGTH[Number(d)])).join(" ")),
      half("paper ruler", ["ruler"], "A paper ruler with advice scribbled along it.", "Never mind what a line says. Measure it, one word at a time."),
    ],
    hints: [
      "The words are nonsense because their meaning was never the point.",
      "Count the letters in each word.",
      solution(ctx.answer),
    ],
    derive: (writing) => writing.split("\n")[0].split(" ").map((w) => w.length).join(""),
  }),
};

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

const deduction: Method = {
  name: "deduction",
  hard: true,
  kinds: ["figures"],
  make(ctx) {
    const code = [...ctx.answer].map(Number);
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
    const cut = Math.ceil(chosen.length / 2);

    return {
      halves: [
        half("torn page", ["page", "top half", "paper"], "The upper half of a page about four figures, torn straight across.", [RULE, ...chosen.slice(0, cut)].join("\n")),
        half("scrap", ["bottom half", "paper"], "A ragged lower half of a page.", chosen.slice(cut).join("\n")),
      ],
      hints: [
        "Every line describes the same four figures. You need all of them together.",
        "Start with the line that ties two places together most tightly, then strike out what breaks another.",
        solution(ctx.answer),
      ],
      derive(writing) {
        const found = fits(writing);
        return found.length === 1 ? found[0].join("") : "";
      },
    };
  },
};

/* -------------------------------------------------------------- census --- */

const census: Method = {
  name: "census",
  hard: true,
  kinds: ["figures", "slot"],
  make(ctx) {
    // Things in the room whose counts happen to spell the answer.
    const motifs = ctx.rng.take(ctx.theme.motifs, ctx.answer.length);
    motifs.forEach((m, i) => ctx.counts.set(m, Number(ctx.answer[i])));
    const cut = Math.ceil(motifs.length / 2);
    const ask = (list: Motif[]) => list.map((m) => `count me the ${m.plural}`).join(",\nthen ");
    return {
      halves: [
        half("rhyme", ["poem", "paper"], "A slip of paper carrying a scrap of doggerel.", `First ${ask(motifs.slice(0, cut))}.`),
        half("last verse", ["verse", "paper"], "The end of a rhyme, in a looping hand.", `After that, ${ask(motifs.slice(cut))}.`),
      ],
      scenery: motifs.map((m) => m.fixture),
      hints: [
        "The rhyme asks you to count. Everything it names is somewhere in this room.",
        `Examine these: the ${motifs.map((m) => ctx.theme.fixtures.find((f) => f.id === m.fixture)!.name).join(", the ")}.`,
        solution(ctx.answer),
      ],
      derive: (writing, read) =>
        [...motifs]
          .sort((x, y) => writing.indexOf(x.plural) - writing.indexOf(y.plural))
          .map((m) => countIn(read(m.fixture).description, m))
          .join(""),
    };
  },
};

/* -------------------------------------------------------------- riddle --- */

const riddle: Method = {
  name: "riddle",
  hard: true,
  kinds: ["word"],
  make(ctx) {
    const [first, second] = WORDS.find((w) => w.word === ctx.answer)!.riddle;
    return {
      halves: [
        half("riddle card", ["card", "riddle"], "A card with the beginning of a riddle.", first),
        half("torn corner", ["corner", "riddle"], "A corner torn from a card, in the same hand.", second),
      ],
      hints: [
        `It is a riddle, and the answer has ${ctx.answer.length} letters.`,
        `The word begins with ${ctx.answer[0]}.`,
        `The word is ${ctx.answer}.`,
      ],
      derive: (writing) => WORDS.find((w) => w.riddle.every((line) => writing.includes(line)))?.word ?? "",
    };
  },
};

/* ------------------------------------------------------------ acrostic --- */

const acrostic: Method = {
  name: "acrostic",
  hard: false,
  kinds: ["word"],
  make(ctx) {
    const spare = new Map<string, string[]>();
    const lines = [...ctx.answer].map((letter) => {
      if (!spare.has(letter)) spare.set(letter, ctx.rng.shuffle(ACROSTIC[letter]));
      return spare.get(letter)!.pop()!;
    });
    return {
      halves: [
        half("poem", ["verses", "paper"], "A short poem, not a very good one.", lines.join("\n")),
        half("margin note", ["margin", "note"], "A narrow offcut with a critic's remark on it.", "Do not read across. My poems only mean something down the left edge."),
      ],
      hints: [
        "The poem says nothing. Look at how its lines begin.",
        "Take the first letter of every line, from the top.",
        `The word is ${ctx.answer}.`,
      ],
      derive: (writing) => writing.split("\n").slice(0, ctx.answer.length).map((l) => l[0]).join(""),
    };
  },
};

/* --------------------------------------------------------------- shift --- */

const shifted = (word: string, by: number) =>
  [...word].map((c) => String.fromCharCode(65 + ((c.charCodeAt(0) - 65 + by + 26) % 26))).join("");

const STEPS = ["one place", "two places", "three places"];

const shift: Method = {
  name: "shift",
  hard: true,
  kinds: ["word"],
  make(ctx) {
    const by = ctx.rng.int(1, 3);
    return {
      halves: [
        half("gibberish tag", ["gibberish"], "A luggage tag lettered in capitals that spell nothing.", [...shifted(ctx.answer, by)].join(" ")),
        half("cipher note", ["cipher", "note"], "A note on keeping things private.", `I move every letter ${STEPS[by - 1]} onward in the alphabet. To read me, walk them back.`),
      ],
      hints: [
        "The letters have each been moved by the same amount.",
        `Step every letter ${STEPS[by - 1]} back through the alphabet.`,
        `The word is ${ctx.answer}.`,
      ],
      derive(writing) {
        const step = STEPS.findIndex((s) => writing.includes(`letter ${s} onward`)) + 1;
        return shifted(writing.split("\n")[0].replaceAll(" ", ""), -step);
      },
    };
  },
};

/* ------------------------------------------------------------- numbers --- */

const numbers: Method = {
  name: "numbers",
  hard: false,
  kinds: ["word"],
  make: (ctx) => ({
    halves: [
      half("numbered ticket", ["ticket", "paper"], "A cloakroom ticket with far too many numbers on it.", [...ctx.answer].map((c) => c.charCodeAt(0) - 64).join(" - ")),
      half("schoolroom card", ["schoolroom", "card"], "A child's card of the alphabet, much thumbed.", "A is one, B is two, and so on until Z."),
    ],
    hints: [
      "Each number stands for something in a familiar order.",
      "Each number is a letter's place in the alphabet.",
      `The word is ${ctx.answer}.`,
    ],
    derive: (writing) => writing.split("\n")[0].match(/\d+/g)!.map((n) => String.fromCharCode(64 + Number(n))).join(""),
  }),
};

export const METHODS: Method[] = [sums, nines, lengths, deduction, census, riddle, acrostic, shift, numbers];

export const describeSpot = (by: string, pointer: string) =>
  `Find ${pointer}, and look ${by === "on" ? "on top of" : by} it`;
