import { createFileRoute } from "@tanstack/react-router";
import { NODES } from "../lib/nodes";
import { FeedCard } from "../components/feed-card";
import type { FeedStore } from "../lib/api";

const rows: { store: FeedStore; title: string; note: string }[] = [
  { store: "naive", title: "Naive feed", note: "shows messages in the order they arrive" },
  {
    store: "causal",
    title: "Causal feed (vector clocks)",
    note: "holds a message back until everything its author had seen has arrived",
  },
];

export const Route = createFileRoute("/feed")({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <div>
      <section className="space-y-8">
        <h1 className="text-2xl font-bold">Causal consistency: feed</h1>
        {rows.map((r) => (
          <div key={r.store} className="space-y-3">
            <div>
              <h2 className="text-xl font-semibold">{r.title}</h2>
              <p className="text-sm text-slate-500">{r.note}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {NODES.map((n) => (
                <FeedCard key={n.id} node={n} store={r.store} />
              ))}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
