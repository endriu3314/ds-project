export const NODES = [
  { id: "a", url: "http://localhost:8081" },
  { id: "b", url: "http://localhost:8082" },
  { id: "c", url: "http://localhost:8083" },
] as const;

export type Node = (typeof NODES)[number];

const AUTHORS: Record<string, string> = { a: "Alice", b: "Bob", c: "Carol" };

export function authorName(nodeId: string): string {
  return AUTHORS[nodeId] ?? nodeId;
}
