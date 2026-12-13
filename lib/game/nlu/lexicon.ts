/** The words the interpreter knows. Extend these to teach it new phrasing. */
import type { Relation, Verb } from "../types.ts";

export type Meaning =
  | { kind: "verb"; verb: Verb; relation?: Relation }
  | { kind: "answer" }
  | { kind: "combine" };

const verb = (v: Verb, phrases: string, relation?: Relation) =>
  phrases.split("|").map((p) => [p, { kind: "verb", verb: v, relation } as Meaning] as const);

export const PHRASES: (readonly [string, Meaning])[] = [
  ...verb("search", "look under|look underneath|look beneath|check under|check underneath|check beneath|search under|search underneath|peek under|peer under|feel under", "under"),
  ...verb("search", "look behind|check behind|search behind|peek behind|peer behind|feel behind", "behind"),
  ...verb("search", "look inside|look in|look into|check inside|check in|search inside|search in|peek inside|peek in|peer into|peer inside|reach into|reach inside|feel inside|poke around in", "inside"),
  ...verb("search", "look on top of|look on|check on top of|check the top of|check on|search on top of", "on"),
  ...verb("search", "search through|search|rummage through|rummage in|rummage|sift through|explore|ransack|go through|feel around"),
  ...verb("examine", "take a closer look at|take a good look at|take a look at|have a closer look at|have a look at|get a closer look at|look closely at|look closer at|look carefully at|look at|look over|examine|inspect|study|check out|check|observe|view|describe|investigate|consider|go over to|go to|go towards|go toward|walk over to|walk up to|walk to|head over to|head to|head towards|move closer to|move over to|move towards|move toward|move to|approach|focus on|see|look"),
  ...verb("take", "pick up|take|grab|collect|pocket|retrieve|snatch|gather|get|pick|keep|hold on to"),
  ...verb("open", "cut open|cut|untie|pry open|open up|open|unlock|unbolt|unfasten|unlatch|unfold"),
  ...verb("close", "close|shut"),
  ...verb("read", "read through|read|decipher|peruse|skim"),
  ...verb("move", "pull back|pull up|pull aside|pull away|lift up|turn over|flip over|move aside|move|lift|push|pull|shift|slide|drag|tilt|tip|flip|roll up|raise|unhook"),
  ...verb("use", "wind|crank|shine|point|aim|use|apply|insert|hold up|hold|light|give"),
  ...verb("break", "break|smash|kick|punch|hit|destroy|force|burn|tear"),
  ...verb("eat", "eat|drink|taste|lick|swallow"),
  ...verb("listen", "listen to|listen|hear"),
  ...verb("smell", "smell|sniff"),
  ...["combine", "join", "connect", "attach", "assemble", "fit", "fix", "mix", "screw", "slot", "put", "place"].map(
    (p) => [p, { kind: "combine" } as Meaning] as const,
  ),
  ...[
    "enter", "type in", "type", "input", "key in", "dial in", "dial", "set the dials to", "set the wheels to", "set the lock to",
    "set", "turn the dials to", "turn the wheels to", "spin the wheels to", "try the code", "try the word", "try the combination",
    "try", "say the word", "say", "speak", "shout", "whisper", "spell out", "spell", "guess", "answer", "press", "tap",
    "the answer is", "the code is", "the word is", "the password is", "the combination is", "password is", "code is",
  ].map((p) => [p, { kind: "answer" } as Meaning] as const),
];

/** Longest first, so "take a look at" wins over "take". */
PHRASES.sort((a, b) => b[0].split(" ").length - a[0].split(" ").length || b[0].length - a[0].length);

/** Conversational padding that carries no intent. */
export const FILLERS = [
  "i want to", "i would like to", "i would love to", "i need to", "i am going to", "i am gonna", "i will", "i shall",
  "i wish to", "i think i will", "i think i should", "i think we should", "i think", "i guess", "i wonder if", "i wonder whether",
  "i wonder", "i decide to", "i try to", "i attempt to", "i carefully", "i", "let me", "let us", "lets", "can i", "can you",
  "could i", "could you", "may i", "should i", "shall i", "would you", "maybe", "perhaps", "please", "okay", "ok", "alright",
  "now", "then", "also", "and", "first", "next", "just", "hmm", "um", "uh", "well", "so", "try to", "try and", "go ahead and",
  "carefully", "gently", "quickly", "quietly", "slowly", "to",
];

export const NUMBERS: Record<string, string> = {
  zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9",
};

/** Never fuzzy-matched to an object name. */
export const COMMON = new Set([
  "the", "a", "an", "at", "of", "on", "in", "to", "into", "onto", "with", "and", "or", "is", "are", "it", "this", "that",
  "them", "my", "your", "there", "here", "what", "whats", "which", "some", "any", "anything", "something", "around", "under",
  "behind", "inside", "over", "look", "take", "read", "open", "move", "one", "word", "code", "please", "again", "closer",
]);
