import { createFileRoute } from "@tanstack/react-router";
import { NODES } from "../lib/nodes";
import { ReplicaCard } from "../components/replica-card";
import { RawStateCard } from "../components/raw-state-card";

export const Route = createFileRoute("/")({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <div>
      <h1 className="mb-4 text-3xl font-semibold">Overview</h1>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {NODES.map((n) => (
          <ReplicaCard key={n.id} node={n} />
        ))}
      </div>
      <div className="mt-4">
        <RawStateCard />
      </div>
    </div>
  );
}
