import { useQuery } from "@tanstack/react-query";
import { fetchState } from "./api";
import type { Node } from "./nodes";

const lastPeerOk: Record<string, number> = {};

export function lastPeerOkAt(nodeId: string, peerId: string) {
  return lastPeerOk[`${nodeId}-${peerId}`];
}

export function useNodeState(node: Node) {
  return useQuery({
    queryKey: ["state", node.id],
    queryFn: async () => {
      const state = await fetchState(node.url);
      for (const [id, p] of Object.entries(state.peers)) {
        const finishedAt = Date.parse(p.checkedAt) + p.latency;
        if (p.ok && !Number.isNaN(finishedAt)) lastPeerOk[`${node.id}-${id}`] = finishedAt;
      }
      return state;
    },
    refetchInterval: 1000,
    retry: false,
  });
}
