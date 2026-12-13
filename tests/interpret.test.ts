import assert from "node:assert/strict";
import { test } from "node:test";
import { interpret } from "../lib/game/nlu/interpret.ts";
import { splitClauses } from "../lib/game/nlu/text.ts";
import type { Scope, ScopeEntity } from "../lib/game/world.ts";

const thing = (id: string, name: string, aliases: string[] = [], more: Partial<ScopeEntity> = {}): ScopeEntity => ({
  id, name, aliases, kind: "fixture", portable: false, held: false, read: false, ...more,
});
const item = { kind: "item" as const, portable: true };

const scope: Scope = {
  entities: [
    thing("desk", "writing desk", ["desk", "table"]),
    thing("shelf", "bookshelf", ["shelf", "books", "bookcase"]),
    thing("rug", "rug", ["carpet"]),
    thing("tin", "tin box", ["box", "tin"], { kind: "container" }),
    thing("music", "music box", ["box"], { kind: "container" }),
    thing("safe", "iron safe", ["safe"], { kind: "container" }),
    thing("note", "owl note", ["note", "paper"], item),
    thing("card", "fox card", ["card", "paper"], item),
    thing("lantern", "pocket lantern", ["lantern"], { ...item, held: true }),
    thing("lens", "violet lens", ["lens", "glass"], { ...item, held: true }),
    thing("door", "study door", ["door"], { kind: "exit" }),
  ],
  locks: [
    { id: "L-tin", host: "tin", type: "digits", length: 4 },
    { id: "L-music", host: "music", type: "sequence", length: 4, symbols: ["sun", "moon", "star", "comet"] },
    { id: "L-safe", host: "safe", type: "word", length: 6 },
    { id: "L-door", host: "door", type: "word", length: 5 },
  ],
};

const read = (input: string, extra: Partial<Scope> = {}) => {
  const result = interpret({ ...scope, ...extra }, splitClauses(input)[0] ?? "");
  return result.kind === "actions"
    ? result.actions.map((a) => Object.values(a).filter(Boolean).join(" ")).join("; ")
    : result.kind;
};

const cases: [string[], string, Partial<Scope>?][] = [
  [["look around", "Where am I?", "What can I see?", "describe the room", "I want to have a look around", "look"], "look"],
  [["examine the desk", "look at the table", "I want to take a closer look at the table.", "Can I inspect the writing desk?", "let me check out the desk", "I'd like to study the desk", "walk over to the desk", "desk", "what is the desk?", "examin the desk"], "examine desk"],
  [["look behind the bookshelf", "I wonder if there's anything behind the bookshelf.", "what's behind the books?", "Is there something behind the shelf?", "check behind the bookcase", "peek behind the bookshelf"], "search shelf behind"],
  [["look under the rug", "check underneath the carpet", "anything under the rug?"], "search rug under"],
  [["move the rug", "lift the carpet", "I'll pull back the rug", "roll up the rug"], "move rug"],
  [["search the desk", "rummage through the desk", "go through the desk"], "search desk"],
  [["pick up the note", "take the owl note", "grab the note please", "I pick up the note", "pocket the note with the owl"], "take note"],
  [["read the note", "I want to read the owl note", "what does the note say? read it"], "read note"],
  [["pick it up", "take it", "grab that"], "take card", { lastRef: "card" }],
  [["open the safe", "unlock the iron safe", "try to open the safe"], "open safe"],
  [["what am I carrying?", "inventory", "check my pockets", "what do I have"], "inventory"],
  [["hint", "I'm stuck", "give me a clue", "what now?", "can I get a hint please"], "hint"],
  [["4271", "the code is 4271", "enter 4-2-7-1", "try 4 2 7 1 on the tin box", "four two seven one", "set the dials to 4271", "I'll type 4271 into the box"], "answer L-tin 4271"],
  [["try the word orchid", "say orchid", "type ORCHID on the safe", "the password is orchid", "spell out orchid"], "answer L-safe orchid"],
  [["orchid", "the answer is orchid"], "answer L-safe orchid", { focusLock: "L-safe" }],
  [["press moon, star, sun, comet", "moon star sun comet", "push the moon then the star then the sun then the comet"], "answer L-music moon,star,sun,comet"],
  [["combine the lens and the lantern", "put the lens in the lantern", "attach the violet glass to the lantern", "fit the lens into the lantern"], "combine lens lantern"],
  [["use the lantern on the desk", "shine the lantern on the desk", "point the lantern at the writing desk", "search the desk with the lantern", "hold the lantern up to the desk"], "use lantern desk"],
  [["kick the door", "smash the door"], "flavor break door"],
];

test("many phrasings reach the same action", () => {
  for (const [inputs, expected, extra] of cases) {
    for (const input of inputs) assert.equal(read(input, extra), expected, `"${input}"`);
  }
});

test("compound sentences become separate clauses, noun lists do not", () => {
  assert.equal(splitClauses("Open the safe and take the note, then read it.").length, 3);
  assert.equal(splitClauses("combine the lens and the lantern").length, 1);
  assert.equal(splitClauses("press moon, star, sun, comet").length, 1);
});

test("ambiguity asks, and the reply settles it", () => {
  assert.equal(read("open the box"), "ask");
  const pending = { kind: "verb" as const, intent: { verb: "open" as const }, options: ["tin", "music"] };
  assert.equal(read("the tin one", { pending }), "open tin");
  assert.equal(read("music box", { pending }), "open music");
});

test("a hint is only spent when asked for", () => {
  assert.equal(read("open the stuck safe"), "open safe");
  assert.equal(read("I am completely stuck"), "hint");
});

test("stray words are not silently submitted as answers", () => {
  assert.equal(read("hello"), "unknown");
  assert.equal(read("banana"), "ask");
  assert.equal(read("xyzzy plugh"), "unknown");
  assert.equal(read("examine the piano"), "unknown");
});
