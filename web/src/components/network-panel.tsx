import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  cutLink,
  fetchProxies,
  healLink,
  isCut,
  isSlow,
  linkLabel,
  SLOW_MS,
  slowLink,
  unslowLink,
} from "../lib/toxiproxy";

export function NetworkPanel() {
  const queryClient = useQueryClient();
  const { data, isError } = useQuery({
    queryKey: ["proxies"],
    queryFn: fetchProxies,
    retry: false,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["proxies"] });

  const toggleCut = useMutation({
    mutationFn: (p: { name: string; on: boolean }) => (p.on ? healLink(p.name) : cutLink(p.name)),
    onSuccess: refresh,
  });

  const toggleSlow = useMutation({
    mutationFn: (p: { name: string; on: boolean }) =>
      p.on ? unslowLink(p.name) : slowLink(p.name),
    onSuccess: refresh,
  });

  const busy = toggleCut.isPending || toggleSlow.isPending;

  return (
    <section className="mt-8 rounded-xl border border-slate-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
      <h2 className="mb-3 text-lg font-semibold">Network</h2>
      {isError && <p className="text-red-600 dark:text-red-300">Toxiproxy not reachable</p>}
      <div className="grid gap-2 sm:grid-cols-3">
        {data?.map((p) => {
          const cut = isCut(p);
          const slow = isSlow(p);
          return (
            <div
              key={p.name}
              className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 ${
                cut
                  ? "border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/40"
                  : slow
                    ? "border-amber-300 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40"
                    : "border-slate-200 dark:border-stone-800"
              }`}
            >
              <span className="font-mono">{linkLabel(p)}</span>
              <div className="flex gap-1">
                <button
                  onClick={() => toggleSlow.mutate({ name: p.name, on: slow })}
                  disabled={busy}
                  title={`adds ${SLOW_MS / 1000} s delay`}
                  className={`rounded px-2 py-1 text-sm font-medium text-white disabled:opacity-50 ${
                    slow ? "bg-green-600 hover:bg-green-700" : "bg-amber-500 hover:bg-amber-600"
                  }`}
                >
                  {slow ? "Normal" : "Slow"}
                </button>
                <button
                  onClick={() => toggleCut.mutate({ name: p.name, on: cut })}
                  disabled={busy}
                  className={`rounded px-2 py-1 text-sm font-medium text-white disabled:opacity-50 ${
                    cut ? "bg-green-600 hover:bg-green-700" : "bg-red-600 hover:bg-red-700"
                  }`}
                >
                  {cut ? "Heal" : "Cut"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
