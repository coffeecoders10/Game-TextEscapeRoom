/** One turn of the game, from a request to a response. */
import { perform, type Outcome } from "../game/engine.ts";
import { capital } from "../game/puzzles/kit.ts";
import { play } from "../game/play.ts";
import type { GameState, Room } from "../game/types.ts";
import { isVisible, newState } from "../game/world.ts";
import { MAX_INPUT, type GameResponse, type GameView, type Line } from "../shared/protocol.ts";
import { dayIndex, nextResetAt, roomNumber } from "../shared/day.ts";
import { roomFor } from "./daily.ts";
import { open, seal } from "./session.ts";

/** The notebook heading for a clue, taken from the mark stamped on it. */
const groupOf = (mark?: string) => (mark ? `${capital(mark)} trail` : "Around the room");

/** How many of each trail's two clues the player has got hold of. */
function trailsOf(room: Room, state: GameState): GameView["trails"] {
  return room.puzzles[0].routes.map((route) => {
    const clues = route.clues.slice(0, 2);
    const found = clues.filter(
      (id) =>
        state.held.includes(id) ||
        state.notes.includes(id) ||
        room.recipes.some((r) => r.parts.includes(id) && state.found.includes(r.result)),
    ).length;
    return { mark: room.entities[clues[0]].mark!, found };
  });
}

function viewOf(room: Room, state: GameState): GameView {
  return {
    number: room.day + 1,
    todayNumber: roomNumber(Date.now()),
    nextResetAt: nextResetAt(Date.now()),
    themeId: room.themeId,
    title: room.title,
    carrying: state.held.map((id) => {
      const { name, description } = room.entities[id];
      return { id, name, description, filed: state.notes.includes(id) };
    }),
    notebook: state.notes
      .filter((id) => isVisible(room, state, id) || room.entities[id].portable)
      .map((id) => {
        const e = room.entities[id];
        const writing = [e.text, state.revealed.includes(id) ? e.ink?.text : undefined, e.kind === "exit" ? e.description : undefined];
        return { id, title: capital(e.name), text: writing.filter(Boolean).join("\n"), group: groupOf(e.mark) };
      }),
    door: { name: room.entities.exit.name, open: state.solved.includes(room.exitLock) },
    trails: trailsOf(room, state),
    hintsUsed: state.hintsUsed,
    moves: state.moves,
    startedAt: state.startedAt,
    escapedAt: state.escapedAt,
  };
}

const respond = (room: Room, state: GameState, lines: Line[]): GameResponse => ({
  token: seal(room.day, state),
  lines,
  view: viewOf(room, state),
});

export type Handled = { ok: true; body: GameResponse } | { ok: false; status: number; error: string };

const fail = (status: number, error: string): Handled => ({ ok: false, status, error });

export function handle(request: unknown): Handled {
  if (typeof request !== "object" || request === null) return fail(400, "bad-request");
  const { type, token, input } = request as Record<string, unknown>;

  if (type === "begin") {
    const room = roomFor(dayIndex(Date.now()));
    const lines = room.intro.map((text) => ({ kind: "narration" as const, text }));
    return { ok: true, body: respond(room, newState(Date.now()), lines) };
  }

  if (typeof token !== "string" || token.length > 20_000) return fail(400, "bad-request");
  const session = open(token);
  if (!session) return fail(409, "stale-session");
  const room = roomFor(session.day);

  let outcome: Outcome;
  if (type === "hint") {
    outcome = session.state.escapedAt
      ? { state: session.state, lines: [] }
      : perform(room, session.state, { type: "hint" });
  } else if (type === "say" && typeof input === "string" && input.trim() && input.length <= MAX_INPUT) {
    outcome = play(room, session.state, input);
  } else return fail(400, "bad-request");

  return { ok: true, body: respond(room, outcome.state, outcome.lines) };
}
