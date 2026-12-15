"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type KeyboardEvent } from "react";
import { record, serverSnapshot, snapshot, subscribe, update } from "@/lib/client/store";
import { nextResetAt, roomNumber } from "@/lib/shared/day";
import { MAX_INPUT, type GameRequest, type GameResponse } from "@/lib/shared/protocol";
import { HowToPlay } from "./HowToPlay";
import { Icon } from "./icons";
import { Countdown, Elapsed, ShareResult, Statistics, useNow } from "./Records";
import { Satchel, type SatchelTab } from "./Satchel";
import { Sheet } from "./Sheet";
import { Transcript } from "./Transcript";

type Panel = "help" | "stats" | "things" | null;

const PROBLEMS: Record<string, string> = {
  "stale-session": "The room has been rebuilt since you were last here. Start again to step into the new one.",
  network: "Your words didn’t reach the room. Check your connection and send them again.",
};

async function call(request: GameRequest): Promise<GameResponse> {
  // fetch skips basePath, so the prefix has to be added by hand.
  const response = await fetch(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/game`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(request),
  });
  if (!response.ok) throw new Error(response.status === 409 ? "stale-session" : "network");
  return response.json();
}

export function Game({ previews }: { previews: boolean }) {
  const saved = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const now = useNow();
  const [panel, setPanel] = useState<Panel>(null);
  const [tab, setTab] = useState<SatchelTab>("carrying");
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [freshFrom, setFreshFrom] = useState(Number.MAX_SAFE_INTEGER);
  const busy = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const story = useRef<HTMLDivElement>(null);

  const game = saved?.game;
  const view = game?.view;
  const escaped = Boolean(view?.escapedAt);
  const today = now ? roomNumber(now) : (view?.todayNumber ?? 1);
  const newRoom = view && !previews ? today > view.number : false;
  /** The room lightens as more gets read, without saying how much there is. */
  const opened = Math.min(view?.notebook.length ?? 0, 6);
  const length = game?.log.length ?? 0;

  // The page takes on the colour of today's room, and lightens as locks open.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = view?.themeId ?? "threshold";
    root.dataset.escaped = String(escaped);
    root.style.setProperty("--opened", String(opened));
  }, [view?.themeId, escaped, opened]);

  // Bring the latest exchange to the top of the story, so long replies read downwards.
  useEffect(() => {
    const scroller = story.current;
    if (!scroller) return;
    const mine = scroller.querySelectorAll<HTMLElement>(".line-you");
    const latest = mine[mine.length - 1];
    scroller.scrollTo({
      top: latest ? latest.offsetTop - 16 : 0,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }, [length, pending]);

  async function send(request: GameRequest, said?: string) {
    if (busy.current) return;
    busy.current = true;
    setProblem(null);
    setPending(said ?? "");
    try {
      const response = await call(request);
      const fresh = request.type === "begin";
      // Where the new narration will start once it is appended.
      setFreshFrom(fresh ? 0 : length + (said ? 1 : 0));
      record(response, said, fresh, previews);
    } catch (error) {
      setProblem((error as Error).message === "stale-session" ? "stale-session" : "network");
      if (said) setDraft(said);
    } finally {
      busy.current = false;
      setPending(null);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !game || busy.current) return;
    setDraft("");
    void send({ type: "say", token: game.token, input: text }, text);
  }

  /** Up arrow brings back the last thing said. */
  function recall(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "ArrowUp" || draft) return;
    const last = game?.log.findLast((e) => e.kind === "you");
    if (last) {
      event.preventDefault();
      setDraft(last.text);
    }
  }

  function askHint() {
    if (game) void send({ type: "hint", token: game.token }, "A hint, please.");
    input.current?.focus();
  }

  const begin = (day?: number) => void send({ type: "begin", day });
  const openThings = (next: SatchelTab) => {
    setTab(next);
    setPanel("things");
  };

  // Server render and first client paint: storage hasn't been read yet.
  if (!saved) return <main className="threshold" aria-busy="true" />;

  const jotting = view ? (saved.jottings[view.number] ?? "") : "";
  const jot = (text: string) =>
    update((s) => ({ ...s, jottings: { ...s.jottings, [view!.number]: text } }));

  const sheets = (
    <>
      <Sheet open={panel === "help"} onOpenChange={(o) => setPanel(o ? "help" : null)} title="How to play">
        <HowToPlay />
      </Sheet>
      <Sheet open={panel === "stats"} onOpenChange={(o) => setPanel(o ? "stats" : null)} title="Your record">
        <Statistics records={saved.records} today={today} />
        {now ? (
          <p className="quiet">
            Next room in <Countdown to={nextResetAt(now)} />
          </p>
        ) : null}
      </Sheet>
    </>
  );

  const tools = (
    <nav className="tools" aria-label="Game">
      <button type="button" className="icon-button" onClick={() => setPanel("help")} aria-label="How to play">
        <Icon name="help" />
      </button>
      <button type="button" className="icon-button" onClick={() => setPanel("stats")} aria-label="Your record">
        <Icon name="stats" />
      </button>
    </nav>
  );

  /** Testing only: jump between today's room and the two after it. */
  const previewBar = previews ? (
    <div className="preview" role="group" aria-label="Preview other days">
      <span>Testing</span>
      {[today, today + 1, today + 2].map((day) => (
        <button type="button" key={day} className="chip" aria-pressed={view?.number === day} onClick={() => begin(day)} disabled={pending !== null}>
          Room {day}
        </button>
      ))}
    </div>
  ) : null;

  if (!game || !view) {
    return (
      <main className="threshold">
        {tools}
        <div className="door">
          <h1>EscapeToday</h1>
          <p className="door-number">Room No. {today}</p>
          <p>A new locked room every day. The same one for everyone, and only your wits to open it.</p>
          <HowToPlay />
          <button type="button" className="button button-large" onClick={() => begin()} disabled={pending !== null}>
            {pending !== null ? "Waking" : "Wake up"}
          </button>
          {previewBar}
          {problem ? <p role="alert">{PROBLEMS[problem]}</p> : null}
        </div>
        {sheets}
      </main>
    );
  }

  return (
    <div className="game">
      <header className="masthead">
        <div>
          <h1>{view.title}</h1>
          <p className="quiet">
            EscapeToday No. {view.number}
            <span className="masthead-time">
              <Elapsed since={view.startedAt} until={view.escapedAt} />
            </span>
          </p>
        </div>
        {tools}
        {previewBar}
      </header>

      <main className="stage">
        <div className="story" ref={story} tabIndex={0} aria-label="The story so far">
          <div className="column">
            <Transcript log={game.log} freshFrom={freshFrom} />
            {pending ? <p className="line line-you">{pending}</p> : null}
            {escaped ? (
              <section className="ending" aria-label="Result">
                <h2>You’re out.</h2>
                <ShareResult view={view} />
                <Statistics records={saved.records} today={today} />
                <p className="quiet">
                  {newRoom ? "A new room is waiting." : <>Next room in <Countdown to={view.nextResetAt} /></>}
                </p>
              </section>
            ) : null}
          </div>
        </div>

        <div className="dock">
          <div className="column">
            {problem ? (
              <p className="problem" role="alert">
                {PROBLEMS[problem]}
              </p>
            ) : null}
            {newRoom || problem === "stale-session" ? (
              <div className="rollover">
                <p>{newRoom ? `Room No. ${today} has opened.` : null}</p>
                <button type="button" className="button" onClick={() => begin()}>
                  {newRoom ? "Enter the new room" : "Start again"}
                </button>
              </div>
            ) : null}
            {!escaped ? (
              <form className="composer" onSubmit={submit}>
                <label htmlFor="say" className="sr-only">
                  What do you do?
                </label>
                <input
                  id="say"
                  ref={input}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={recall}
                  placeholder="What do you do?"
                  autoComplete="off"
                  autoCapitalize="none"
                  enterKeyHint="send"
                  maxLength={MAX_INPUT}
                />
                <button type="submit" className="send" aria-label="Send" disabled={!draft.trim() || pending !== null}>
                  <Icon name="send" />
                </button>
              </form>
            ) : null}
            <div className="quickbar">
              <button type="button" className="chip" onClick={() => openThings("carrying")}>
                <Icon name="bag" size={18} /> Carrying {view.carrying.length}
              </button>
              <button type="button" className="chip" onClick={() => openThings("notebook")}>
                <Icon name="book" size={18} /> Notebook {view.notebook.length}
              </button>
              {!escaped ? (
                <button type="button" className="chip hint-chip" onClick={askHint} disabled={pending !== null}>
                  <Icon name="hint" size={18} /> Hint
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </main>

      <aside className="rail" aria-label="The room">
        <section>
          <h2>The {view.door.name}</h2>
          <p className="quiet">{view.door.open ? "Open." : view.door.wants}</p>
        </section>
        <Satchel view={view} jotting={jotting} onJot={jot} tab={tab} onTab={setTab} />
        {!escaped ? (
          <button type="button" className="button button-quiet" onClick={askHint} disabled={pending !== null}>
            <Icon name="hint" size={18} /> Ask for a hint{view.hintsUsed ? ` (${view.hintsUsed} used)` : ""}
          </button>
        ) : null}
      </aside>

      {sheets}
      <Sheet open={panel === "things"} onOpenChange={(o) => setPanel(o ? "things" : null)} title="Your things">
        <Satchel view={view} jotting={jotting} onJot={jot} tab={tab} onTab={setTab} />
      </Sheet>
    </div>
  );
}
