/** What crosses the wire. Contains only what the player has already seen. */
import type { Line } from "../game/types.ts";

export type { Line };

export type GameRequest =
  | { type: "begin" }
  | { type: "say"; token: string; input: string }
  | { type: "hint"; token: string };

export interface GameView {
  /** Room number shown to players, starting at 1. */
  number: number;
  todayNumber: number;
  nextResetAt: number;
  themeId: string;
  title: string;
  /** `filed` items have been read, so their writing is in the notebook. */
  carrying: { id: string; name: string; description: string; filed: boolean }[];
  /** `group` names the lock a clue is stamped for. */
  notebook: { id: string; title: string; text: string; group: string }[];
  door: { name: string; open: boolean };
  /** The three trails, and how many of each one's two clues have been picked up or read. */
  trails: { mark: string; found: number }[];
  hintsUsed: number;
  moves: number;
  startedAt: number;
  escapedAt?: number;
}

export interface GameResponse {
  token: string;
  lines: Line[];
  view: GameView;
}

export const MAX_INPUT = 240;
