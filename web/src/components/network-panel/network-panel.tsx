import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchProxies, restoreLink } from "../../lib/toxiproxy";
import { NetworkGraph } from "./network-graph";
import { ConnectionCard } from "./connection-card";
import { FaultsList } from "./faults-list";
import { IsolateButtons } from "./isolate-buttons";

export function NetworkPanel() {
  const [open, setOpen] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { data, isError } = useQuery({
    queryKey: ["proxies"],
    queryFn: fetchProxies,
    retry: false,
  });

  const healAll = useMutation({
    mutationFn: async () => {
      for (const p of data ?? []) await restoreLink(p.name);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["proxies"] }),
  });

  if (!open) {
    return (
      <aside className="flex w-10 flex-col items-center gap-2 border-l border-slate-200 bg-white py-2 dark:border-stone-800 dark:bg-stone-900">
        <button
          onClick={() => setOpen(true)}
          title="Show network panel"
          className="rounded p-1 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-stone-700 dark:hover:text-white"
        >
          «
        </button>
        <span className="text-xs font-medium text-gray-400 [writing-mode:vertical-rl] dark:text-gray-500">
          Network
        </span>
      </aside>
    );
  }

  return (
    <aside className="flex w-92 flex-col gap-3 overflow-y-auto border-l border-slate-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Network</h2>
        <div className="flex items-center gap-1">
          <button
            onClick={() => healAll.mutate()}
            disabled={healAll.isPending}
            className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium transition-colors hover:bg-gray-50 disabled:opacity-50 dark:border-stone-700 dark:hover:bg-stone-700"
          >
            Heal all
          </button>
          <button
            onClick={() => setOpen(false)}
            title="Hide network panel"
            className="rounded p-1 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-stone-700 dark:hover:text-white"
          >
            »
          </button>
        </div>
      </div>
      <NetworkGraph links={data} selected={selected} onSelect={setSelected} />
      <ConnectionCard links={data} selected={selected} onSelect={setSelected} />
      <IsolateButtons links={data} />
      <FaultsList links={data} />
      {isError && <p className="text-red-600 dark:text-red-300">Toxiproxy not reachable</p>}
    </aside>
  );
}
