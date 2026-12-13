/**
 * The world model. Everything here is plain data so a room can be generated,
 * validated, and replayed without any framework.
 */

export type Relation = "on" | "under" | "behind" | "inside";

export type Placement =
  /** In plain sight from the start. */
  | { at: "room" }
  /** Revealed by looking `by` the host (under a rug, behind a painting). */
  | { at: "hidden"; host: string; by: Relation }
  /** Sits inside a locked container; appears when the lock opens. */
  | { at: "locked"; lock: string }
  /** Only exists once two other things are combined. */
  | { at: "combined" };

export interface Entity {
  id: string;
  /** Without an article: "brass box". */
  name: string;
  /** Other words a player may use. */
  aliases: string[];
  kind: "fixture" | "item" | "container" | "exit";
  description: string;
  place: Placement;
  portable?: boolean;
  /** Written content. Entities with text are recorded in the notebook once read. */
  text?: string;
  /** The lock guarding this container or exit. */
  lock?: string;
  /** Writing that only appears when `tool` is used on this entity. */
  ink?: { tool: string; text: string };
}

export type LockType = "digits" | "word" | "sequence" | "key";

export interface Lock {
  id: string;
  host: string;
  type: LockType;
  /** Digits, an upper-case word, or comma-separated symbols. Server-only. */
  answer: string;
  /** Number of digits, letters, or presses. */
  length: number;
  /** Pressable symbols, for sequence locks. */
  symbols?: string[];
  /** The item that opens a key lock. */
  key?: string;
  /** Set when the figures name one of many numbered places, e.g. "drawer". */
  slot?: string;
  openText: string;
}

export interface Recipe {
  parts: [string, string];
  result: string;
  text: string;
}

/** One way of working out a lock's answer. Each route stands entirely on its own. */
export interface Route {
  method: string;
  /** Entity ids the player must have found to follow this route. */
  clues: string[];
  /** Scenery that has to be read as well. */
  scenery?: string[];
  /** Three escalating nudges. The last one gives the answer away. */
  hints: [string, string, string];
}

export interface Puzzle {
  id: string;
  lock: string;
  routes: Route[];
}

export interface Room {
  day: number;
  seed: string;
  themeId: string;
  title: string;
  /** What the way out is waiting for, in a few words. */
  wants: string;
  intro: string[];
  escapeText: string[];
  entities: Record<string, Entity>;
  locks: Record<string, Lock>;
  recipes: Recipe[];
  puzzles: Puzzle[];
  exitLock: string;
  ambience: string[];
}

export interface GameState {
  /** Hidden or locked entities the player has uncovered. */
  found: string[];
  held: string[];
  solved: string[];
  /** Entities whose invisible writing has been revealed. */
  revealed: string[];
  /** Entities read or examined that carry information, in order of discovery. */
  notes: string[];
  /** Highest hint tier given, keyed by `puzzleId:phase`. */
  hints: Record<string, number>;
  hintsUsed: number;
  moves: number;
  lastRef?: string;
  focusLock?: string;
  /** A question the game master is waiting on an answer to. */
  pending?: Pending;
  startedAt: number;
  escapedAt?: number;
}

/** What the player is trying to do, before anything is resolved to an entity. */
export type Verb =
  | "examine"
  | "take"
  | "open"
  | "close"
  | "read"
  | "search"
  | "move"
  | "use"
  | "break"
  | "eat"
  | "listen"
  | "smell";

export interface Intent {
  verb: Verb;
  relation?: Relation;
  /** Set when the other half of a two-part action was already understood. */
  other?: string;
}

export type Pending =
  | { kind: "verb"; intent: Intent; options: string[] }
  | { kind: "answer"; value: string; options: string[] };

/** A fully resolved instruction the engine can carry out. */
export type Action =
  | { type: "look" }
  | { type: "inventory" }
  | { type: "help" }
  | { type: "hint" }
  | { type: "examine"; target: string }
  | { type: "search"; target: string; relation?: Relation }
  | { type: "move"; target: string }
  | { type: "take"; target: string }
  | { type: "open"; target: string }
  | { type: "close"; target: string }
  | { type: "read"; target: string }
  | { type: "use"; item: string; target?: string }
  | { type: "combine"; a: string; b: string }
  | { type: "answer"; lock: string; value: string }
  | { type: "flavor"; verb: Verb; target?: string };

export interface Line {
  /** narration: the game master. found: a document. success: a lock opening. */
  kind: "narration" | "found" | "success" | "hint";
  text: string;
  title?: string;
}
