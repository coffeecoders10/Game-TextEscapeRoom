/**
 * Game state travels with the player, encrypted and authenticated, so there is
 * no database, yet the client can neither read nor edit it.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { GENERATOR_VERSION } from "../game/generator.ts";
import type { GameState } from "../game/types.ts";
import { secret } from "./secret.ts";

export interface Session {
  v: number;
  day: number;
  state: GameState;
}

const key = () => createHash("sha256").update(`session:${secret()}`).digest();

export function seal(day: number, state: GameState): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify({ v: GENERATOR_VERSION, day, state })), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

/** Null if the token was tampered with, or comes from an older version of the game. */
export function open(token: string): Session | null {
  try {
    const raw = Buffer.from(token, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12), { authTagLength: 16 });
    decipher.setAuthTag(raw.subarray(12, 28));
    const session = JSON.parse(
      Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8"),
    ) as Session;
    return session.v === GENERATOR_VERSION ? session : null;
  } catch {
    return null;
  }
}
