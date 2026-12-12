import type { Node } from "../lib/nodes";
import { useNodeState } from "../lib/use-node-state";
import { RaftBadge } from "./raft-badge";

export function ReplicaCard({ node }: { node: Node }) {
  const { data, isError } = useNodeState(node);
  const peers = Object.entries(data?.peers ?? {});

  return (
    <section
      className={`rounded-xl border p-4 shadow-sm ${
        isError
          ? "border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/40"
          : "border-slate-200 bg-white dark:border-stone-800 dark:bg-stone-900"
      }`}
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex flex-col">
          <h2 className="text-lg font-semibold">Replica {node.id.toUpperCase()}</h2>
          <RaftBadge raft={data?.raft} />
        </div>
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
            isError
              ? "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"
              : "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300"
          }`}
        >
          {isError ? "down" : "up"}
        </span>
      </div>

      {isError ? (
        <p className="text-sm font-medium text-red-700 dark:text-red-300">node not reachable</p>
      ) : (
        data && (
          <>
            {peers.length > 0 && (
              <div className="mb-3 space-y-1.5">
                {peers.map(([id, peer]) => (
                  <div key={id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="font-mono text-slate-600 dark:text-stone-300">to {id}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        peer.ok
                          ? "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300"
                          : "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"
                      }`}
                    >
                      {peer.ok ? `ok, ${peer.latency} ms` : "unreachable"}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <pre className="max-h-64 overflow-auto rounded-lg bg-slate-950 p-3 text-xs leading-relaxed text-slate-100 dark:bg-black">
              {JSON.stringify(data, null, 2)}
            </pre>
          </>
        )
      )}
    </section>
  );
}
