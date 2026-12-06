export type PeerStatus = { ok: boolean; latency: number; error: string; checkedAt: string }
export type ReplicaState = { nodeID: string; peers: Record<string, PeerStatus> }

export async function fetchState(baseUrl: string): Promise<ReplicaState> {
  const res = await fetch(`${baseUrl}/state`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}