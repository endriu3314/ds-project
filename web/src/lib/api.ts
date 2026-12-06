export type PeerStatus = { ok: boolean; latency: number; error: string; checkedAt: string }
export type ReplicaState = { nodeID: string; peers: Record<string, PeerStatus>; likes: number }

export async function fetchState(baseUrl: string): Promise<ReplicaState> {
  const res = await fetch(`${baseUrl}/state`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

export async function postLike(baseUrl: string): Promise<{ likes: number }> {
  const res = await fetch(`${baseUrl}/like`, { method: 'POST' })
  if (!res.ok) throw new Error(`like failed: ${res.status}`)
  return res.json()
}