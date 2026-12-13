/** Records and streaks. Pure, so they can be tested without a browser. */

export interface Result {
  escaped: boolean;
  ms?: number;
  hints: number;
  moves: number;
}

/** Keyed by room number. */
export type Records = Record<number, Result>;

export interface Summary {
  played: number;
  escaped: number;
  streak: number;
  longest: number;
  bestMs?: number;
  averageHints?: number;
}

export function summarize(records: Records, today: number): Summary {
  const all = Object.entries(records).map(([n, r]) => ({ n: Number(n), ...r }));
  const wins = all.filter((r) => r.escaped).sort((a, b) => a.n - b.n);
  let longest = 0;
  let run = 0;
  let previous = Number.NaN;
  for (const { n } of wins) {
    run = n === previous + 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = n;
  }
  const times = wins.flatMap((r) => (r.ms === undefined ? [] : [r.ms]));
  return {
    played: all.length,
    escaped: wins.length,
    // Still alive if today's room is simply not done yet.
    streak: previous >= today - 1 ? run : 0,
    longest,
    bestMs: times.length ? Math.min(...times) : undefined,
    averageHints: wins.length ? wins.reduce((sum, r) => sum + r.hints, 0) / wins.length : undefined,
  };
}

export function duration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

/** Says how it went without saying anything about the room's contents. */
export function shareText(result: {
  number: number;
  title: string;
  ms: number;
  hints: number;
  moves: number;
  trails: { found: number }[];
}): string {
  const { number, title, ms, hints, moves, trails } = result;
  const tally = hints === 0 ? "no hints" : `${hints} ${hints === 1 ? "hint" : "hints"}`;
  // Two squares a trail: green for each clue the player needed to pick up.
  const squares = trails.map((t) => "🟩".repeat(t.found) + "⬜".repeat(2 - t.found)).join(" ");
  return [`EscapeToday No. ${number}, ${title}`, `Escaped in ${duration(ms)}`, `${tally}, ${moves} moves`, squares].join("\n");
}
