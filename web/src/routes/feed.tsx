import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { NODES } from "../lib/nodes";
import { FeedCard } from "../components/feed-card";
import type { FeedStore } from "../lib/api";

const notes: Record<FeedStore, string> = {
  naive: "Every message is shown the moment it arrives, in any order",
  causal: "A replica shows a reply only after it has the message being replied to",
};

export const Route = createFileRoute("/feed")({
  component: RouteComponent,
});

function RouteComponent() {
  const [store, setStore] = useState<FeedStore>("causal");

  return (
    <section className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Match feed</h1>
          <p className="text-sm text-slate-500 dark:text-stone-400">{notes[store]}</p>
        </div>
        <div className="flex rounded-lg bg-slate-100 p-0.5 text-sm dark:bg-stone-800">
          {(["naive", "causal"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStore(s)}
              className={`rounded-md px-3 py-1 capitalize ${
                store === s
                  ? "bg-stone-900 font-medium text-white dark:bg-stone-100 dark:text-stone-900"
                  : "text-slate-500 hover:text-slate-700 dark:text-stone-400 dark:hover:text-stone-200"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {NODES.map((n) => (
          <FeedCard key={n.id} node={n} store={store} />
        ))}
      </div>
    </section>
  );
}
