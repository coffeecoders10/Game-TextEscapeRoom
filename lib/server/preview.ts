/**
 * Lets a tester open other days' rooms. On while developing; in production it
 * stays off unless PREVIEW_DAYS is set, because it would give away the future.
 */
export const previewDays = () => process.env.NODE_ENV !== "production" || process.env.PREVIEW_DAYS === "true";
