/**
 * Proves a generated room can be finished. It explores only what is in view,
 * using the real engine, and answers a lock only once every clue for it has
 * been uncovered, with the answer worked out from those clues.
 */
import { THEMES } from "./content/themes.ts";
import { perform } from "./engine.ts";
import { compose, type Composition } from "./generator.ts";
import { describeSpot } from "./puzzles/trails.ts";
import type { Action, GameState, Room, Route } from "./types.ts";
import { isVisible, newState, visibleEntities } from "./world.ts";

export interface Report {
  problems: string[];
  /** The actions that moved the game forward, in order. */
  walkthrough: Action[];
  state: GameState;
}

const progress = (s: GameState) =>
  [s.found.length, s.held.length, s.solved.length, s.revealed.length, s.notes.length].join();

function* explore(room: Room, state: () => GameState): Generator<Action> {
  for (const e of visibleEntities(room, state())) {
    yield { type: "examine", target: e.id };
    if (e.kind === "fixture") {
      yield { type: "search", target: e.id };
      yield { type: "move", target: e.id };
    }
    if (e.portable) yield { type: "take", target: e.id };
  }
  for (const r of room.recipes) {
    if (r.parts.every((p) => state().held.includes(p))) yield { type: "combine", a: r.parts[0], b: r.parts[1] };
  }
  for (const item of [...state().held]) {
    for (const canvas of visibleEntities(room, state())) {
      if (canvas.ink?.tool === item) yield { type: "use", item, target: canvas.id };
    }
  }
}

const known = (room: Room, state: GameState, route: Route) =>
  route.clues.every(
    (id) => isVisible(room, state, id) || room.recipes.some((r) => r.parts.includes(id) && state.found.includes(r.result)),
  ) &&
  // The ink route also needs its writing revealed; others only count the same scenery.
  (route.method !== "ink" || route.clues.every((id) => !room.entities[id].ink || state.revealed.includes(id)));

export function solve(
  { room, derive }: Composition,
  /** Which route to follow. Locks with fewer routes fall back to their last. */
  route = 0,
  start: GameState = newState(0),
): Report {
  let state = start;
  const walkthrough: Action[] = [];
  const problems: string[] = [];
  const attempt = (action: Action) => {
    const before = progress(state);
    state = perform(room, state, action).state;
    if (progress(state) !== before) walkthrough.push(action);
  };

  for (let round = 0; round < 40 && !state.escapedAt; round++) {
    const before = progress(state);
    for (const action of explore(room, () => state)) attempt(action);
    for (const puzzle of room.puzzles) {
      const index = Math.min(route, puzzle.routes.length - 1);
      if (state.solved.includes(puzzle.lock) || !known(room, state, puzzle.routes[index])) continue;
      const answer = derive[puzzle.id][index]();
      if (answer !== room.locks[puzzle.lock].answer) {
        const method = puzzle.routes[index].method;
        problems.push(`${puzzle.id} (${method}): clues give "${answer}", lock expects "${room.locks[puzzle.lock].answer}"`);
        return { problems, walkthrough, state };
      }
      attempt({ type: "answer", lock: puzzle.lock, value: answer });
    }
    if (progress(state) === before) break;
  }
  if (!state.escapedAt) {
    const stuck = room.puzzles.filter((p) => !state.solved.includes(p.lock)).map((p) => p.id);
    problems.push(`route ${route + 1}: stuck with ${stuck.join(", ")}`);
  }
  return { problems, walkthrough, state };
}

/** Each must work on its own. */
export const ROUTES = [0, 1, 2];

/** Checks on the shape of the room that play alone would not surface. */
export function inspect({ room }: Composition): string[] {
  const problems: string[] = [];
  const names = new Map<string, string>();
  for (const e of Object.values(room.entities)) {
    const other = names.get(e.name);
    if (other && !(e.place.at === "combined")) problems.push(`two things are called "${e.name}"`);
    names.set(e.name, e.id);
    if (e.place.at === "hidden" && !room.entities[e.place.host]) problems.push(`${e.id} is hidden nowhere`);
    if (e.place.at === "locked" && !room.locks[e.place.lock]) problems.push(`${e.id} is behind a missing lock`);
  }
  const order = room.puzzles.map((p) => p.id);
  for (const puzzle of room.puzzles) {
    for (const need of puzzle.routes.flatMap((r) => r.needs)) {
      if (order.indexOf(need) >= order.indexOf(puzzle.id)) problems.push(`${puzzle.id} depends forward on ${need}`);
    }
    const clues = puzzle.routes.flatMap((r) => r.clues);
    if (new Set(clues).size !== clues.length) problems.push(`${puzzle.id}: two of its routes share a clue`);
    if (puzzle.routes.length !== 3) problems.push(`${puzzle.id} has ${puzzle.routes.length} trails`);
    for (const route of puzzle.routes) {
      // The first clue of a trail must point truthfully at the second.
      const [lead, second] = route.clues.map((id) => room.entities[id]);
      if (second?.place.at !== "hidden") continue;
      const host = THEMES.flatMap((t) => (t.id === room.themeId ? t.fixtures : [])).find((f) => f.id === (second.place as { host: string }).host);
      if (!host || !lead.text?.includes(describeSpot(second.place.by, host.pointer))) problems.push(`${lead.id} points the wrong way`);
    }
    for (const id of puzzle.routes.flatMap((r) => r.clues)) {
      const place = room.entities[id]?.place;
      if (!place) problems.push(`${puzzle.id} needs missing clue ${id}`);
      else if (place.at === "locked" && place.lock === puzzle.lock) problems.push(`${id} is locked inside its own puzzle`);
    }
  }
  if (room.puzzles.length !== 1) problems.push(`expected one lock, found ${room.puzzles.length}`);
  return problems;
}

export function validateSeed(seed: string, day: number): string[] {
  const composition = compose(seed, day);
  return [...inspect(composition), ...ROUTES.flatMap((route) => solve(composition, route).problems)];
}
