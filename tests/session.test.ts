import assert from "node:assert/strict";
import { test } from "node:test";
import { handle } from "../lib/server/handle.ts";
import { MAX_INPUT, type GameResponse } from "../lib/shared/protocol.ts";
import { shareText, summarize } from "../lib/shared/stats.ts";

const ok = (request: unknown): GameResponse => {
  const result = handle(request);
  assert.ok(result.ok);
  return result.body;
};
const status = (request: unknown) => {
  const result = handle(request);
  return result.ok ? 200 : result.status;
};

test("a turn round-trips through the sealed token", () => {
  const start = ok({ type: "begin" });
  assert.ok(start.lines.length >= 2);
  const next = ok({ type: "say", token: start.token, input: "look around" });
  assert.equal(next.view.moves, 1);
  assert.equal(ok({ type: "hint", token: next.token }).view.hintsUsed, 1);
});

test("the response never leaks answers or hidden things", () => {
  const start = ok({ type: "begin" });
  const sent = JSON.stringify(start);
  assert.ok(!/answer|token\d|p\d-/.test(sent.replace(start.token, "")));
  // The token itself is encrypted, not merely encoded.
  assert.ok(!Buffer.from(start.token, "base64url").toString("utf8").includes("startedAt"));
});

test("bad or tampered requests are refused", () => {
  const { token } = ok({ type: "begin" });
  const forged = token.slice(0, -4) + (token.endsWith("AAAA") ? "BBBB" : "AAAA");
  assert.equal(status(null), 400);
  assert.equal(status({ type: "say", token, input: "x".repeat(MAX_INPUT + 1) }), 400);
  assert.equal(status({ type: "say", token, input: "   " }), 400);
  assert.equal(status({ type: "say", token: forged, input: "look" }), 409);
});

test("streaks count consecutive rooms escaped", () => {
  const win = { escaped: true, ms: 60_000, hints: 1, moves: 20 };
  const records = { 1: win, 2: win, 3: { ...win, escaped: false }, 4: win, 5: { ...win, ms: 30_000 } };
  assert.deepEqual(summarize(records, 6), { played: 5, escaped: 4, streak: 2, longest: 2, bestMs: 30_000, averageHints: 1 });
  assert.equal(summarize(records, 8).streak, 0);
});

test("the share card carries no spoilers", () => {
  const card = shareText({
    number: 3,
    title: "The Night Glasshouse",
    ms: 872_000,
    hints: 1,
    moves: 40,
  });
  assert.equal(card, "EscapeToday No. 3, The Night Glasshouse\nEscaped in 14:32\n1 hint, 40 moves");
});

test("the view never names a trail", () => {
  const { view } = ok({ type: "begin" });
  assert.ok(!/trail/i.test(JSON.stringify(view)));
  assert.equal(view.door.open, false);
});

test("other days open only while previewing", () => {
  const today = ok({ type: "begin" }).view.number;
  assert.equal(ok({ type: "begin", day: today + 1 }).view.number, today + 1);
  assert.equal(ok({ type: "begin", day: today + 999 }).view.number, today);
  const env = process.env as Record<string, string | undefined>;
  const before = env.NODE_ENV;
  env.NODE_ENV = "production";
  try {
    assert.equal(ok({ type: "begin", day: today + 1 }).view.number, today);
  } finally {
    env.NODE_ENV = before;
  }
});
