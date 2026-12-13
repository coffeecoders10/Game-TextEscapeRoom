"use client";

import { useState, useSyncExternalStore } from "react";
import type { GameView } from "@/lib/shared/protocol";
import { duration, shareText, summarize, type Records } from "@/lib/shared/stats";

const clock = {
  subscribe(tick: () => void) {
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  },
  now: () => Math.floor(Date.now() / 1000) * 1000,
  server: () => 0,
};

/** Re-renders only itself once a second. */
export function useNow() {
  return useSyncExternalStore(clock.subscribe, clock.now, clock.server);
}

export function Elapsed({ since, until }: { since: number; until?: number }) {
  const now = useNow();
  return <span className="time">{duration((until ?? now) - since)}</span>;
}

export function Countdown({ to }: { to: number }) {
  const now = useNow();
  return <span className="time">{duration(to - now)}</span>;
}

export function Statistics({ records, today }: { records: Records; today: number }) {
  const s = summarize(records, today);
  const rows: [string, string | number][] = [
    ["Current streak", s.streak],
    ["Longest streak", s.longest],
    ["Rooms entered", s.played],
    ["Rooms escaped", s.escaped],
    ["Fastest escape", s.bestMs === undefined ? "Not yet" : duration(s.bestMs)],
    ["Hints per escape", s.averageHints === undefined ? "Not yet" : s.averageHints.toFixed(1)],
  ];
  return (
    <dl className="stats">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ShareResult({ view }: { view: GameView }) {
  const [status, setStatus] = useState<"idle" | "copied" | "manual">("idle");
  const text = shareText({
    number: view.number,
    title: view.title,
    ms: view.escapedAt! - view.startedAt,
    hints: view.hintsUsed,
    moves: view.moves,
    trails: view.trails,
  });

  async function share() {
    try {
      if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setStatus("copied");
    } catch (error) {
      if ((error as Error).name !== "AbortError") setStatus("manual");
    }
  }

  return (
    <div className="share">
      <pre aria-label="Your result">{text}</pre>
      <button type="button" className="button" onClick={share}>
        {status === "copied" ? "Copied" : "Share result"}
      </button>
      {status === "manual" ? <p className="quiet">Copying was blocked. Select the text above instead.</p> : null}
    </div>
  );
}
