# How a new room is made every day

No cron job, database or language model is involved. A room is a **pure function of the day number and a secret**. The server builds it the first time someone asks, and any server with the same code and secret builds the same one.

## The big picture

```mermaid
flowchart LR
    A["Clock (UTC)"] -->|"dayIndex()"| B["day number"]
    S["ROOM_SECRET"] --> C
    B --> C["HMAC-SHA256<br/>of room:day"]
    C -->|seed| D["generateRoom(seed, day)"]
    T[("themes, words,<br/>puzzle methods")] --> D
    D --> E["Room<br/>(plain data)"]
    E --> F[("in-memory cache")]
    F --> G["POST /api/game"]
```

| Step | What happens | Where |
| --- | --- | --- |
| 1. Which day? | `floor((now - EPOCH) / 1 day)`. Room No. 1 is 13 Dec 2026, and rooms change at midnight UTC. | [day.ts](../lib/shared/day.ts) |
| 2. Seed | `HMAC(secret, "room:<day>")`, so future rooms can't be worked out from the source code alone. | [daily.ts](../lib/server/daily.ts) |
| 3. Random stream | The generator version and seed feed a small deterministic PRNG (sfc32). Every "random" choice comes from it. | [rng.ts](../lib/game/rng.ts) |
| 4. Build | Theme, answer, clues, furniture and locks are assembled. | [generator.ts](../lib/game/generator.ts) |
| 5. Cache | Rooms are kept in memory by day. The cache is cleared when it grows past a few entries. | [daily.ts](../lib/server/daily.ts) |

## What is fixed by the calendar, and what is random

Two things simply rotate with the day number. Everything else comes from the seed.

| Picked by the calendar | Picked by the seed |
| --- | --- |
| Theme (4, in order) | The answer |
| Kind of way out (3, in order) | Which puzzle methods are used |
| | Where clues are hidden |
| | How many of each countable thing there is |

**Themes:** Clockmaker's Study → Keeper's Room → Night Glasshouse → Silent Observatory

**Way out:** 4-figure code → word → key in a numbered drawer

Because there are 4 themes and 3 kinds, the theme and kind pairing repeats every **12 days**. The puzzles inside still differ.

The first cycle:

| Room | Date (2026) | Theme | Way out |
| --: | --- | --- | --- |
| 1 | 13 Dec | Clockmaker | Code |
| 2 | 14 Dec | Keeper | Word |
| 3 | 15 Dec | Glasshouse | Key |
| 4 | 16 Dec | Observatory | Code |
| 5 | 17 Dec | Clockmaker | Word |
| 6 | 18 Dec | Keeper | Key |
| 7 | 19 Dec | Glasshouse | Code |
| 8 | 20 Dec | Observatory | Word |
| 9 | 21 Dec | Clockmaker | Key |
| 10 | 22 Dec | Keeper | Code |
| 11 | 23 Dec | Glasshouse | Word |
| 12 | 24 Dec | Observatory | Key |

## Building one room

```mermaid
flowchart TD
    A["Theme and kind<br/>(from day number)"] --> B["Pick the answer<br/>and the object counts"]
    B --> C["Pick 3 puzzle methods:<br/>1 hard, 2 quick"]
    C --> D{"30% chance:<br/>use hidden ink?"}
    D -->|no| E["Scatter 2 trails:<br/>hard + quick"]
    D -->|yes| F["Scatter 1 quick trail,<br/>add the ink trail"]
    E --> G["Lock the last trail<br/>in a box"]
    F --> G
    G --> H["Hide things in 3 different<br/>pieces of furniture"]
    H --> I["Add the exit and its locks"]
    I --> J["Room"]
```

Some details behind the boxes:

- **Answer:** a word from [words.ts](../lib/game/content/words.ts), 4 distinct digits, or 2 digits for a drawer number. Digits are always 2 to 9.
- **Furniture:** only pieces that have something countable appear, which keeps the room quick to search. Their descriptions are written *after* the puzzles, because the counting puzzle changes the numbers.
- **Hiding:** each trail gets its own piece of furniture.

## Three ways to the same answer

Each room has one puzzle with **three independent trails**. Any one is enough, and the player isn't told which clues belong together.

```mermaid
flowchart TD
    subgraph T1["Trail 1: scattered"]
        a1["Clue in plain sight"] -->|points to| a2["Hidden second half"]
    end
    subgraph T2["Trail 2: scattered (or hidden ink)"]
        b1["Clue in plain sight"] -->|points to| b2["Hidden second half"]
    end
    subgraph T3["Trail 3: boxed"]
        c1["Tag says where the tool is"] --> c2["Tool opens the box"] --> c3["Letter with both halves"]
    end
    a2 --> X(("Answer"))
    b2 --> X
    c3 --> X
    X --> L["Exit lock"]
```

On a hidden-ink day, trail 2 is different: find the lamp, find its coloured glass, combine them, and shine the light on a piece of furniture to read the answer backwards.

**Key days have one extra step.** The answer is a drawer number, and the drawer holds the key to the door:

```mermaid
flowchart LR
    X(("Answer")) --> D["Open numbered drawer"] --> K["Take key"] --> E["Unlock door"]
```

## Puzzle methods

All are in [trails.ts](../lib/game/puzzles/trails.ts). **Bold** ones are "hard".

| Method | Code | Word | Drawer | The idea |
| --- | :-: | :-: | :-: | --- |
| sums | ✓ | | ✓ | "the legs of a spider, less the seasons of a year" |
| nines | ✓ | | ✓ | Each figure is written as 9 minus itself |
| lengths | ✓ | | ✓ | Count the letters in each word |
| **deduction** | ✓ | | | Logic statements about four figures |
| **census** | ✓ | | ✓ | Count things on the furniture |
| **riddle** | | ✓ | | A riddle torn in two |
| **shift** | | ✓ | | Caesar cipher, 1 to 3 places |
| acrostic | | ✓ | | First letters of a poem |
| numbers | | ✓ | | A=1, B=2, ... |

## How we know every room can be solved

Each method comes with a `derive()` function that works the answer out again **from the clue text alone**. [validate.ts](../lib/game/validate.ts) then plays the room with the real engine, once for each trail, and fails if it gets stuck or a clue gives the wrong answer.

```mermaid
flowchart LR
    A["Generate room"] --> B["Check structure"]
    B --> C["Play using trail 1, 2, 3"]
    C --> D{"Escaped each time?"}
    D -->|yes| E["OK"]
    D -->|no| F["Report problem"]
```

This runs in the tests and in `npm run validate <count>`, **not** when a live room is generated.

## From room to player

```mermaid
sequenceDiagram
    participant P as Browser
    participant S as Server
    participant G as Generator
    P->>S: begin
    S->>G: roomFor(today)
    G-->>S: room with answers
    S-->>P: intro, view, sealed token
    loop every turn
        P->>S: what the player typed, plus token
        S->>G: roomFor(day in token)
        S-->>P: narration, view, new token
    end
```

- The answers never leave the server.
- The game state travels in an encrypted token, so there is nothing to store server-side.
- The token remembers its day, so a game started before midnight UTC carries on in the same room.

## Things to watch

- **Set `ROOM_SECRET` in production.** Without it a development value from the source code is used.
- **Changing the secret or `GENERATOR_VERSION` changes the rooms** and resets games in progress.
- **Editing themes, words or methods can change today's room** on the next deploy. Bump `GENERATOR_VERSION` when you do.
- **The word list is small** (10 words) and a word room comes every third day, so answers will repeat.
