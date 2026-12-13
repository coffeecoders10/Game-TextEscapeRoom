/** One small icon set: 20px grid, 1.6 stroke. */
const PATHS = {
  locked: "M6 9V6.5a4 4 0 0 1 8 0V9M4.5 9h11v8h-11zM10 12v2",
  open: "M6 9V6.5a4 4 0 0 1 7.7-1.5M4.5 9h11v8h-11zM10 12v2",
  hint: "M8 17h4M10 3a5 5 0 0 1 3 9c-.6.5-1 1.2-1 2H8c0-.8-.4-1.5-1-2a5 5 0 0 1 3-9Z",
  send: "M4 10h12M11 5l5 5-5 5",
  bag: "M4.5 7h11l-1 10h-9zM7.5 7a2.5 2.5 0 0 1 5 0",
  book: "M10 5.5C8.5 4 6 4 3.5 4.5v11C6 15 8.5 15 10 16.500c1.5-1.500 4-1.500 6.500-1v-11C14 4 11.500 4 10 5.500zm0 0v11",
  stats: "M4 16V11M10 16V4M16 16V8",
  help: "M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM7.8 7.8a2.2 2.2 0 1 1 3.1 2c-.6.3-.9.8-.9 1.4v.3M10 14.2v.1",
  close: "M5 5l10 10M15 5 5 15",
} as const;

export function Icon({ name, size = 20 }: { name: keyof typeof PATHS; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
