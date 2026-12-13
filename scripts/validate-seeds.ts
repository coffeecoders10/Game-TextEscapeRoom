/** Usage: npm run validate [count] — generate and solve many rooms. */
import { compose } from "../lib/game/generator.ts";
import { validateSeed } from "../lib/game/validate.ts";

const count = Number(process.argv[2] ?? 5000);
const seen: Record<string, number> = {};
let failures = 0;

for (let i = 0; i < count; i++) {
  const seed = `check-${i}`;
  try {
    const problems = validateSeed(seed, i);
    for (const r of compose(seed, i).room.puzzles.flatMap((p) => p.routes)) seen[r.method] = (seen[r.method] ?? 0) + 1;
    if (problems.length) {
      failures++;
      if (failures <= 10) console.error(seed, problems);
    }
  } catch (error) {
    failures++;
    if (failures <= 10) console.error(seed, error);
  }
}

console.log(`${count} rooms checked, ${failures} with problems.`);
console.log("Route methods:", seen);
process.exitCode = failures ? 1 : 0;
