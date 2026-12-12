import { NODES, type Node } from "../lib/nodes";
import { useNodeState } from "../lib/use-node-state";

function RawStateColumn({ node }: { node: Node }) {
  const { data, isError } = useNodeState(node);
  const { httpStatus: _s, latencyMs: _m, ...raw } = data ?? {};

  return (
    <div className="p-3">
      <div className="mb-2 font-mono text-xs font-semibold text-slate-300">
        {node.id} ·:{new URL(node.url).port}
      </div>
      {isError ? (
        <p className="text-xs text-red-400">node not reachable</p>
      ) : (
        <pre className="max-h-80 overflow-auto text-xs leading-relaxed">
          {data ? JSON.stringify(raw, null, 2) : "…"}
        </pre>
      )}
    </div>
  );
}

export function RawStateCard() {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-stone-800 dark:bg-stone-900">
      <h2 className="mb-3 font-semibold">Raw /state</h2>
      <div className="grid grid-cols-1 divide-y divide-slate-700 overflow-hidden rounded-lg bg-slate-950 text-slate-100 md:grid-cols-3 md:divide-x md:divide-y-0 dark:bg-black">
        {NODES.map((n) => (
          <RawStateColumn key={n.id} node={n} />
        ))}
      </div>
    </section>
  );
}
