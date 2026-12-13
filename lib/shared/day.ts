/** The daily calendar, shared so the client can name today's room before asking for it. */

/** Room No. 1 opened at midnight UTC on this date. */
export const EPOCH = Date.UTC(2026, 11, 13);
export const DAY_MS = 86_400_000;

export const dayIndex = (now: number) => Math.floor((now - EPOCH) / DAY_MS);
export const roomNumber = (now: number) => dayIndex(now) + 1;
export const nextResetAt = (now: number) => EPOCH + (dayIndex(now) + 1) * DAY_MS;
