/** Hints follow the player: they are about the next thing that can actually be done. */
import type { GameState, Puzzle, Room } from "./types.ts";
import { isVisible } from "./world.ts";

export function nextPuzzle(room: Room, state: GameState): Puzzle | undefined {
  const lockOf = (id: string) => room.puzzles.find((q) => q.id === id)!.lock;
  const open = room.puzzles.filter(
    (p) =>
      !state.solved.includes(p.lock) &&
      p.routes.some((r) => r.needs.every((id) => state.solved.includes(lockOf(id)))),
  );
  return open.find((p) => p.lock === state.focusLock) ?? open[0];
}

interface Step {
  key: string;
  tiers: [string, string, string];
}

function currentStep(room: Room, state: GameState, puzzle: Puzzle): Step {
  const host = room.entities[room.locks[puzzle.lock].host];
  const lockOf = (id: string) => room.puzzles.find((q) => q.id === id)!.lock;
  // Follow the reachable route with the fewest things still to be found.
  const [{ route, index, missing }] = puzzle.routes
    .map((route, index) => ({
      route,
      index,
      blocked: route.needs.some((id) => !state.solved.includes(lockOf(id))),
      missing: route.clues.filter((id) => !isVisible(room, state, id) && !usedUp(room, state, id)),
    }))
    .sort((a, b) => Number(a.blocked) - Number(b.blocked) || a.missing.length - b.missing.length);

  const hidden = missing.map((id) => room.entities[id]).find((e) => e.place.at === "hidden");
  if (hidden && hidden.place.at === "hidden") {
    const where = room.entities[hidden.place.host];
    const action =
      hidden.place.by === "on" ? `Take a close look at the ${where.name}.` : `Look ${hidden.place.by} the ${where.name}.`;
    return {
      key: `${puzzle.id}:find:${hidden.id}`,
      tiers: [
        `You haven't found everything that belongs to the ${host.name}. Parts of this room are still unsearched.`,
        `Give the ${where.name} your attention.`,
        action,
      ],
    };
  }
  return { key: `${puzzle.id}:solve:${index}`, tiers: route.hints };
}

/** True when an item has already been turned into something else. */
function usedUp(room: Room, state: GameState, id: string) {
  return room.recipes.some((r) => r.parts.includes(id) && state.found.includes(r.result));
}

/** Asking again about the same step digs one level deeper. Mutates `state`. */
export function takeHint(room: Room, state: GameState): string {
  const puzzle = nextPuzzle(room, state);
  if (!puzzle) return "There is nothing left to puzzle out.";
  const step = currentStep(room, state, puzzle);
  const previous = state.hints[step.key] ?? 0;
  const tier = Math.min(previous + 1, 3);
  if (tier > previous) {
    state.hints[step.key] = tier;
    state.hintsUsed++;
  }
  return step.tiers[tier - 1];
}
