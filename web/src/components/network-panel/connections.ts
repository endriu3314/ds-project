export type Node = { id: string; x: number; y: number };

export const NODES: Node[] = [
  { id: "a", x: 100, y: 32 },
  { id: "b", x: 36, y: 122 },
  { id: "c", x: 164, y: 122 },
];

export const NODE_POS = new Map(NODES.map((n) => [n.id, n]));

export function connectionKey(a: string, b: string) {
  return [a, b].sort().join("-");
}

export const CONNECTIONS = NODES.flatMap((a, i) =>
  NODES.slice(i + 1).map((b) => connectionKey(a.id, b.id)),
);
