/** Which room is today's. Server only: the seed depends on a secret. */
import { createHmac } from "node:crypto";
import { generateRoom } from "../game/generator.ts";
import type { Room } from "../game/types.ts";
import { secret } from "./secret.ts";

const rooms = new Map<number, Room>();

export function roomFor(day: number): Room {
  let room = rooms.get(day);
  if (!room) {
    // Mixing the secret in keeps future rooms unpredictable from the source code.
    const seed = createHmac("sha256", secret()).update(`room:${day}`).digest("hex");
    room = generateRoom(seed, day);
    if (rooms.size > 4) rooms.clear();
    rooms.set(day, room);
  }
  return room;
}
