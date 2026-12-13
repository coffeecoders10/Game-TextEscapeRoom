# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Daily puzzle enthusiasts who also want to share and compare their results. They play on phones and desktops.

## Product Purpose

EscapeToday is a daily escape room played by conversation. Each day the player is shut in a new room, explores it, works out the way through the door and escapes. It is short: a daily puzzle, not a long sitting. Everyone gets the same room on the same day.

Success means a game that is quick to play, effortless to interact with, and compelling enough to return to every day.

## Positioning

The player can say anything and the world follows, while every puzzle remains cleanly solvable.

## Operating Context

- One new room a day, resetting at midnight UTC.
- A returning habit: saved progress, streaks, statistics and a spoiler-free result to share and compare.
- The player types in their own words and gets narration back, as with a game master.

## Capabilities and Constraints

Working today:
- Rooms generated deterministically from the date.
- One way out per room, changing daily: a number code, a word, or a hidden key.
- Three separate trails of clues lead to it and any one is enough. Players are not shown the trails; hints point one out.
- Deterministic natural language interpretation. No dependency on a language model by default.
- Answers and hidden information stay server-side.
- Progressive hints. Players cannot become permanently stuck.
- No accounts or database; statistics are kept in the player's browser.

Not yet established:
- Difficulty has not been tested with players, or how long a room takes.

## Brand Commitments

The name is EscapeToday.

## Evidence on Hand

No players, testimonials, usage figures or press yet. Do not invent any. The only content is the generated rooms and the themes in `lib/game/content/`.

## Product Principles

- The player speaks freely; the world behaves deterministically.
- Short and satisfying to solve, effortless to interact with.
- Every room is solvable, and no action can ruin it.
- The conversation is the focus; supporting information stays out of its way.
- It reads like a story told by a game master, not a terminal or a chatbot.

## Accessibility & Inclusion

Keyboard operable, visible focus, the story announced to screen readers, reduced motion respected, 44px touch targets.
