import assert from "node:assert/strict";
import { test } from "node:test";
import { perform } from "../lib/game/engine.ts";
import { compose, generateRoom } from "../lib/game/generator.ts";
import { play } from "../lib/game/play.ts";
import { createRng } from "../lib/game/rng.ts";
import type { Action, Room } from "../lib/game/types.ts";
import { inspect, ROUTES, solve, validateSeed } from "../lib/game/validate.ts";
import { newState, visibleEntities } from "../lib/game/world.ts";

const SEEDS = Array.from({ length: 400 }, (_, i) => i);

test("a seed always produces the same room", () => {
  assert.deepEqual(generateRoom("2026-01-01", 3), generateRoom("2026-01-01", 3));
  assert.notDeepEqual(generateRoom("2026-01-01", 3), generateRoom("2026-01-02", 3));
});

test("every room is solvable from its own clues", () => {
  for (const i of SEEDS) assert.deepEqual(validateSeed(`t-${i}`, i), [], `seed t-${i}`);
});

test("no sequence of actions can make a room unwinnable", () => {
  for (const i of SEEDS.slice(0, 80)) {
    const composition = compose(`fuzz-${i}`, i);
    const { room } = composition;
    const rng = createRng(`fuzz-${i}`);
    let state = newState(0);
    for (let step = 0; step < 150 && !state.escapedAt; step++) {
      const seen = visibleEntities(room, state);
      const a = rng.pick(seen).id;
      const b = rng.pick(seen).id;
      const lock = rng.pick(Object.keys(room.locks));
      const action = rng.pick<Action>([
        { type: "take", target: a },
        { type: "open", target: a },
        { type: "move", target: a },
        { type: "search", target: a },
        { type: "use", item: a, target: b },
        { type: "use", item: a },
        { type: "combine", a, b },
        { type: "answer", lock, value: "1234" },
        { type: "answer", lock, value: "WRONG" },
      ]);
      state = perform(room, state, action).state;
    }
    for (const route of ROUTES) assert.deepEqual(solve(composition, route, state).problems, [], `seed fuzz-${i}`);
  }
});

/** Say each step of a solution the way a person might. */
function phrase(room: Room, action: Action, pick: <T>(list: T[]) => T): string {
  const n = (id: string) => `the ${room.entities[id].name}`;
  switch (action.type) {
    case "examine":
      return pick([`examine ${n(action.target)}`, `I want to take a closer look at ${n(action.target)}.`, `look at ${n(action.target)}`]);
    case "search":
      return pick([`search ${n(action.target)}`, `let me rummage through ${n(action.target)}`]);
    case "move":
      return pick([`move ${n(action.target)}`, `can I shift ${n(action.target)}?`]);
    case "take":
      return pick([`pick up ${n(action.target)}`, `I'll take ${n(action.target)}`, `grab ${n(action.target)}`]);
    case "combine":
      return pick([`combine ${n(action.a)} and ${n(action.b)}`, `put ${n(action.a)} in ${n(action.b)}`]);
    case "use":
      return pick([`shine ${n(action.item)} on ${n(action.target!)}`, `use ${n(action.item)} on ${n(action.target!)}`]);
    case "answer": {
      const lock = room.locks[action.lock];
      const host = n(lock.host);
      if (lock.type === "sequence") return `press ${action.value.split(",").join(", ")}`;
      return pick([`enter ${action.value} on ${host}`, `try ${action.value.toLowerCase()} on ${host}`]);
    }
    default:
      throw new Error(`no phrasing for ${action.type}`);
  }
}

test("rooms can be escaped by typing plain sentences", () => {
  for (const i of SEEDS) {
    const composition = compose(`talk-${i}`, i);
    const { room } = composition;
    const rng = createRng(`talk-${i}`);
    let state = newState(0);
    const said: string[] = [];
    for (const action of solve(composition, ROUTES[i % ROUTES.length]).walkthrough) {
      const input = phrase(room, action, (list) => rng.pick(list));
      said.push(input);
      const before = JSON.stringify([state.found, state.held, state.solved, state.revealed, state.notes]);
      const outcome = play(room, state, input);
      state = outcome.state;
      if (process.env.TRACE && before === JSON.stringify([state.found, state.held, state.solved, state.revealed, state.notes]))
        console.log(i, JSON.stringify(action), input, outcome.lines.map((l) => l.text).join(" | "));
    }
    assert.ok(state.escapedAt, `seed talk-${i} stuck after:\n${said.join("\n")}`);
  }
});

test("each of the three trails gives the same combination on its own", () => {
  const methods = new Set<string>();
  for (const i of SEEDS) {
    const { room, derive } = compose(`trail-${i}`, i);
    assert.equal(Object.keys(room.locks).length, 1);
    assert.equal(derive.exit.length, 3);
    for (const [n, answer] of derive.exit.entries()) assert.equal(answer(), room.locks["lock-exit"].answer, `seed trail-${i}, trail ${n}`);
    room.puzzles[0].routes.forEach((r) => methods.add(r.method));
  }
  assert.equal(methods.size, 6);
});

test("a trail can be followed by taking only its own two clues", () => {
  for (const i of SEEDS.slice(0, 100)) {
    const composition = compose(`alone-${i}`, i);
    const { room } = composition;
    for (const route of room.puzzles[0].routes.filter((r) => r.method !== "ink" && r.method !== "census")) {
      const second = room.entities[route.clues[1]];
      assert.ok(second.place.at === "hidden");
      let state = newState(0);
      state = perform(room, state, { type: "read", target: route.clues[0] }).state;
      state = perform(room, state, { type: "search", target: second.place.host, relation: second.place.by }).state;
      // "on" clues turn up when the furniture is examined.
      state = perform(room, state, { type: "examine", target: second.place.host }).state;
      state = perform(room, state, { type: "read", target: second.id }).state;
      state = perform(room, state, { type: "answer", lock: "lock-exit", value: room.locks["lock-exit"].answer }).state;
      assert.ok(state.escapedAt, `seed alone-${i} ${route.method}`);
    }
  }
});

test("hints deepen and end at the answer", () => {
  const room = generateRoom("hints", 0);
  let state = newState(0);
  const texts: string[] = [];
  for (let i = 0; i < 4; i++) {
    const outcome = perform(room, state, { type: "hint" });
    state = outcome.state;
    texts.push(outcome.lines[0].text);
  }
  assert.equal(new Set(texts.slice(0, 3)).size, 3);
  assert.equal(texts[3], texts[2]);
  assert.equal(state.hintsUsed, 3);
});

test("the structure checks catch a broken room", () => {
  const composition = compose("broken", 1);
  const piece = composition.room.entities[composition.room.puzzles[0].routes[0].clues[1]];
  piece.place = { at: "locked", lock: "lock-exit" };
  assert.ok(inspect(composition).length > 0);
  assert.ok(solve(composition).problems.length > 0);
});
