/**
 * Everything kept in the browser, behind `useSyncExternalStore` so the first
 * client render matches the server's and other tabs stay in step.
 */
import type { GameResponse, GameView, Line } from "../shared/protocol.ts";
import type { Records } from "../shared/stats.ts";

export type Entry = Line | { kind: "you"; text: string };

export interface Saved {
  version: 5;
  game?: { token: string; view: GameView; log: Entry[] };
  records: Records;
  /** The player's own jottings, per room number. */
  jottings: Record<number, string>;
}

const KEY = "escapetoday";
const EMPTY: Saved = { version: 5, records: {}, jottings: {} };
/** Keeps storage small on very long sessions. */
const LOG_LIMIT = 400;

const listeners = new Set<() => void>();
let cache: Saved | null = null;

function load(): Saved {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "null") as (Omit<Saved, "version"> & { version: number }) | null;
    if (parsed?.version === 5) return parsed as Saved;
    // An older game in progress no longer fits the rooms; the records still do.
    return parsed ? { ...EMPTY, records: parsed.records ?? {}, jottings: parsed.jottings ?? {} } : EMPTY;
  } catch {
    return EMPTY;
  }
}

export const snapshot = () => (cache ??= load());
export const serverSnapshot = (): Saved | null => null;

export function subscribe(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY) return;
    cache = null;
    listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function update(change: (saved: Saved) => Saved) {
  cache = change(snapshot());
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    // Private windows and full disks: play on, just without saving.
  }
  listeners.forEach((l) => l());
}

/** Fold a server reply into the saved game and statistics. */
/** While `previews` is on, other days may be opened for testing, and those never count. */
export function record(response: GameResponse, said?: string, fresh = false, previews = false) {
  const { token, view, lines } = response;
  update((saved) => {
    const earlier = fresh ? [] : (saved.game?.log ?? []);
    const log: Entry[] = [...earlier, ...(said ? [{ kind: "you" as const, text: said }] : []), ...lines];
    const already = saved.records[view.number];
    // A replay never overwrites an escape that already counted.
    const records = already?.escaped || (previews && view.number !== view.todayNumber)
      ? saved.records
      : {
          ...saved.records,
          [view.number]: {
            escaped: Boolean(view.escapedAt),
            ms: view.escapedAt ? view.escapedAt - view.startedAt : undefined,
            hints: view.hintsUsed,
            moves: view.moves,
          },
        };
    return { ...saved, records, game: { token, view, log: log.slice(-LOG_LIMIT) } };
  });
}
