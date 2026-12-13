"use client";

import { memo } from "react";
import type { Entry } from "@/lib/client/store";
import { Icon } from "./icons";

const Line = memo(function Line({ entry, delay }: { entry: Entry; delay?: number }) {
  const fresh = delay !== undefined;
  const props = {
    className: `line line-${entry.kind}${fresh ? " fresh" : ""}`,
    style: fresh ? { animationDelay: `${delay}ms` } : undefined,
  };
  if (entry.kind === "you") {
    return (
      <p {...props}>
        <span className="sr-only">You: </span>
        {entry.text}
      </p>
    );
  }
  if (entry.kind === "found") {
    return (
      <figure {...props}>
        <figcaption>{entry.title}</figcaption>
        <blockquote>{entry.text}</blockquote>
      </figure>
    );
  }
  if (entry.kind === "success" || entry.kind === "hint") {
    return (
      <div {...props}>
        <Icon name={entry.kind === "hint" ? "hint" : "open"} />
        <p>{entry.text}</p>
      </div>
    );
  }
  return <p {...props}>{entry.text}</p>;
});

/** `freshFrom` marks where this session's new lines begin, so only they animate. */
export function Transcript({ log, freshFrom }: { log: Entry[]; freshFrom: number }) {
  return (
    <div className="transcript" role="log" aria-live="polite" aria-relevant="additions">
      {log.map((entry, i) => (
        <Line
          key={i}
          entry={entry}
          delay={i >= freshFrom && entry.kind !== "you" ? Math.min(i - freshFrom, 5) * 110 : undefined}
        />
      ))}
    </div>
  );
}
