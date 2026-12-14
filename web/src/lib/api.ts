export type PeerStatus = { ok: boolean; latency: number; error: string; checkedAt: string };
export type ReplicaState = {
  nodeID: string;
  peers: Record<string, PeerStatus>;
  likes: Record<LikeStore, number>;
  feed: Record<FeedStore, FeedMessage[]>;
  feedPending: FeedMessage[];
  raft: RaftStatus;
  seats: { naive: Record<string, { owner: string; version: number }> };
};
export type LikeStore = "naive" | "pn";
export type FeedMessage = {
  id: string;
  created_by: string;
  text: string;
  replyTo: string;
  clock?: Record<string, number>;
};
export type FeedStore = "naive" | "causal";
export type RaftStatus = {
  state: "Leader" | "Follower" | "Cadidate" | "Shutdown" | string;
  term: number;
  leaderId: string;
  commitIndex: number;
  appliedIndex: number;
};

export type NodeState = ReplicaState & { httpStatus: number; latencyMs: number };

export async function fetchState(baseUrl: string): Promise<NodeState> {
  const start = performance.now();
  const res = await fetch(`${baseUrl}/state`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const state: ReplicaState = await res.json();
  return { ...state, httpStatus: res.status, latencyMs: Math.round(performance.now() - start) };
}

export async function postLike(baseUrl: string, store: LikeStore): Promise<{ likes: number }> {
  const res = await fetch(`${baseUrl}/likes/${store}`, { method: "POST" });
  if (!res.ok) throw new Error(`like failed: ${res.status}`);
  return res.json();
}

export async function postFeed(
  baseUrl: string,
  store: FeedStore,
  text: string,
  replyTo: string,
): Promise<FeedMessage> {
  const res = await fetch(`${baseUrl}/feed/${store}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, replyTo }),
  });
  if (!res.ok) throw new Error(`post failed: ${res.status}`);
  return res.json();
}

export type SeatStore = "naive" | "raft";
export type SeatResult = {
  status: string;
  seat: string;
  owner: string;
  version: number;
  seats: Record<string, { owner: string; version: number }> | null;
  error: string;
  term: number;
  index: number;
  duplicate: boolean;
  replica: string;
};
export const SEAT_IDS = ["A1", "A2", "A3", "A4", "A5", "A6"];

// GET when body is undefined, POST otherwise.
// Throws Error("timeout" | "no-leader" | "unreachable" | <server message>).
export async function seatFetch(baseUrl: string, path: string, body?: object): Promise<SeatResult> {
  const res = await fetch(
    baseUrl + path,
    body && {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  ).catch(() => {
    throw new Error("unreachable");
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
  return json;
}
