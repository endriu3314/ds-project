import { createFileRoute } from "@tanstack/react-router";
import { NODES } from "../lib/nodes";
import { ReplicaCard } from "../components/replica-card";

export const Route = createFileRoute("/")({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <div>
      <div className="grid grid-cols-3 gap-4">
        {NODES.map((n) => (
          <ReplicaCard key={n.id} node={n} />
        ))}
      </div>
    </div>
  );
}
