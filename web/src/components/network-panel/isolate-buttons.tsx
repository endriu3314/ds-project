import { useMutation, useQueryClient } from "@tanstack/react-query";
import { cutLink, isCut, parseLink, restoreLink, type Proxy } from "../../lib/toxiproxy";
import { NODES } from "./connections";

export function IsolateButtons({ links }: { links: Proxy[] | undefined }) {
  const queryClient = useQueryClient();
  const toggle = useMutation({
    mutationFn: async (p: { targets: Proxy[]; isolated: boolean }) => {
      for (const l of p.targets) {
        if (p.isolated) await restoreLink(l.name);
        else await cutLink(l.name);
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["proxies"] }),
  });

  return (
    <div className="shrink-0">
      <h3 className="mb-1.5 text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400">
        Isolate nodes
      </h3>
      <div className="grid grid-cols-3 gap-1">
        {NODES.map((n) => {
          const targets = (links ?? []).filter((p) => {
            const { from, to } = parseLink(p.name);
            return from === n.id || to === n.id;
          });
          const isolated = targets.length > 0 && targets.every(isCut);
          return (
            <button
              key={n.id}
              onClick={() => toggle.mutate({ targets, isolated })}
              disabled={toggle.isPending || targets.length === 0}
              className={`rounded-md px-2 py-1 text-xs font-medium text-white transition-colors disabled:opacity-50 ${
                isolated ? "bg-green-600 hover:bg-green-700" : "bg-red-600 hover:bg-red-700"
              }`}
            >
              {isolated ? `Restore ${n.id}` : `Isolate ${n.id}`}
            </button>
          );
        })}
      </div>
    </div>
  );
}
