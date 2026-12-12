import { useQuery } from "@tanstack/react-query";
import { fetchState } from "./api";
import type { Node } from "./nodes";

export function useNodeState(node: Node) {
  return useQuery({
    queryKey: ["state", node.id],
    queryFn: () => fetchState(node.url),
    refetchInterval: 1000,
    retry: false,
  });
}
