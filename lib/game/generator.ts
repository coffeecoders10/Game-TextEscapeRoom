/**
 * A room is one way out and three separate trails to it, never labelled. The way
 * out changes daily: a number code, a word, or a key that has to be found.
 * One trail each day is shut in a box that needs a tool to open.
 */
import { THEMES } from "./content/themes.ts";
import { WORDS } from "./content/words.ts";
import { article, capital, countLabel, NUMBER_WORDS } from "./puzzles/kit.ts";
import { describeSpot, METHODS, type AnswerKind, type Ctx } from "./puzzles/trails.ts";
import { createRng, type Rng } from "./rng.ts";
import type { Entity, Lock, Recipe, Relation, Room, Route } from "./types.ts";

/** Bump when a change would make saved games inconsistent with new rooms. */
export const GENERATOR_VERSION = 5;

/** Consecutive days take consecutive kinds, so any three days show all of them. */
export const KINDS: AnswerKind[] = ["figures", "word", "slot"];

export interface Composition {
  room: Room;
  kind: AnswerKind;
  /** Per puzzle and route: recompute the answer from that route's clues alone. */
  derive: Record<string, (() => string)[]>;
}

export const generateRoom = (seed: string, day = 0): Room => compose(seed, day).room;

const wrap = (i: number, length: number) => ((i % length) + length) % length;

/** One trail to scatter that takes thought, one to scatter that is quick, one to box up. */
function chooseMethods(rng: Rng, kind: AnswerKind) {
  const usable = METHODS.filter((m) => m.kinds.includes(kind));
  const hard = rng.pick(usable.filter((m) => m.hard));
  const [quick, boxed] = rng.shuffle(usable.filter((m) => !m.hard));
  return { hard, quick, boxed };
}

export function compose(seed: string, day = 0): Composition {
  const rng = createRng(`${GENERATOR_VERSION}:${seed}`);
  // Themes rotate by day so that neighbouring days never look alike.
  const theme = THEMES[wrap(day, THEMES.length)];
  const kind = KINDS[wrap(day, KINDS.length)];

  // Only the furniture that has something to count: a room small enough to search quickly.
  const fixtures = theme.fixtures.filter((f) => theme.motifs.some((m) => m.fixture === f.id));
  const canvases = theme.canvases.filter((id) => fixtures.some((f) => f.id === id));
  const answer =
    kind === "word" ? rng.pick(WORDS).word : rng.take([2, 3, 4, 5, 6, 7, 8, 9], kind === "slot" ? 2 : 4).join("");
  const counts = new Map(theme.motifs.map((m) => [m, rng.int(2, 9)]));
  const ctx: Ctx = { rng, theme, answer, counts };

  const entities: Record<string, Entity> = {};
  const recipes: Recipe[] = [];
  const add = (entity: Entity) => {
    if (entities[entity.id]) throw new Error(`two entities share the id "${entity.id}"`);
    entities[entity.id] = entity;
  };

  const methods = chooseMethods(rng, kind);
  // Some days the revealing light stands in for the harder scattered trail.
  const useInk = rng.int(1, 10) <= 3;
  const loose = (useInk ? [methods.quick] : [methods.hard, methods.quick]).map((m) => ({ name: m.name, trail: m.make(ctx) }));
  const boxed = { name: methods.boxed.name, trail: methods.boxed.make(ctx) };

  // Furniture is described after the trails, which may have set the counts.
  for (const fixture of fixtures) {
    const counted = theme.motifs
      .filter((m) => m.fixture === fixture.id)
      .map((m) => capital(m.sentence.replace("{n}", NUMBER_WORDS[counts.get(m)!])));
    add({
      id: fixture.id,
      name: fixture.name,
      aliases: fixture.aliases,
      kind: "fixture",
      description: [fixture.description, ...counted].join(" "),
      place: { at: "room" },
    });
  }

  // One hiding place per trail, never two in the same piece of furniture.
  const spots = rng.take(fixtures, 3).map((fixture) => ({ fixture, by: rng.pick(fixture.hides) as Relation }));
  let used = 0;
  const hide = () => {
    const { fixture, by } = spots[used++];
    return { place: { at: "hidden" as const, host: fixture.id, by }, pointer: describeSpot(by, fixture.pointer) };
  };

  const item = (id: string, name: string, aliases: string[], description: string) => ({
    id,
    name,
    aliases,
    kind: "item" as const,
    portable: true,
    description,
  });

  const routes: Route[] = [];
  const derive: (() => string)[] = [];
  const read = (id: string) => entities[id];

  loose.forEach(({ name, trail }, i) => {
    const [first, second] = trail.halves;
    const ids = [`r${i}-lead`, `r${i}-rest`];
    const spot = hide();
    add({
      ...item(ids[0], first.noun, first.aliases, first.description),
      text: `${first.text}\n\nScrawled underneath: “The rest is waiting. ${spot.pointer}.”`,
      place: { at: "room" },
    });
    add({ ...item(ids[1], second.noun, second.aliases, second.description), text: second.text, place: spot.place });
    routes.push({ method: name, clues: ids, scenery: trail.scenery, hints: trail.hints });
    derive.push(() => trail.derive(`${first.text}\n${entities[ids[1]].text}`, read));
  });

  if (useInk) {
    const { tool } = theme;
    const canvas = rng.pick(canvases);
    const spot = hide();
    const ids = ["ink-base", "ink-part"];
    add({
      ...tool.base,
      id: ids[0],
      kind: "item",
      portable: true,
      text: `Scratched on the handle: “Some things are only written for a different light. The missing piece? ${spot.pointer}.”`,
      place: { at: "room" },
    });
    add({ ...tool.part, id: ids[1], kind: "item", portable: true, place: spot.place });
    add({ ...tool.result, id: "ink-lit", kind: "item", portable: true, place: { at: "combined" } });
    recipes.push({ parts: [ids[0], ids[1]], result: "ink-lit", text: tool.joinText });
    const host = entities[canvas];
    host.ink = {
      tool: "ink-lit",
      text: `In faint, glowing strokes: ${[...answer].reverse().join(" ")} (and beneath, “backwards, as I wrote it”).`,
    };
    host.description += " One patch of it has been wiped unusually clean.";
    routes.push({
      method: "ink",
      clues: ids,
      scenery: [canvas],
      hints: [
        "Something here is written in ink that ordinary light will not show.",
        `Fit the ${tool.part.name} to the ${tool.base.name}, then shine it on the ${host.name}.`,
        `The hidden writing gives ${answer} once you read it in the right direction.`,
      ],
    });
    derive.push(() => read(canvas).ink!.text.split(":")[1].split("(")[0].match(/[A-Z0-9]/g)!.reverse().join(""));
  }

  /* The boxed trail: a tag says what is shut away and where the tool is. */
  const spot = hide();
  const { box, opener } = theme.strongbox;
  const [first, second] = boxed.trail.halves;
  const boxedIds = ["box-tag", "box-tool", "box-letter"];
  add({
    ...item(boxedIds[0], "scrawled tag", ["tag", "label"], `A paper tag that has come loose from the ${box.name}.`),
    text: `“I shut it in the ${box.name}, and put the ${opener.name} away. ${spot.pointer}.”`,
    place: { at: "room" },
  });
  add({ ...item(boxedIds[1], opener.name, opener.aliases, opener.description), place: spot.place });
  add({ id: "box", name: box.name, aliases: box.aliases, kind: "container", lock: "lock-box", description: box.description, place: { at: "room" } });
  add({
    ...item(boxedIds[2], "folded letter", ["letter", "paper"], "A letter folded small to fit."),
    text: `${first.text}\n${second.text}`,
    place: { at: "locked", lock: "lock-box" },
  });
  routes.push({ method: boxed.name, clues: boxedIds, scenery: boxed.trail.scenery, hints: boxed.trail.hints });
  derive.push(() => boxed.trail.derive(entities[boxedIds[2]].text!, read));

  /* The way out. */
  const locks: Record<string, Lock> = {
    "lock-box": { id: "lock-box", host: "box", type: "key", key: boxedIds[1], answer: "", length: 0, openText: theme.strongbox.openText },
  };
  const exit = (lock: Lock, mechanism: string) => {
    locks[lock.id] = lock;
    add({
      id: "exit",
      name: theme.exit.name,
      aliases: theme.exit.aliases,
      kind: "exit",
      lock: lock.id,
      description: `${theme.exit.description} ${mechanism}`,
      place: { at: "room" },
    });
  };

  const base = { id: "lock-exit", host: "exit", openText: "The last wheel settles into place." };
  let wants: string;
  if (kind === "figures") {
    wants = `${capital(countLabel(answer.length))} figures.`;
    exit({ ...base, type: "digits", answer, length: answer.length }, `It carries ${countLabel(answer.length)} numbered dials.`);
  } else if (kind === "word") {
    wants = `A word of ${countLabel(answer.length)} letters.`;
    exit({ ...base, type: "word", answer, length: answer.length }, `It carries ${countLabel(answer.length)} letter wheels.`);
  } else {
    wants = "A key.";
    const { cabinet, key } = theme;
    exit(
      { id: "lock-exit", host: "exit", type: "key", key: "exit-key", answer: "", length: 0, openText: "The key turns with a heavy clunk." },
      "It has a single keyhole, and no key in it.",
    );
    locks["lock-slot"] = {
      id: "lock-slot",
      host: "slots",
      type: "digits",
      slot: cabinet.slot,
      answer,
      length: answer.length,
      openText: `The ${cabinet.slot} slides out, heavier than the rest.`,
    };
    add({ id: "slots", name: cabinet.name, aliases: cabinet.aliases, kind: "container", lock: "lock-slot", description: cabinet.description, place: { at: "room" } });
    add({ ...item("exit-key", key.name, key.aliases, key.description), place: { at: "locked", lock: "lock-slot" } });
  }

  const room: Room = {
    day,
    seed,
    themeId: theme.id,
    title: theme.title,
    wants,
    intro: [
      theme.intro.join(" "),
      kind === "slot"
        ? `The ${theme.exit.name} has a keyhole and no key. Against one wall stands ${article(theme.cabinet.name)}, and only one ${theme.cabinet.slot} in it is worth opening.`
        : `The ${theme.exit.name} is waiting for ${wants.charAt(0).toLowerCase()}${wants.slice(1, -1)}. Odds and ends lie about where someone left them.`,
    ],
    escapeText: theme.escapeText,
    entities,
    locks,
    recipes,
    puzzles: [{ id: "exit", lock: kind === "slot" ? "lock-slot" : "lock-exit", routes }],
    exitLock: "lock-exit",
    ambience: theme.ambience,
  };

  return { room, kind, derive: { exit: derive } };
}
