import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { postLike } from "../lib/api";
import { useNodeState } from "../lib/use-node-state";
import type { Node } from "../lib/nodes";
import { fetchProxies, isCut, parseLink } from "../lib/toxiproxy";

const pill = "rounded-full px-2 py-0.5 text-xs font-semibold";
const tones = {
  ok: `${pill} bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300`,
  bad: `${pill} bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300`,
};

export function LikesCard({ node }: { node: Node }) {
  const queryClient = useQueryClient();
  const { data, isError } = useNodeState(node);
  const { data: links } = useQuery({
    queryKey: ["proxies"],
    queryFn: fetchProxies,
    refetchInterval: 1000,
    retry: false,
  });

  const like = useMutation({
    mutationFn: () => Promise.all([postLike(node.url, "naive"), postLike(node.url, "pn")]),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["state", node.id] }),
  });

  const port = new URL(node.url).port;
  const peerOut = (links ?? []).filter((p) => {
    const l = parseLink(p.name);
    return l.from === node.id && l.channel === "peer";
  });
  const cutOff = peerOut.length > 0 && peerOut.every(isCut);

  return (
    <div
      className={`flex flex-col gap-4 rounded-xl border p-4 shadow-sm ${
        isError
          ? "border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/40"
          : "border-slate-200 bg-white dark:border-stone-800 dark:bg-stone-900"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">Replica {node.id}</h2>
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-slate-400">:{port}</span>
          <span className={isError || cutOff ? tones.bad : tones.ok}>
            {isError ? "down" : cutOff ? "cut off" : "synced"}
          </span>
        </div>
      </div>

      {isError ? (
        <b className="text-red-600">node not reachable</b>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-slate-100 py-3 text-center dark:bg-stone-800/60">
              <div className="text-xs font-medium text-slate-500 dark:text-stone-400">Naive</div>
              <div className="text-4xl font-bold tabular-nums">{data?.likes.naive ?? "…"}</div>
            </div>
            <div className="rounded-lg bg-blue-50 py-3 text-center dark:bg-blue-950/40">
              <div className="text-xs font-medium text-blue-600 dark:text-blue-300">PN-counter</div>
              <div className="text-4xl font-bold tabular-nums">{data?.likes.pn ?? "…"}</div>
            </div>
          </div>
          <button
            onClick={() => like.mutate()}
            disabled={like.isPending}
            className="rounded-lg bg-blue-600 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            Like
          </button>
        </>
      )}
    </div>
  );
}
