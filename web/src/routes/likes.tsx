import { createFileRoute } from "@tanstack/react-router";
import { NODES } from "../lib/nodes";
import { LikesCard } from "../components/likes-card";
import type { LikeStore } from "../lib/api";
export const Route = createFileRoute("/likes")({
  component: RouteComponent,
});

const rows: { store: LikeStore; title: string; note: string }[] = [
  { store: "naive", title: "Naive counter", note: 'sends "+1" once, never repairs a lost message' },
  {
    store: "pn",
    title: "PN-counter + anti-entropy",
    note: "exchanges full state every second, merges with max",
  },
];

function RouteComponent() {
  return (
    <div>
      <section className="space-y-8">
        <h1 className="text-2xl font-bold">Eventual consistency: likes</h1>
        {rows.map((r) => (
          <div key={r.store} className="space-y-3">
            <div>
              <h2 className="text-xl font-semibold">{r.title}</h2>
              <p className="text-sm text-slate-500">{r.note}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {NODES.map((n) => (
                <LikesCard key={n.id} node={n} store={r.store} />
              ))}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
