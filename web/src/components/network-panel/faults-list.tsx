import { useMutation, useQueryClient } from "@tanstack/react-query";
import { linkLabel, removeToxic, type Proxy } from "../../lib/toxiproxy";

type Fault = { key: string; label: string; toxics: string[] };

function faultsOf(p: Proxy): Fault[] {
  const names = p.toxics.map((t) => t.name);
  const faults: Fault[] = [];

  const cut = names.filter((n) => n.startsWith("blackhole"));
  if (cut.length) {
    faults.push({ key: `${p.name}:cut`, label: "cut", toxics: cut });
  }

  const slow = p.toxics.find((t) => t.name === "slow_up");
  if (slow) {
    const l = slow.attributes?.latency;
    const j = slow.attributes?.jitter;
    faults.push({
      key: `${p.name}:latency`,
      label: l != null ? `latency ${l}ms${j ? ` ±${j}ms` : ""}` : "latency",
      toxics: ["slow_up"],
    });
  }

  return faults;
}

export function FaultsList({ links }: { links: Proxy[] | undefined }) {
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: async (f: { proxy: string; toxics: string[] }) => {
      for (const t of f.toxics) await removeToxic(f.proxy, t);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["proxies"] }),
  });

  const faults = (links ?? []).flatMap((p) =>
    faultsOf(p).map((f) => ({ ...f, proxy: p.name, proxyLabel: linkLabel(p) })),
  );

  return (
    <div className="shrink-0">
      <h3 className="mb-1.5 text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400">
        Active faults
      </h3>
      {faults.length === 0 ? (
        <p className="text-xs text-gray-400 dark:text-gray-500">None</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {faults.map((f) => (
            <li
              key={f.key}
              className="flex items-center justify-between gap-2 rounded-md border border-slate-200 px-2 py-1 text-xs dark:border-stone-700"
            >
              <span className="font-mono">
                {f.proxyLabel} · {f.label}
              </span>
              <button
                onClick={() => remove.mutate({ proxy: f.proxy, toxics: f.toxics })}
                disabled={remove.isPending}
                title="Remove fault"
                className="rounded px-1 leading-none text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:hover:bg-red-950/40 dark:hover:text-red-400"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
