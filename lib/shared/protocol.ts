/** What crosses the wire. Contains only what the player has already seen. */
import type { Line } from "../game/types.ts";

export type { Line };

export type GameRequest =
  /** `day` picks a room number, and only counts while previewing is switched on. */
  | { type: "begin"; day?: number }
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
  notebook: { id: string; title: string; text: string }[];
  door: { name: string; wants: string; open: boolean };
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
