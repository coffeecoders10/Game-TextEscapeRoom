/** Read-only questions about a room in a given state. */
import type { Entity, GameState, Room } from "./types.ts";

export function newState(startedAt: number): GameState {
  return { found: [], held: [], solved: [], revealed: [], notes: [], hints: {}, hintsUsed: 0, moves: 0, startedAt };
}

/** Items used up in a combination no longer exist. */
function isConsumed(room: Room, state: GameState, id: string) {
  return room.recipes.some((r) => state.found.includes(r.result) && r.parts.includes(id));
}

export function isVisible(room: Room, state: GameState, id: string): boolean {
  const entity = room.entities[id];
  if (!entity || isConsumed(room, state, id)) return false;
  switch (entity.place.at) {
    case "room":
      return true;
    case "locked":
      return state.solved.includes(entity.place.lock);
    default:
      return state.found.includes(id);
  }
}

export const visibleEntities = (room: Room, state: GameState): Entity[] =>
  Object.values(room.entities).filter((e) => isVisible(room, state, e.id));

export interface ScopeEntity {
  id: string;
  name: string;
  aliases: string[];
  kind: Entity["kind"];
  portable: boolean;
  held: boolean;
  read: boolean;
}

export interface ScopeLock {
  id: string;
  host: string;
  type: "digits" | "word" | "sequence";
  length: number;
  symbols?: string[];
}

/**
 * Everything the language layer is allowed to know: names of things in view and
 * the shape of closed locks. No answers, nothing hidden.
 */
export interface Scope {
  entities: ScopeEntity[];
  locks: ScopeLock[];
  lastRef?: string;
  focusLock?: string;
  pending?: GameState["pending"];
}

export function scopeOf(room: Room, state: GameState): Scope {
  const entities = visibleEntities(room, state).map((e) => ({
    id: e.id,
    name: e.name,
    aliases: e.aliases,
    kind: e.kind,
    portable: Boolean(e.portable),
    held: state.held.includes(e.id),
    read: state.notes.includes(e.id),
  }));
  const locks = Object.values(room.locks)
    .filter((l) => !state.solved.includes(l.id))
    .map(({ id, host, type, length, symbols }) => ({ id, host, type, length, symbols }));
  return { entities, locks, lastRef: state.lastRef, focusLock: state.focusLock, pending: state.pending };
}
