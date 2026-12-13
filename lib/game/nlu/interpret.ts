/**
 * Turns one clause of free text into actions. It sees only a `Scope` (what is in
 * view), decides what the player means, and never whether it will work.
 */
import type { Action, Intent, Pending, Relation } from "../types.ts";
import type { Scope, ScopeEntity, ScopeLock } from "../world.ts";
import { COMMON, NUMBERS, PHRASES, type Meaning } from "./lexicon.ts";
import { nearly, stripFillers, tokens } from "./text.ts";

export type Interpretation =
  | { kind: "actions"; actions: Action[] }
  | { kind: "ask"; question: string; pending?: Pending }
  | { kind: "unknown"; noun?: string };

const act = (...actions: Action[]): Interpretation => ({ kind: "actions", actions });

const SMALL_TALK = new Set(["hello", "hey", "thanks", "yes", "yeah", "nope", "sorry", "wow", "cool", "damn", "why", "how", "who", "dance", "sleep", "wait", "scream", "cry", "jump"]);

/* ------------------------------------------------------------ mentions --- */

interface Mention {
  start: number;
  end: number;
  candidates: ScopeEntity[];
}

const singular = (word: string) => (word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word);
const sameWord = (said: string, known: string) =>
  said === known || singular(said) === singular(known) || nearly(said, known);

/** Every stretch of words that names something in view, longest names first. */
function findMentions(words: string[], scope: Scope): Mention[] {
  const hits: Mention[] = [];
  for (const entity of scope.entities) {
    for (const phrase of [entity.name, ...entity.aliases]) {
      const want = phrase.toLowerCase().replace(/'s\b/g, "").replace(/'/g, "").split(" ");
      for (let i = 0; i + want.length <= words.length; i++) {
        if (!want.every((w, j) => sameWord(words[i + j], w))) continue;
        const span = hits.find((h) => h.start === i && h.end === i + want.length);
        if (!span) hits.push({ start: i, end: i + want.length, candidates: [entity] });
        else if (!span.candidates.includes(entity)) span.candidates.push(entity);
      }
    }
  }
  hits.sort((a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start);

  const chosen: Mention[] = [];
  for (const hit of hits) {
    if (chosen.some((c) => hit.start < c.end && c.start < hit.end)) continue;
    // "the note with the owl": another word in the sentence can narrow it down.
    if (hit.candidates.length > 1) {
      const narrowed = hit.candidates.filter((c) =>
        words.some((w, i) => (i < hit.start || i >= hit.end) && !COMMON.has(w) && c.name.split(" ").includes(w)),
      );
      if (narrowed.length) hit.candidates = narrowed;
    }
    chosen.push(hit);
  }
  return chosen.sort((a, b) => a.start - b.start);
}

/** Pick the likeliest of several things with the same name, given what is being done. */
function narrow(candidates: ScopeEntity[], meaning: Meaning | undefined, scope: Scope): ScopeEntity[] {
  const prefer = (pool: ScopeEntity[], test: (e: ScopeEntity) => boolean) => {
    const kept = pool.filter(test);
    return kept.length ? kept : pool;
  };
  let pool = candidates;
  const v = meaning?.kind === "verb" ? meaning.verb : undefined;
  if (v === "take") pool = prefer(pool, (e) => !e.held);
  if (v === "read") pool = prefer(pool, (e) => !e.read);
  if (v === "open") pool = prefer(pool, (e) => scope.locks.some((l) => l.host === e.id));
  if (v === "use" || meaning?.kind === "combine") pool = prefer(pool, (e) => e.held);
  if (pool.length > 1) pool = prefer(pool, (e) => e.id === scope.lastRef);
  return pool;
}

const which = (options: ScopeEntity[]) =>
  `Which do you mean: ${options.map((o) => `the ${o.name}`).join(" or ")}?`;

/* ------------------------------------------------------------- answers --- */

function digitsIn(words: string[]): string {
  const found = words.map((w) => (/^\d+$/.test(w) ? w : (NUMBERS[w] ?? ""))).join("");
  // A lone "one" is usually just English, not a combination.
  return found.length > 1 ? found : "";
}

function tryAnswer(
  scope: Scope,
  value: string,
  fits: ScopeLock[],
  named?: ScopeLock,
): Interpretation | undefined {
  if (named) return act({ type: "answer", lock: named.id, value });
  if (!fits.length) return undefined;
  const focused = fits.find((l) => l.id === scope.focusLock);
  if (focused || fits.length === 1) return act({ type: "answer", lock: (focused ?? fits[0]).id, value });
  const hosts = fits.map((l) => scope.entities.find((e) => e.id === l.host)!);
  return {
    kind: "ask",
    question: `Where do you want to try that: ${hosts.map((h) => `the ${h.name}`).join(" or ")}?`,
    pending: { kind: "answer", value, options: hosts.map((h) => h.id) },
  };
}

/* ------------------------------------------------------------ questions --- */

function special(text: string): Interpretation | undefined {
  const is = (re: RegExp) => re.test(text);
  if (is(/^(look|look around|look about|have a look around|take a look around|look around (the )?room|look at (the )?room|l|survey( the room)?|where am i|what can i see|what do i see|what is here|what is (in|around) (the |this )?room|what is around( me)?|describe (the |my )?(room|surroundings)|check (out )?(the |my )?(room|surroundings)|examine (the )?room|search (the )?room|what (else )?is there|explore (the )?room)\??$/))
    return act({ type: "look" });
  if (is(/^(inventory|inv|i|pockets|check (my )?(pockets|inventory|bag)|what (do|am) i (have|got|carrying|holding)( with me| on me)?|what is in my (pockets|inventory|bag|hands)|show (me )?(my )?inventory)\??$/))
    return act({ type: "inventory" });
  if (is(/\b(hint|hints|clue me|give me a clue|(am|im) (\w+ )?stuck|^stuck|no idea|what now|what next|what should i do)\b/) && !is(/\b(read|look|examine|inspect)\b/))
    return act({ type: "hint" });
  if (is(/^(help|help me|how do i play|how does this work|what can i (do|say)|instructions|commands)\??$/))
    return act({ type: "help" });
  return undefined;
}

/* ------------------------------------------------------------ the parse --- */

function findVerb(text: string): { meaning: Meaning; rest: string } | undefined {
  // At the start of the clause first, then anywhere ("the paper, read it").
  for (const anywhere of [false, true]) {
    for (const [phrase, meaning] of PHRASES) {
      const at = ` ${text} `.indexOf(` ${phrase} `);
      if (at === -1 || (!anywhere && at !== 0)) continue;
      return { meaning, rest: `${text.slice(0, at)} ${text.slice(at + phrase.length)}`.trim() };
    }
  }
  return undefined;
}

function relationIn(words: string[]): Relation | undefined {
  if (words.some((w) => ["under", "underneath", "beneath", "below"].includes(w))) return "under";
  if (words.includes("behind")) return "behind";
  if (words.some((w) => ["inside", "within", "in", "into"].includes(w))) return "inside";
  return undefined;
}

function apply(intent: Intent, target: ScopeEntity): Action {
  switch (intent.verb) {
    case "search":
      return { type: "search", target: target.id, relation: intent.relation };
    case "use":
      return intent.other
        ? { type: "use", item: intent.other, target: target.id }
        : { type: "use", item: target.id };
    case "break":
    case "eat":
    case "listen":
    case "smell":
      return { type: "flavor", verb: intent.verb, target: target.id };
    default:
      return { type: intent.verb, target: target.id };
  }
}

export function interpret(scope: Scope, clause: string): Interpretation {
  const text = stripFillers(clause.replace(/[?!.]+$/, ""));
  const words = tokens(text);
  if (!words.length) return { kind: "unknown" };

  const quick = special(text);
  if (quick) return quick;

  // "What does the note say?" is a request to read it, not to say something.
  const quoting = /\bwhat\b.*\b(say|says|written)\b/.test(text);
  const found = quoting ? { meaning: { kind: "verb", verb: "read" } as Meaning, rest: text } : findVerb(text);
  let meaning = found?.meaning;
  const mentions = findMentions(words, scope);
  const hostLock = (e: ScopeEntity) => scope.locks.find((l) => l.host === e.id);
  const namedLock = mentions.flatMap((m) => m.candidates).map(hostLock).find(Boolean);

  /* A reply to "which do you mean?" */
  if (scope.pending && !meaning) {
    const pending = scope.pending;
    const options = scope.entities.filter((e) => pending.options.includes(e.id));
    let picked = mentions.flatMap((m) => m.candidates).filter((c) => !options.length || options.includes(c));
    if (!picked.length) {
      picked = options.filter((o) => o.name.split(" ").some((part) => words.includes(part)));
    }
    if (!picked.length && options.length === 1 && /^(yes|yeah|yep|sure|do it|that one)$/.test(text)) picked = options;
    if (picked.length === 1) {
      if (pending.kind === "verb") return act(apply(pending.intent, picked[0]));
      const lock = hostLock(picked[0]);
      if (lock) return act({ type: "answer", lock: lock.id, value: pending.value });
    }
  }

  /* Buttons pressed in order. More than one such lock may be in the room. */
  const rank = (l: ScopeLock) =>
    (l.host === namedLock?.host ? 4 : 0) + (pressedOn(l).length === l.length ? 2 : 0) + (l.id === scope.focusLock ? 1 : 0);
  const pressedOn = (l: ScopeLock) => words.flatMap((w) => l.symbols!.filter((s) => singular(w) === s));
  for (const lock of scope.locks.filter((l) => l.type === "sequence").sort((a, b) => rank(b) - rank(a))) {
    const pressed = pressedOn(lock);
    const pressing = meaning?.kind === "answer" || pressed.length === words.length;
    if (pressed.length >= 2 && (pressing || pressed.length === lock.length)) {
      return act({ type: "answer", lock: lock.id, value: pressed.join(",") });
    }
    if (pressed.length === 1 && /^(press|push|tap)\b/.test(text) && scope.focusLock === lock.id) {
      return act({ type: "answer", lock: lock.id, value: pressed[0] });
    }
  }

  /* Numbers. */
  const digits = digitsIn(words);
  if (digits) {
    const locks = scope.locks.filter((l) => l.type === "digits");
    const sized = locks.filter((l) => l.length === digits.length);
    const result = tryAnswer(scope, digits, sized.length ? sized : locks, namedLock?.type === "digits" ? namedLock : undefined);
    if (result) return result;
  }

  /* Words, offered with a verb ("say echo") or on their own. */
  const wordLocks = scope.locks.filter((l) => l.type === "word");
  if (wordLocks.length && (!meaning || meaning.kind === "answer")) {
    let rest = tokens(meaning ? found!.rest : text);
    // Drop "… into the chest" from the end.
    const prep = rest.findIndex((w) => ["on", "into", "in", "at", "to", "for"].includes(w));
    if (prep > 0 && namedLock) rest = rest.slice(0, prep);
    rest = rest.filter((w, i) => !(i === 0 && ["the", "a", "an"].includes(w)));
    if (["word", "answer", "password"].includes(rest[0])) rest = rest.slice(rest[1] === "is" ? 2 : 1);
    if (["is", "as"].includes(rest[0])) rest = rest.slice(1);
    if (rest.length > 1 && ["a", "an", "the"].includes(rest[0])) rest = rest.slice(1);

    const [guess] = rest;
    const bare = !meaning && rest.length === 1 && !mentions.length && !SMALL_TALK.has(guess);
    const offered = meaning?.kind === "answer" && rest.length === 1;
    if ((bare || offered) && guess.length >= 3 && !COMMON.has(guess) && /^[a-z]+$/.test(guess)) {
      const sized = wordLocks.filter((l) => l.length === guess.length);
      const focused = wordLocks.find((l) => l.id === scope.focusLock);
      const fits = sized.length ? sized : offered && focused ? [focused] : [];
      const named = namedLock?.type === "word" ? namedLock : undefined;
      // A stray word is only an answer if the player is standing at a lock it fits.
      if (bare && !named && sized.length && focused?.length !== guess.length) {
        const hosts = sized.map((l) => scope.entities.find((e) => e.id === l.host)!);
        return {
          kind: "ask",
          question: `Is “${guess}” something you want to try on ${hosts.map((h) => `the ${h.name}`).join(" or ")}?`,
          pending: { kind: "answer", value: guess, options: hosts.map((h) => h.id) },
        };
      }
      const result = tryAnswer(scope, guess, fits, named);
      if (result) return result;
    }
  }

  /* "Is there anything behind the shelf?" */
  const asking = /\b(what|anything|something|is there|there is)\b/.test(text);
  const relation = relationIn(words);
  if (relation && (asking || !meaning) && mentions.length) {
    meaning = { kind: "verb", verb: "search", relation };
  } else if (meaning?.kind === "verb" && ["examine", "search"].includes(meaning.verb) && relation && relation !== "inside") {
    meaning = { kind: "verb", verb: "search", relation };
  }

  /* Pronouns stand for whatever was last in play. */
  const last = scope.entities.find((e) => e.id === scope.lastRef);
  const pronoun = words.findIndex((w) => ["it", "them", "that", "this", "there", "one"].includes(w));
  const resolved: Mention[] = [...mentions];
  if (last && pronoun !== -1 && !(mentions.length && words[pronoun] === "there")) {
    if (!resolved.some((m) => m.candidates.includes(last))) {
      resolved.push({ start: pronoun, end: pronoun + 1, candidates: [last] });
      resolved.sort((a, b) => a.start - b.start);
    }
  }

  if (/\b(everything|all( of)?( them| it)?)\b/.test(text) && meaning?.kind === "verb" && meaning.verb === "take") {
    const loose = scope.entities.filter((e) => e.portable && !e.held);
    if (loose.length) return act(...loose.map((e) => ({ type: "take", target: e.id }) as Action));
    return { kind: "ask", question: "There is nothing loose to pick up just now." };
  }

  if (meaning?.kind === "answer") {
    // "press the plate", "try the key on the box", "set the lens in the lantern"
    const pressing = /^(press|tap)\b/.test(text);
    meaning = pressing
      ? { kind: "verb", verb: "move" }
      : resolved.length >= 2
        ? { kind: "combine" }
        : { kind: "verb", verb: resolved[0]?.candidates[0].portable ? "use" : "examine" };
  }

  if (!resolved.length) {
    if (meaning?.kind === "verb" && ["break", "eat", "listen", "smell"].includes(meaning.verb)) {
      return act({ type: "flavor", verb: meaning.verb });
    }
    if (meaning) {
      const noun = tokens(found?.rest ?? "").filter((w) => !COMMON.has(w)).at(-1);
      if (noun) return { kind: "unknown", noun };
      const what = meaning.kind === "combine" ? "combine" : meaning.kind === "verb" ? meaning.verb : "try";
      return {
        kind: "ask",
        question: `What do you want to ${what}?`,
        pending: meaning.kind === "verb" ? { kind: "verb", intent: { verb: meaning.verb, relation: meaning.relation }, options: [] } : undefined,
      };
    }
    const noun = asking ? words.filter((w) => !COMMON.has(w)).at(-1) : undefined;
    return { kind: "unknown", noun };
  }

  /* Two things: combine them, or use one on the other. */
  const twoPart = meaning?.kind === "combine" || (meaning?.kind === "verb" && (meaning.verb === "use" || /\b(with|using)\b/.test(text)));
  if (twoPart && resolved.length >= 2) {
    const [first, second] = [resolved[0], resolved[1]].map((m) => narrow(m.candidates, meaning, scope));
    for (const group of [first, second]) {
      if (group.length > 1) return { kind: "ask", question: which(group) };
    }
    let [a, b] = [first[0], second[0]];
    // "open the box with the key", "search the desk with the lamp"
    const by = words.findIndex((w) => w === "with" || w === "using");
    if (by !== -1 && resolved[1].start > by) [a, b] = [b, a];
    if (meaning?.kind === "combine" && a.portable && b.portable) return act({ type: "combine", a: a.id, b: b.id });
    if (!a.portable && b.portable) [a, b] = [b, a];
    if (a.portable) return act({ type: "use", item: a.id, target: b.id });
  }

  const pool = narrow(resolved[0].candidates, meaning, scope);
  const intent: Intent =
    meaning?.kind === "verb"
      ? { verb: meaning.verb, relation: meaning.relation }
      : { verb: meaning?.kind === "combine" ? "use" : "examine" };
  if (pool.length > 1) {
    return { kind: "ask", question: which(pool), pending: { kind: "verb", intent, options: pool.map((e) => e.id) } };
  }

  // A bare "it" after "what do you want to shine it on?"
  if (!meaning && scope.pending?.kind === "verb") return act(apply(scope.pending.intent, pool[0]));

  // Several things named with one verb: "take the note and the card".
  if (resolved.length > 1 && meaning?.kind === "verb" && ["take", "read", "examine"].includes(meaning.verb)) {
    return act(...resolved.map((m) => apply(intent, narrow(m.candidates, meaning, scope)[0])));
  }
  return act(apply(intent, pool[0]));
}
