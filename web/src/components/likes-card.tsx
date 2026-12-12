import { useMutation, useQueryClient } from "@tanstack/react-query";
import { postLike, type LikeStore } from "../lib/api";
import { useNodeState } from "../lib/use-node-state";
import type { Node } from "../lib/nodes";

export function LikesCard({ node, store }: { node: Node; store: LikeStore }) {
  const queryClient = useQueryClient();
  const { data, isError } = useNodeState(node);

  const like = useMutation({
    mutationFn: () => postLike(node.url, store),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["state", node.id] }),
  });

  return (
    <div
      className={`flex flex-col items-center gap-4 rounded-xl border p-6 shadow-sm ${
        isError
          ? "border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/40"
          : "border-slate-200 bg-white dark:border-stone-800 dark:bg-stone-900"
      }`}
    >
      <h2 className="text-lg font-semibold">Replica {node.id.toUpperCase()}</h2>
      {isError ? (
        <b className="text-red-600">node not reachable</b>
      ) : (
        <>
          <div className="text-6xl font-bold tabular-nums">{data?.likes[store] ?? "…"}</div>
          <button
            onClick={() => like.mutate()}
            disabled={like.isPending}
            className="rounded-lg bg-blue-600 px-5 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            Like
          </button>
        </>
      )}
    </div>
  );
}
