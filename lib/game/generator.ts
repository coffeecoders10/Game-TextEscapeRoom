/**
 * A room is one door with a four-figure combination, and three separate trails
 * of two clues each that lead to it.
 */
import { THEMES } from "./content/themes.ts";
import { article, capital, NUMBER_WORDS } from "./puzzles/kit.ts";
import { describeSpot, HARDER, QUICKER, type Ctx } from "./puzzles/trails.ts";
import { createRng } from "./rng.ts";
import type { Entity, Recipe, Relation, Room } from "./types.ts";

/** Bump when a change would make saved games inconsistent with new rooms. */
export const GENERATOR_VERSION = 4;

export interface Composition {
  room: Room;
  /** Per puzzle and route: recompute the answer from that route's clues alone. */
  derive: Record<string, (() => string)[]>;
}

export const generateRoom = (seed: string, day = 0): Room => compose(seed, day).room;

export function compose(seed: string, day = 0): Composition {
  const rng = createRng(`${GENERATOR_VERSION}:${seed}`);
  // Themes rotate by day so that neighbouring days never look alike.
  const theme = THEMES[((day % THEMES.length) + THEMES.length) % THEMES.length];

  // Only the furniture that has something to count: a room small enough to search quickly.
  const fixtures = theme.fixtures.filter((f) => theme.motifs.some((m) => m.fixture === f.id));
  const canvases = theme.canvases.filter((id) => fixtures.some((f) => f.id === id));
  const code = rng.take([2, 3, 4, 5, 6, 7, 8, 9], 4).join("");
  const counts = new Map(theme.motifs.map((m) => [m, rng.int(2, 9)]));
  const emblems = rng.take(theme.emblems, 3);
  const makers = rng.shuffle([rng.pick(HARDER), ...rng.take(QUICKER, 2)]);
  const trails = makers.map((make, i) => {
    const ctx: Ctx = { rng, theme, id: `t${i}`, emblem: emblems[i], code, counts, canvases };
    return make(ctx);
  });

  const entities: Record<string, Entity> = {};
  const recipes: Recipe[] = [];
  const add = (entity: Entity) => {
    entities[entity.id] = entity;
  };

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
  const spots = rng.take(fixtures, trails.length).map((fixture) => ({
    fixture,
    by: rng.pick(fixture.hides) as Relation,
  }));

  trails.forEach((trail, i) => {
    const { fixture, by } = spots[i];
    const pointer = `Scrawled underneath: “The rest is waiting. ${describeSpot(by, fixture.pointer)}.”`;
    add({ ...trail.lead, text: `${trail.lead.text}\n\n${pointer}`, place: { at: "room" } });
    add({ ...trail.second, place: { at: "hidden", host: fixture.id, by } });
    if (trail.product) add({ ...trail.product, place: { at: "combined" } });
    if (trail.recipe) recipes.push(trail.recipe);
    if (trail.ink) {
      const canvas = entities[trail.ink.fixture];
      canvas.ink = { tool: trail.ink.tool, text: trail.ink.text };
      canvas.description += " One patch of it has been wiped unusually clean.";
    }
  });

  add({
    id: "exit",
    name: theme.exit.name,
    aliases: theme.exit.aliases,
    kind: "exit",
    lock: "lock-exit",
    description: `${theme.exit.description} One combination opens it, and there are three ways to work it out.`,
    place: { at: "room" },
  });

  const leads = trails.map((t) => article(t.lead.name));
  const room: Room = {
    day,
    seed,
    themeId: theme.id,
    title: theme.title,
    intro: [
      theme.intro.join(" "),
      `The ${theme.exit.name} wants four figures. Three things catch your eye: ${leads[0]}, ${leads[1]} and ${leads[2]}. Each begins a trail of its own, and any one trail is enough.`,
    ],
    escapeText: theme.escapeText,
    entities,
    locks: {
      "lock-exit": {
        id: "lock-exit",
        host: "exit",
        type: "digits",
        answer: code,
        length: code.length,
        openText: "The last dial settles into place.",
      },
    },
    recipes,
    puzzles: [
      {
        id: "exit",
        lock: "lock-exit",
        routes: trails.map((t) => ({
          method: t.method,
          clues: [t.lead.id, t.second.id, ...(t.fixtureClues ?? [])],
          needs: [],
          hints: t.hints,
        })),
      },
    ],
    exitLock: "lock-exit",
    ambience: theme.ambience,
  };

  const read = (id: string) => entities[id];
  return { room, derive: { exit: trails.map((t) => () => t.derive(read)) } };
}
