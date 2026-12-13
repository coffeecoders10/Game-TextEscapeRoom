import { previewDays } from "@/lib/server/preview";
import { Game } from "./components/Game";

export default function Page() {
  return <Game previews={previewDays()} />;
}
