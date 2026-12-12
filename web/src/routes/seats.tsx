import { createFileRoute } from "@tanstack/react-router";
import { SeatsRow } from "../components/seats-row";

export const Route = createFileRoute("/seats")({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <div>
      <section className="space-y-8">
        <h1 className="text-2xl font-bold">Strong consistency: seats</h1>
        <SeatsRow store="naive" />
        <SeatsRow store="raft" />
      </section>
    </div>
  );
}
