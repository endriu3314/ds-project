import type { UseQueryResult } from "@tanstack/react-query";
import { SEAT_IDS, type SeatResult } from "../lib/api";
import { SeatError } from "./seat-error";
import { useNodeState } from "../lib/use-node-state";
import type { Node } from "../lib/nodes";
import { RaftBadge } from "./raft-badge";

export function SeatCard({
  node,
  query,
  behind,
}: {
  node: Node;
  query: UseQueryResult<SeatResult>;
  behind?: number;
}) {
  const raft = useNodeState(node).data?.raft;
  const { data, error, isError, dataUpdatedAt } = query;
  const message = error?.message ?? "";

  return (
    <div
      className={`space-y-3 rounded-xl border p-4 shadow-sm ${
        isError
          ? "border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/40"
          : "border-slate-200 bg-white dark:border-stone-800 dark:bg-stone-900"
      }`}
    >
      <div className="flex flex-col">
        <h2 className="text-lg font-semibold">Replica {node.id.toUpperCase()}</h2>
        <RaftBadge raft={raft} />
      </div>

      {isError && (
        <div className="text-xs">
          <SeatError message={message} />
        </div>
      )}

      {data ? (
        <>
          {isError && (
            <div className="text-xs text-slate-500 dark:text-stone-400">
              stale: last good read at {new Date(dataUpdatedAt).toTimeString().slice(0, 8)}
            </div>
          )}
          <div className={`grid grid-cols-3 gap-1 ${isError ? "opacity-50" : ""}`}>
            {SEAT_IDS.map((s) => {
              const info = data.seats?.[s];
              const free = !info?.owner;
              return (
                <div
                  key={s}
                  className={`rounded border p-1.5 text-center text-xs ${
                    free
                      ? "border-green-200 bg-green-50 text-green-800 dark:border-green-900 dark:bg-green-950/40 dark:text-green-300"
                      : "border-slate-300 bg-slate-100 dark:border-stone-700 dark:bg-stone-800"
                  }`}
                >
                  <div className="font-semibold">{s}</div>
                  <div className="truncate">{free ? "free" : info?.owner}</div>
                  <div className="opacity-60">v{info?.version ?? 0}</div>
                </div>
              );
            })}
          </div>
          <div className="text-xs text-slate-500 dark:text-stone-400">
            index {data.index}
            {behind !== undefined && behind > 0 && (
              <span className="ml-2 font-semibold text-amber-600 dark:text-amber-400">
                behind by {behind}
              </span>
            )}
          </div>
        </>
      ) : (
        !isError && <div className="text-sm text-slate-400 dark:text-stone-400">loading…</div>
      )}
    </div>
  );
}
