/** Joins the two halves: interpret each clause, then let the engine act on it. */
import { perform, type Outcome } from "./engine.ts";
import { interpret } from "./nlu/interpret.ts";
import { splitClauses } from "./nlu/text.ts";
import type { GameState, Line, Room } from "./types.ts";
import { scopeOf } from "./world.ts";

function fallback(room: Room, state: GameState, noun?: string): string {
  if (noun) return `You look for ${/^[aeiou]/.test(noun) ? "an" : "a"} ${noun}, but find nothing by that name within reach.`;
  const fixtures = Object.values(room.entities).filter((e) => e.kind === "fixture");
  const near = fixtures[(state.moves * 3 + 1) % fixtures.length].name;
  const options = [
    `The room doesn't know what to make of that. You could look more closely at something, the ${near} perhaps.`,
    "Nothing stirs. Try telling me what you want to look at, pick up, open or try.",
    `You hesitate, unsure how to go about it. The ${near} is still there, waiting to be searched.`,
  ];
  return options[state.moves % options.length];
}

export function play(room: Room, previous: GameState, input: string): Outcome {
  let state = previous;
  const lines: Line[] = [];
  if (state.escapedAt) {
    return { state, lines: [{ kind: "narration", text: "You are already out. Tomorrow there will be another room." }] };
  }

  for (const clause of splitClauses(input)) {
    const reading = interpret(scopeOf(room, state), clause);
    state = { ...state, pending: undefined };
    if (reading.kind === "actions") {
      for (const action of reading.actions) {
        const outcome = perform(room, state, action);
        state = outcome.state;
        lines.push(...outcome.lines);
        if (state.escapedAt) return { state, lines };
      }
      continue;
    }
    if (reading.kind === "ask") {
      state = { ...state, pending: reading.pending };
      lines.push({ kind: "narration", text: reading.question });
    } else {
      state = { ...state, moves: state.moves + 1 };
      lines.push({ kind: "narration", text: fallback(room, state, reading.noun) });
    }
    break;
  }
  if (!lines.length) lines.push({ kind: "narration", text: fallback(room, state) });
  return { state, lines };
}
