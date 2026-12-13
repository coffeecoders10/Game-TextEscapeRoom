/**
 * Trails are never shown, so hints are where one gets pointed out. They follow
 * whichever trail the player is furthest along.
 */
import type { GameState, Room, Route } from "./types.ts";
import { isVisible } from "./world.ts";

interface Step {
  key: string;
  tiers: [string, string, string];
}

/** True once a clue has been picked up, read, or turned into something else. */
const got = (room: Room, state: GameState, id: string) =>
  state.held.includes(id) ||
  state.notes.includes(id) ||
  room.recipes.some((r) => r.parts.includes(id) && state.found.includes(r.result));

function stepFor(room: Room, state: GameState, route: Route, index: number): Step {
  const at = route.clues.findIndex((id) => !got(room, state, id));
  if (at === -1) return { key: `solve:${index}`, tiers: route.hints };

  const clue = room.entities[route.clues[at]];
  const key = `${index}:${clue.id}`;
  const opening = at === 0 ? `One possible trail starts with the ${clue.name}.` : `That trail continues with the ${clue.name}.`;

  if (clue.place.at === "hidden" && !isVisible(room, state, clue.id)) {
    const where = room.entities[clue.place.host];
    const action = clue.place.by === "on" ? `Take a close look at the ${where.name}.` : `Look ${clue.place.by} the ${where.name}.`;
    return { key, tiers: [`${opening} It is still hidden.`, `Give the ${where.name} your attention.`, action] };
  }
  if (clue.place.at === "locked" && !state.solved.includes(clue.place.lock)) {
    const lock = room.locks[clue.place.lock];
    const box = room.entities[lock.host];
    const tool = room.entities[lock.key!];
    return {
      key,
      tiers: [
        `What that trail needs next is shut inside the ${box.name}.`,
        `The ${tool.name} has a use.`,
        `Open the ${box.name} with the ${tool.name}.`,
      ],
    };
  }
  return {
    key,
    tiers: [opening, `Get hold of the ${clue.name} and see what it tells you.`, `Say “${clue.text ? "read" : "take"} the ${clue.name}”.`],
  };
}

function currentStep(room: Room, state: GameState): Step | undefined {
  const [puzzle] = room.puzzles;
  if (state.solved.includes(puzzle.lock)) {
    if (puzzle.lock === room.exitLock) return undefined;
    // The drawer is open: all that is left is to use what was in it.
    const key = room.entities[room.locks[room.exitLock].key!];
    return {
      key: "key",
      tiers: ["You have found what you need. Put it to use.", `The ${key.name} fits something.`, `Use the ${key.name} on the ${room.entities.exit.name}.`],
    };
  }

  const progress = (route: Route) => route.clues.filter((id) => got(room, state, id)).length / route.clues.length;
  const best = puzzle.routes.reduce((pick, route, i) => (progress(route) > progress(puzzle.routes[pick]) ? i : pick), 0);
  return stepFor(room, state, puzzle.routes[best], best);
}

/** Asking again about the same step digs one level deeper. Mutates `state`. */
export function takeHint(room: Room, state: GameState): string {
  const step = currentStep(room, state);
  if (!step) return "There is nothing left to puzzle out.";
  const previous = state.hints[step.key] ?? 0;
  const tier = Math.min(previous + 1, 3);
  if (tier > previous) {
    state.hints[step.key] = tier;
    state.hintsUsed++;
  }
  return step.tiers[tier - 1];
}
