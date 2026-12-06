export type PeerStatus = { ok: boolean; latency: number; error: string; checkedAt: string }
export type ReplicaState = { nodeID: string; peers: Record<string, PeerStatus>; likes: Record<LikeStore, number>; feed: Record<FeedStore, FeedMessage[]>; feedPending: FeedMessage[]; raft: RaftStatus }
export type LikeStore = 'naive' | 'pn'
export type FeedMessage = {
  id: string
  created_by: string
  text: string
  replyTo: string
  clock?: Record<string, number>
}
export type FeedStore = 'naive' | 'causal'
export type RaftStatus = {
  state: "Leader" | "Follower" | "Cadidate" | "Shutdown" | string
  term: number
  leaderId: string
  commitIndex: number
  appliedIndex: number
}

export async function fetchState(baseUrl: string): Promise<ReplicaState> {
  const res = await fetch(`${baseUrl}/state`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

export async function postLike(baseUrl: string, store: LikeStore): Promise<{ likes: number }> {
  const res = await fetch(`${baseUrl}/likes/${store}`, { method: 'POST' })
  if (!res.ok) throw new Error(`like failed: ${res.status}`)
  return res.json()
}

export async function postFeed(
  baseUrl: string,
  store: FeedStore,
  text: string,
  replyTo: string,
): Promise<FeedMessage> {
  const res = await fetch(`${baseUrl}/feed/${store}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, replyTo }),
  })
  if (!res.ok) throw new Error(`post failed: ${res.status}`)
  return res.json()
}