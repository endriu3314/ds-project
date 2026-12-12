import { useState } from "react";
import { useIsMutating, useMutation, useQueries, useQueryClient } from "@tanstack/react-query";
import { seatFetch, SEAT_IDS, type SeatResult, type SeatStore } from "../lib/api";
import { NODES, type Node } from "../lib/nodes";
import { SeatCard } from "./seat-card";
import { SeatsLog, type LogAction, type LogEntry } from "./seats-log";

type SeatCall = {
  node: Node;
  action: LogAction;
  user?: string;
  seat: string;
  requestId?: string;
  send: () => Promise<SeatResult>;
};

async function run(call: SeatCall): Promise<LogEntry> {
  const entry = {
    key: crypto.randomUUID(),
    at: new Date(),
    nodeId: call.node.id,
    action: call.action,
    user: call.user,
    seat: call.seat,
    requestId: call.requestId,
  };
  try {
    const result = await call.send();
    return { ...entry, result, raw: result };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return { ...entry, error: message, raw: { error: message } };
  }
}

const meta: Record<
  SeatStore,
  { title: string; note: string; endpoints: string[]; unsafe?: boolean }
> = {
  naive: {
    title: "Naive (deliberately UNSAFE)",
    note: 'reads are each node\'s local copy (can be stale); booking does read → wait gapMs → overwrite, so several users can all get "ok"',
    endpoints: ["GET /seats/naive", "POST /seats/naive/book"],
    unsafe: true,
  },
  raft: {
    title: "Raft (correct)",
    note: "every read and book goes through the Raft log; book is compare-and-set",
    endpoints: ["GET /seats/raft", "POST /seats/raft/book"],
  },
};

export function SeatsRow({ store }: { store: SeatStore }) {
  const queryClient = useQueryClient();
  const queries = useQueries({
    queries: NODES.map((node) => ({
      queryKey: ["seats", store, node.id],
      queryFn: () => seatFetch(node.url, `/seats/${store}`),
      refetchInterval: store === "naive" ? 1000 : 2000,
      retry: false,
    })),
  });

  const [seat, setSeat] = useState<string>(SEAT_IDS[0]);
  const [user, setUser] = useState("alice");
  const [gapMs, setGapMs] = useState(500);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [lastRaftBooking, setLastRaftBooking] = useState<{
    nodeId: string;
    seat: string;
    user: string;
    requestId: string;
  } | null>(null);

  const action = useMutation({
    mutationKey: ["seats-action", store],
    mutationFn: (calls: SeatCall[]) => Promise.all(calls.map(run)),
    onSuccess: (entries) => {
      setLog((prev) => [...entries, ...prev].slice(0, 20));
      queryClient.invalidateQueries({ queryKey: ["seats"] });
    },
  });

  const bookCall = (
    node: Node,
    u: string,
    s: string,
    act: LogAction,
    requestId?: string,
  ): SeatCall => ({
    node,
    action: act,
    user: u,
    seat: s,
    requestId,
    send: () =>
      store === "naive"
        ? seatFetch(node.url, "/seats/naive/book", { seat: s, user: u, gapMs })
        : seatFetch(node.url, "/seats/raft/book", { seat: s, user: u, requestId }),
  });

  const bookOn = (node: Node) => {
    const requestId = store === "raft" ? crypto.randomUUID() : undefined;
    if (requestId) setLastRaftBooking({ nodeId: node.id, seat, user, requestId });
    action.mutate([bookCall(node, user, seat, "book", requestId)]);
  };

  const race = () => {
    const users = ["alice", "bob", "carol"];
    action.mutate(
      NODES.map((node, i) =>
        bookCall(
          node,
          users[i] ?? `user${i}`,
          seat,
          "race",
          store === "raft" ? crypto.randomUUID() : undefined,
        ),
      ),
    );
  };

  const retryLast = () => {
    if (!lastRaftBooking) return;
    const node = NODES.find((n) => n.id === lastRaftBooking.nodeId) ?? NODES[0];
    action.mutate([
      bookCall(
        node,
        lastRaftBooking.user,
        lastRaftBooking.seat,
        "retry",
        lastRaftBooking.requestId,
      ),
    ]);
  };

  const release = () => {
    const node = NODES[0];
    action.mutate([
      {
        node,
        action: "release" as const,
        seat,
        send: () => seatFetch(node.url, "/seats/release", { seat }),
      },
    ]);
  };

  const inFlight = useIsMutating({ mutationKey: ["seats-action", store] });
  const m = meta[store];
  const maxIndex = store === "naive" ? Math.max(0, ...queries.map((q) => q.data?.index ?? 0)) : 0;

  const inputCls =
    "rounded border border-slate-300 px-2 py-1 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100";
  const btnCls =
    "rounded-lg bg-blue-600 px-3 py-1.5 font-medium text-white hover:bg-blue-700 disabled:opacity-50";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">
            {m.title}
            {m.unsafe && (
              <span className="ml-2 rounded border border-amber-400 bg-amber-100 px-2 py-0.5 align-middle text-xs font-bold text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300">
                UNSAFE
              </span>
            )}
          </h2>
          <p className="text-sm text-slate-500">{m.note}</p>
          <p className="font-mono text-xs text-slate-400 dark:text-stone-500">
            {m.endpoints.join(" · ")}
            {m.unsafe && <span className="text-amber-600 dark:text-amber-400"> (unsafe)</span>}
          </p>
        </div>
        {store === "raft" && (
          <button
            onClick={() => queryClient.refetchQueries({ queryKey: ["seats", "raft"] })}
            className={btnCls}
          >
            Read now
          </button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {NODES.map((node, i) => {
          const q = queries[i];
          const behind = store === "naive" && q?.data ? maxIndex - q.data.index : undefined;
          return <SeatCard key={node.id} node={node} query={q} behind={behind} />;
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 text-sm shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <label className="flex items-center gap-1">
          seat
          <select value={seat} onChange={(e) => setSeat(e.target.value)} className={inputCls}>
            {SEAT_IDS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-1">
          user
          <input
            value={user}
            onChange={(e) => setUser(e.target.value)}
            className={`${inputCls} w-24`}
          />
        </label>
        {store === "naive" && (
          <label className="flex items-center gap-1">
            gap ms
            <input
              type="number"
              value={gapMs}
              onChange={(e) => setGapMs(Number(e.target.value))}
              className={`${inputCls} w-20`}
            />
          </label>
        )}
        {NODES.map((n) => (
          <button key={n.id} onClick={() => bookOn(n)} className={btnCls}>
            Book on {n.id.toUpperCase()}
          </button>
        ))}
        <button onClick={race} className={btnCls}>
          Race
        </button>
        {store === "raft" && (
          <button onClick={retryLast} disabled={!lastRaftBooking} className={btnCls}>
            Retry last (same requestId)
          </button>
        )}
        <button onClick={release} className={btnCls}>
          Release
        </button>
        {inFlight > 0 && (
          <span className="text-xs text-slate-500 dark:text-stone-400">{inFlight} in flight</span>
        )}
      </div>

      <SeatsLog entries={log} />
    </div>
  );
}
