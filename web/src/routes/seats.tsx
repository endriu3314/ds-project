import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { SeatsPanel } from "../components/seats/seats-panel";
import type { SeatStore } from "../lib/api";

const notes: Record<SeatStore, string> = {
  naive:
    "Each replica books on its own copy, then tells the others without waiting. Concurrent bookings can leave replicas disagreeing for good. Click a free seat to book, your own seat to select it.",
  raft: "One leader orders every booking; a seat can be sold only once. Click a free seat to book, your own seat to select it.",
};

export const Route = createFileRoute("/seats")({
  component: RouteComponent,
});

function RouteComponent() {
  const [store, setStore] = useState<SeatStore>("raft");

  return (
    <section className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Seats</h1>
          <p className="text-sm text-slate-500 dark:text-stone-400">{notes[store]}</p>
        </div>
        <div className="flex rounded-lg bg-slate-100 p-0.5 text-sm dark:bg-stone-800">
          {(["naive", "raft"] as const).map((s) => (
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

      <SeatsPanel key={store} store={store} />
    </section>
  );
}
