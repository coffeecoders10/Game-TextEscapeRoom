# EscapeToday

A daily conversational escape room. Each day there is one new locked room, the same for everyone. You explore it and solve it by saying what you want to do in plain English. No language model is involved: interpretation and rules are deterministic.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm test` | Engine, generator, language and session tests |
| `npm run validate 20000` | Generate and solve that many rooms |
| `npm run typecheck` / `npm run lint` | Static checks |
| `npm run build && npm start` | Production server |

Tests run the TypeScript directly with Node's test runner, which needs Node 22.18 or newer. For that reason, imports inside `lib/` use relative paths with `.ts` extensions.

## Before you deploy

- Set `ROOM_SECRET` to a long random string. It seeds the daily room and encrypts saved games. Without it a built-in development value is used, and anyone with this source could work out upcoming answers. Changing it mid-day resets games in progress.
- Room No. 1 is the date in `lib/shared/day.ts` (`EPOCH`). Rooms change at midnight UTC.

## How it fits together

```
player's words
  → lib/game/nlu      what did they mean?      sees only names of things in view
  → lib/game/engine   can it happen, and what follows?   authoritative
  → lib/server        one request per turn, state sealed in an encrypted token
  → app/              the story, inventory, notebook, hints, records
```

- **No database, no accounts.** The server sends the game state back encrypted (AES-256-GCM), so the browser can store it but not read or edit it. Statistics and streaks live in `localStorage`, so they are per browser.
- **Nobody gets stuck.** Progress only accumulates. Nothing can be destroyed, dropped out of reach or spent on the wrong thing.
- **One way out, changing daily:** a four-figure code, a word, or a key hidden in one of many numbered drawers. Consecutive days take consecutive kinds.
- **Three trails, never labelled.** Any one is enough. Two are scattered (the first half points to the second) and one is locked in a box that needs a tool. Only hints point a trail out.
- **Every trail is proven.** The validator solves each room following each trail in turn.

## Testing other days

With `npm run dev`, a "Testing" bar offers today's room and the next two. Switching restarts that room, and other days don't count towards statistics. It is off in production unless `PREVIEW_DAYS=true`.

## Extending it

**A theme:** add an entry to `lib/game/content/themes.ts`: furniture (each with a `pointer` phrase and where things can hide), countable details, the two-part revealing light, the locked box and its tool, the door key and the numbered drawers. Add a matching `[data-theme="…"]` colour line in `app/globals.css`. Themes rotate by day.

**A kind of trail:** add a `Method` to `lib/game/puzzles/trails.ts`. It returns two halves, three hints, and `derive()`, which must work the answer out again from the writing alone. Words and riddles live in `lib/game/content/words.ts`.

**Phrasing:** add verbs to `lib/game/nlu/lexicon.ts`, and add the sentence to `tests/interpret.test.ts`.

After a change that alters generated rooms or saved state, bump `GENERATOR_VERSION` in `lib/game/generator.ts` so old saves restart cleanly.
