"use client";

import { Tabs } from "radix-ui";
import type { GameView } from "@/lib/shared/protocol";

export type SatchelTab = "carrying" | "notebook";

/** What the player has: objects, and everything they've read. */
export function Satchel({
  view,
  jotting,
  onJot,
  tab,
  onTab,
}: {
  view: GameView;
  jotting: string;
  onJot(text: string): void;
  tab: SatchelTab;
  onTab(tab: SatchelTab): void;
}) {
  // Clues are filed under the lock they are stamped for, so two trails don't tangle.
  const groups = new Map<string, GameView["notebook"]>();
  for (const note of view.notebook) groups.set(note.group, [...(groups.get(note.group) ?? []), note]);

  const toHand = view.carrying.filter((item) => !item.filed);
  const filed = view.carrying.filter((item) => item.filed);

  return (
    <Tabs.Root className="satchel" value={tab} onValueChange={(v) => onTab(v as SatchelTab)}>
      <Tabs.List className="tabs" aria-label="Your things">
        <Tabs.Trigger className="tab" value="carrying">
          Carrying <span className="count">{view.carrying.length}</span>
        </Tabs.Trigger>
        <Tabs.Trigger className="tab" value="notebook">
          Notebook <span className="count">{view.notebook.length}</span>
        </Tabs.Trigger>
      </Tabs.List>

      <Tabs.Content value="carrying" className="tab-panel">
        {view.carrying.length === 0 ? (
          <p className="quiet">Nothing yet. Things you pick up are kept here.</p>
        ) : null}
        {toHand.length ? (
          <ul className="things">
            {toHand.map((item) => (
              <li key={item.id}>
                <h3>{item.name}</h3>
                <p>{item.description}</p>
              </li>
            ))}
          </ul>
        ) : null}
        {filed.length ? (
          <p className="quiet">
            Also on you, and copied into your notebook: {filed.map((item) => item.name).join(", ")}.
          </p>
        ) : null}
      </Tabs.Content>

      <Tabs.Content value="notebook" className="tab-panel">
        {view.notebook.length ? (
          [...groups].map(([group, notes]) => (
            <section key={group} className="group">
              <h3>{group}</h3>
              <ul className="things">
                {notes.map((note) => (
                  <li key={note.id} className="paper">
                    <h4>{note.title}</h4>
                    <p>{note.text}</p>
                  </li>
                ))}
              </ul>
            </section>
          ))
        ) : (
          <p className="quiet">Anything you read is copied here, filed by the mark stamped on it.</p>
        )}
        <label className="jot">
          <span>Your own notes</span>
          <textarea
            value={jotting}
            onChange={(e) => onJot(e.target.value)}
            rows={4}
            maxLength={2000}
            placeholder="Theories, sums, crossed-out guesses"
          />
        </label>
      </Tabs.Content>
    </Tabs.Root>
  );
}
