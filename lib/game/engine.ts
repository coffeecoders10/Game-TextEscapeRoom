/**
 * The authoritative rules. `perform` takes a resolved action and returns a new
 * state plus narration; it knows nothing about how the player phrased it.
 *
 * Invariant: progress only accumulates. Nothing can be destroyed, dropped out of
 * reach, or spent on the wrong thing, so a room can never become unwinnable.
 */
import { takeHint } from "./hints.ts";
import { capital, article } from "./puzzles/kit.ts";
import type { Action, Entity, GameState, Line, Relation, Room, Verb } from "./types.ts";
import { isVisible, visibleEntities } from "./world.ts";

export interface Outcome {
  state: GameState;
  lines: Line[];
}

interface Turn {
  room: Room;
  state: GameState;
  lines: Line[];
}

const say = (t: Turn, text: string) => t.lines.push({ kind: "narration", text });
const push = <T>(list: T[], value: T) => {
  if (!list.includes(value)) list.push(value);
};

const list = (items: string[]) =>
  items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
const named = (entities: Entity[]) => list(entities.map((e) => article(e.name)));

const PREPOSITION: Record<Relation, string> = { on: "On", under: "Under", behind: "Behind", inside: "Inside" };

function concealed(t: Turn, host: string, relations?: Relation[]) {
  return Object.values(t.room.entities).filter(
    (e) =>
      e.place.at === "hidden" &&
      e.place.host === host &&
      (!relations || relations.includes(e.place.by)) &&
      !t.state.found.includes(e.id),
  );
}

function reveal(t: Turn, things: Entity[]) {
  for (const thing of things) push(t.state.found, thing.id);
  const last = things.at(-1);
  if (last) t.state.lastRef = last.id;
}

/** Contents of a container that are still sitting in it. */
function contents(t: Turn, lockId: string) {
  return visibleEntities(t.room, t.state).filter(
    (e) => e.place.at === "locked" && e.place.lock === lockId && !t.state.held.includes(e.id),
  );
}

function hold(t: Turn, entity: Entity) {
  push(t.state.held, entity.id);
  t.state.lastRef = entity.id;
}

/** Show a document and record it in the notebook. */
function document(t: Turn, entity: Entity) {
  const writing = [entity.text, t.state.revealed.includes(entity.id) ? entity.ink?.text : undefined]
    .filter(Boolean)
    .join("\n");
  if (!writing) return false;
  push(t.state.notes, entity.id);
  t.lines.push({ kind: "found", title: capital(entity.name), text: writing });
  return true;
}

function describeRoom(t: Turn) {
  const seen = visibleEntities(t.room, t.state);
  const fixtures = seen.filter((e) => e.kind === "fixture");
  const locked = seen.filter((e) => e.kind === "container" && !t.state.solved.includes(e.lock!));
  const loose = seen.filter((e) => e.kind === "item" && !t.state.held.includes(e.id));
  say(t, `Around you: the ${list(fixtures.map((e) => e.name))}.`);
  const exit = seen.find((e) => e.kind === "exit")!;
  if (locked.length) say(t, `Also here, and shut: the ${list(locked.map((e) => e.name))}.`);
  say(t, `The way out is the ${exit.name}.`);
  if (loose.length) say(t, `Lying where you found ${loose.length > 1 ? "them" : "it"}: ${named(loose)}.`);
}

function examine(t: Turn, e: Entity) {
  t.state.lastRef = e.id;
  if (e.lock && !t.state.solved.includes(e.lock)) t.state.focusLock = e.lock;

  if (e.kind === "item") {
    say(t, e.description);
    document(t, e);
    return;
  }

  say(t, e.description);
  if (e.kind === "exit") push(t.state.notes, e.id);
  if (e.lock && t.state.solved.includes(e.lock)) {
    const inside = contents(t, e.lock);
    say(t, inside.length ? `It stands open. Inside: ${named(inside)}.` : "It stands open and empty.");
  }
  if (e.ink && t.state.revealed.includes(e.id)) document(t, e);

  const onTop = concealed(t, e.id, ["on"]);
  if (onTop.length) {
    reveal(t, onTop);
    say(t, `Looking closely, you notice ${named(onTop)}.`);
  }
  const deeper = concealed(t, e.id).filter((x) => !onTop.includes(x));
  if (deeper.length) say(t, "Something about it suggests you haven't seen all of it yet.");
}

function search(t: Turn, e: Entity, relation?: Relation): void {
  t.state.lastRef = e.id;
  if (e.lock) {
    if (t.state.solved.includes(e.lock)) return examine(t, e);
    if (!relation || relation === "inside") return open(t, e);
    say(t, `There is nothing ${relation === "on" ? "on" : relation} the ${e.name} but dust.`);
    return;
  }
  if (e.kind === "item") return examine(t, e);

  const things = concealed(t, e.id, relation ? [relation] : undefined);
  if (!things.length) {
    say(
      t,
      relation
        ? `You check ${relation} the ${e.name}. Nothing new.`
        : `You go over the ${e.name} with care and turn up nothing new.`,
    );
    return;
  }
  reveal(t, things);
  const by = things[0].place.at === "hidden" ? things[0].place.by : "inside";
  say(t, `${PREPOSITION[relation ?? by]} the ${e.name} you find ${named(things)}.`);
}

function open(t: Turn, e: Entity): void {
  t.state.lastRef = e.id;
  if (e.lock) {
    if (t.state.solved.includes(e.lock)) return examine(t, e);
    const lock = t.room.locks[e.lock];
    if (lock.type === "key" && t.state.held.includes(lock.key!)) return unlock(t, lock.id, `You use the ${t.room.entities[lock.key!].name}.`);
    t.state.focusLock = e.lock;
    say(t, lock.slot ? `${e.description} Say which ${lock.slot} to open.` : `It is locked. ${e.description}`);
    return;
  }
  if (e.kind === "fixture" && concealed(t, e.id, ["inside"]).length) return search(t, e, "inside");
  if (e.kind === "item") return examine(t, e);
  say(t, `There is nothing to open about the ${e.name}.`);
}

function take(t: Turn, e: Entity) {
  t.state.lastRef = e.id;
  if (!e.portable) {
    say(t, e.kind === "exit" ? "The way out is not something you can pocket." : `The ${e.name} is staying where it is.`);
    return;
  }
  if (t.state.held.includes(e.id)) {
    say(t, `You already have the ${e.name}.`);
    return;
  }
  hold(t, e);
  say(t, `You take the ${e.name}.`);
}

function read(t: Turn, e: Entity) {
  t.state.lastRef = e.id;
  if (e.kind === "exit") return examine(t, e);
  if (e.portable && !t.state.held.includes(e.id)) {
    hold(t, e);
    say(t, `You pick up the ${e.name}.`);
  }
  if (!document(t, e)) say(t, `There is no writing on the ${e.name}. ${e.description}`);
}

function combine(t: Turn, a: Entity, b: Entity) {
  const recipe = t.room.recipes.find((r) => r.parts.includes(a.id) && r.parts.includes(b.id) && a.id !== b.id);
  if (!recipe) {
    say(t, `You try the ${a.name} with the ${b.name}. They have nothing to say to each other.`);
    return;
  }
  const result = t.room.entities[recipe.result];
  push(t.state.found, result.id);
  t.state.held = t.state.held.filter((id) => !recipe.parts.includes(id));
  hold(t, result);
  t.lines.push({ kind: "success", text: recipe.text });
}

function applyItem(t: Turn, item: Entity, target?: Entity) {
  if (item.portable && !t.state.held.includes(item.id)) {
    hold(t, item);
    say(t, `You pick up the ${item.name}.`);
  }
  if (target?.portable && t.room.recipes.some((r) => r.parts.includes(item.id) && r.parts.includes(target.id))) {
    if (!t.state.held.includes(target.id)) hold(t, target);
    return combine(t, item, target);
  }

  if (!target) {
    const fitted = Object.values(t.room.locks).find(
      (l) => l.key === item.id && !t.state.solved.includes(l.id) && isVisible(t.room, t.state, l.host),
    );
    if (fitted) return unlock(t, fitted.id, `You use the ${item.name}.`);
    const canvas = Object.values(t.room.entities).some((e) => e.ink?.tool === item.id);
    if (canvas) {
      say(t, `What do you want to shine the ${item.name} on?`);
      t.state.pending = { kind: "verb", intent: { verb: "use", other: item.id }, options: [] };
      return;
    }
    if (item.text) return read(t, item);
    say(t, `You turn the ${item.name} over in your hands. It may want something to go with it, or somewhere to be used.`);
    return;
  }

  t.state.lastRef = target.id;
  if (target.ink?.tool === item.id) {
    push(t.state.revealed, target.id);
    push(t.state.notes, target.id);
    say(t, `You hold the light close to the ${target.name}. Writing swims up out of nothing.`);
    t.lines.push({ kind: "found", title: capital(target.name), text: target.ink.text });
    return;
  }
  const isTool = Object.values(t.room.entities).some((e) => e.ink?.tool === item.id);
  if (isTool) {
    say(t, `The strange light slides over the ${target.name}. Nothing answers it.`);
    return;
  }
  if (target.lock && !t.state.solved.includes(target.lock)) {
    t.state.focusLock = target.lock;
    const lock = t.room.locks[target.lock];
    if (lock.key === item.id) return unlock(t, lock.id, `You use the ${item.name} on the ${target.name}.`);
    const wants = { digits: "numbers", word: "a word", key: "something else", sequence: "its buttons pressed in order" }[lock.type];
    say(t, `The ${target.name} has no use for the ${item.name}. What it wants is ${wants}.`);
    return;
  }
  say(t, `You bring the ${item.name} to the ${target.name}. Nothing happens.`);
}

function answer(t: Turn, lockId: string, raw: string) {
  const lock = t.room.locks[lockId];
  const host = t.room.entities[lock.host];
  t.state.lastRef = host.id;
  if (t.state.solved.includes(lockId)) {
    say(t, `The ${host.name} is already open.`);
    return;
  }
  if (lock.type === "key") {
    say(t, `The ${host.name} has nowhere to put that. It wants a key or a tool.`);
    return;
  }
  t.state.focusLock = lockId;

  const value = lock.type === "sequence" ? raw.toLowerCase() : raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const length = lock.type === "sequence" ? value.split(",").length : value.length;
  if (length !== lock.length && !lock.slot) {
    const unit = lock.type === "digits" ? "figures" : lock.type === "word" ? "letters" : "presses, given all together";
    say(t, `The ${host.name} takes exactly ${lock.length} ${unit}.`);
    return;
  }
  const shown = lock.type === "sequence" ? value.split(",").join(", ") : value;
  if (value !== lock.answer) {
    say(t, lock.slot ? `You pull out ${lock.slot} ${shown}. Nothing in it that helps.` : `You try ${shown} on the ${host.name}. It holds fast.`);
    return;
  }
  unlock(t, lockId, lock.slot ? `${capital(lock.slot)} ${shown}.` : `${shown}.`);
}

function unlock(t: Turn, lockId: string, lead: string) {
  const lock = t.room.locks[lockId];
  t.state.lastRef = lock.host;
  t.state.solved.push(lockId);
  t.state.focusLock = undefined;
  t.lines.push({ kind: "success", text: `${lead} ${lock.openText}` });
  if (lockId === t.room.exitLock) {
    for (const text of t.room.escapeText) say(t, text);
    t.state.escapedAt = Date.now();
    return;
  }
  const inside = contents(t, lockId);
  if (inside.length) {
    say(t, `Inside you find ${named(inside)}.`);
    t.state.lastRef = inside[0].id;
  }
}

const FLAVOR: Partial<Record<Verb, string>> = {
  break: "You consider violence, and the room waits politely until you reconsider. Whoever built this expects you to think your way out.",
  eat: "You think better of putting that in your mouth.",
  listen: "You hold your breath and listen.",
  smell: "Dust, old metal, and the faint smell of someone's long patience.",
  close: "You leave things as they are. Nothing here needs shutting.",
};

export function perform(room: Room, previous: GameState, action: Action): Outcome {
  const state: GameState = structuredClone(previous);
  const t: Turn = { room, state, lines: [] };
  const get = (id: string) => (isVisible(room, state, id) ? room.entities[id] : undefined);
  const missing = () => say(t, "You can't find that here.");
  const free = action.type === "help" || action.type === "hint" || action.type === "inventory";
  if (!free) state.moves++;

  switch (action.type) {
    case "look":
      describeRoom(t);
      break;
    case "inventory": {
      const held = state.held.map((id) => room.entities[id]);
      say(t, held.length ? `You are carrying ${named(held)}.` : "Your hands and pockets are empty.");
      break;
    }
    case "help":
      say(t, "Just say what you want to do, in your own words. Look around, examine things, search under and behind them, pick things up, put them together. When something wants a code or a word, say it.");
      break;
    case "hint":
      t.lines.push({ kind: "hint", text: takeHint(room, state) });
      break;
    case "answer":
      answer(t, action.lock, action.value);
      break;
    case "use": {
      const item = get(action.item);
      const target = action.target ? get(action.target) : undefined;
      if (!item || (action.target && !target)) missing();
      else if (!item.portable && target) applyItem(t, target, item);
      else if (!item.portable) search(t, item);
      else applyItem(t, item, target);
      break;
    }
    case "combine": {
      const a = get(action.a);
      const b = get(action.b);
      if (!a || !b) missing();
      else applyItem(t, a, b);
      break;
    }
    case "flavor": {
      const target = action.target ? get(action.target) : undefined;
      if (action.verb === "listen") say(t, `${FLAVOR.listen} ${room.ambience[state.moves % room.ambience.length]}`);
      else say(t, FLAVOR[action.verb] ?? (target ? target.description : "Nothing comes of it."));
      break;
    }
    default: {
      const target = get(action.target);
      if (!target) missing();
      else if (action.type === "examine") examine(t, target);
      else if (action.type === "search") search(t, target, action.relation);
      else if (action.type === "move") {
        if (target.kind !== "fixture") say(t, `Moving the ${target.name} about reveals nothing.`);
        else {
          const things = concealed(t, target.id, ["under", "behind"]);
          if (!things.length) say(t, `You shift the ${target.name} a little and find nothing new.`);
          else {
            reveal(t, things);
            say(t, `Moving the ${target.name} uncovers ${named(things)}.`);
          }
        }
      } else if (action.type === "take") take(t, target);
      else if (action.type === "open") open(t, target);
      else if (action.type === "read") read(t, target);
      else say(t, FLAVOR.close!);
    }
  }
  return { state: t.state, lines: t.lines };
}
