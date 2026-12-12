import { createFileRoute } from "@tanstack/react-router";
import { NODES } from "../lib/nodes";
import { LikesCard } from "../components/likes-card";

export const Route = createFileRoute("/likes")({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <div>
      <section className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Likes</h1>
          <p className="text-sm text-slate-500">
            Demonstrates eventual consistency: each like is applied locally and gossiped to the
            other replicas — the PN-counter converges after a partition heals, the naive counter
            stays diverged.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {NODES.map((n) => (
            <LikesCard key={n.id} node={n} />
          ))}
        </div>
      </section>
    </div>
  );
}
