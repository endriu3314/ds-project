import { useState } from "react";
import { useIsMutating, useMutation, useQueries, useQueryClient } from "@tanstack/react-query";
import { seatFetch, SEAT_IDS, type SeatResult, type SeatStore } from "../../lib/api";
import { authorName, NODES, type Node } from "../../lib/nodes";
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

// Delay between the local read and the local write in the naive path, so a
// race reliably double-books.
const GAP_MS = 500;

type Chip = { key: string; text: string; cls: string };

const chipCls = {
  ok: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300",
  neutral:
    "border-slate-300 bg-slate-100 text-slate-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300",
  bad: "border-red-300 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300",
};

function outcomeChip(e: LogEntry): Chip {
  if (e.error || !e.result) {
    return { key: e.nodeId, text: `${e.nodeId}: ${e.error ?? "error"}`, cls: chipCls.bad };
  }
  if (e.result.status === "taken") {
    return { key: e.nodeId, text: `${e.nodeId}: taken`, cls: chipCls.neutral };
  }
  if (e.action === "release") {
    return { key: e.nodeId, text: `${e.nodeId}: released`, cls: chipCls.neutral };
  }
  return { key: e.nodeId, text: `${e.nodeId}: booked`, cls: chipCls.ok };
}

export function SeatsPanel({ store }: { store: SeatStore }) {
  const queryClient = useQueryClient();
  const queries = useQueries({
    queries: NODES.map((node) => ({
      queryKey: ["seats", store, node.id],
      queryFn: () => seatFetch(node.url, `/seats/${store}`),
      refetchInterval: store === "naive" ? 1000 : 2000,
      retry: false,
    })),
  });

  const [raceSeat, setRaceSeat] = useState<string>(SEAT_IDS[0]);
  const [selected, setSelected] = useState<Record<string, string | undefined>>({});
  const [log, setLog] = useState<LogEntry[]>([]);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [lastByNode, setLastByNode] = useState<Record<string, LogEntry>>({});
  const [lastBatch, setLastBatch] = useState<LogEntry[]>([]);

  const action = useMutation({
    mutationKey: ["seats-action", store],
    mutationFn: (calls: SeatCall[]) => Promise.all(calls.map(run)),
    onSuccess: (entries) => {
      setLog((prev) => [...entries, ...prev].slice(0, 30));
      setLastByNode((prev) => {
        const next = { ...prev };
        for (const e of entries) next[e.nodeId] = e;
        return next;
      });
      setLastBatch(entries);
      setSelected((prev) => {
        const next = { ...prev };
        for (const e of entries) {
          if (e.result?.status !== "ok") continue;
          if (e.action === "release") {
            if (next[e.nodeId] === e.seat) delete next[e.nodeId];
          } else {
            next[e.nodeId] = e.seat;
          }
        }
        return next;
      });
      queryClient.invalidateQueries({ queryKey: ["seats"] });
    },
  });

  const bookCall = (node: Node, seat: string, act: LogAction): SeatCall => {
    const user = authorName(node.id).toLowerCase();
    const requestId = store === "raft" ? crypto.randomUUID() : undefined;
    return {
      node,
      action: act,
      user,
      seat,
      requestId,
      send: () =>
        store === "naive"
          ? seatFetch(node.url, "/seats/naive/book", { seat, user, gapMs: GAP_MS })
          : seatFetch(node.url, "/seats/raft/book", { seat, user, requestId }),
    };
  };

  const pick = (node: Node, seat: string) => {
    const owner = queries[NODES.indexOf(node)]?.data?.seats?.[seat]?.owner;
    if (owner) {
      setSelected((prev) => ({ ...prev, [node.id]: seat }));
    } else {
      action.mutate([bookCall(node, seat, "book")]);
    }
  };

  const race = () => action.mutate(NODES.map((node) => bookCall(node, raceSeat, "race")));

  const releaseOn = (node: Node) => {
    const seat = selected[node.id];
    if (!seat) return;
    action.mutate([
      {
        node,
        action: "release" as const,
        seat,
        send: () => seatFetch(node.url, `/seats/${store}/release`, { seat }),
      },
    ]);
  };

  const inFlight = useIsMutating({ mutationKey: ["seats-action", store] });

  const chips: Chip[] = [];
  for (const node of NODES) {
    const e = lastByNode[node.id];
    if (e) chips.push(outcomeChip(e));
  }
  const sold = new Map<string, number>();
  for (const e of lastBatch) {
    if (e.result?.status === "ok" && e.action !== "release") {
      sold.set(e.seat, (sold.get(e.seat) ?? 0) + 1);
    }
  }
  for (const [seat, n] of sold) {
    if (n > 1) {
      chips.push({ key: `sold-${seat}`, text: `${seat} sold ${n} times`, cls: chipCls.bad });
    }
  }

  const inputCls =
    "rounded border border-slate-300 px-2 py-1 text-sm dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm">
          Seat
          <select
            value={raceSeat}
            onChange={(e) => setRaceSeat(e.target.value)}
            className={inputCls}
          >
            {SEAT_IDS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <button
          onClick={race}
          disabled={inFlight > 0}
          className="rounded-lg bg-stone-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-stone-700 disabled:opacity-50 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-300"
        >
          Race: a, b and c book at once
        </button>
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          {chips.map((c) => (
            <span
              key={c.key}
              className={`rounded-full border px-2 py-0.5 text-xs font-medium ${c.cls}`}
            >
              {c.text}
            </span>
          ))}
          {inFlight > 0 && (
            <span className="text-xs text-slate-500 dark:text-stone-400">{inFlight} in flight</span>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {NODES.map((node, i) => {
          const entry = lastByNode[node.id];
          const mates = entry
            ? lastBatch
                .filter(
                  (e) =>
                    e.nodeId !== node.id &&
                    e.result?.status === "ok" &&
                    e.action !== "release" &&
                    e.seat === entry.seat,
                )
                .map((e) => e.nodeId)
            : [];
          return (
            <SeatCard
              key={node.id}
              node={node}
              store={store}
              query={queries[i]}
              entry={entry}
              mates={mates}
              selected={selected[node.id]}
              focusSeat={selected[node.id] ?? entry?.seat ?? raceSeat}
              onPick={(seat) => pick(node, seat)}
              onRelease={() => releaseOn(node)}
            />
          );
        })}
      </div>

      <SeatsLog
        entries={log}
        activeKey={activeKey}
        onPick={setActiveKey}
        onClear={() => {
          setLog([]);
          setActiveKey(null);
        }}
      />
    </div>
  );
}
