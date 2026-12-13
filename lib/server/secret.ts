const DEVELOPMENT_SECRET = "escapetoday-development-secret";
let warned = false;

export function secret(): string {
  const value = process.env.ROOM_SECRET;
  if (value) return value;
  if (process.env.NODE_ENV === "production" && !warned) {
    warned = true;
    console.warn("ROOM_SECRET is not set. Anyone with the source can work out upcoming rooms.");
  }
  return DEVELOPMENT_SECRET;
}
