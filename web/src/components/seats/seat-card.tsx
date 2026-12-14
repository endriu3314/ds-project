import type { UseQueryResult } from "@tanstack/react-query";
import { SEAT_IDS, type SeatResult, type SeatStore } from "../../lib/api";
import { SeatError } from "./seat-error";
import { useNodeState } from "../../lib/use-node-state";
import { authorName, type Node } from "../../lib/nodes";
import type { LogEntry } from "./seats-log";

const pill = "rounded-full px-2 py-0.5 text-xs font-semibold";

const noteCls = {
  ok: "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300",
  warn: "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
  neutral:
    "border-slate-200 bg-slate-50 text-slate-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300",
  bad: "border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300",
};

type Note = { text: string; cls: string };

function abbrev(owner: string): string {
  return owner.slice(0, 1).toUpperCase() + owner.slice(1, 2);
}

function cap(name: string): string {
  return name.slice(0, 1).toUpperCase() + name.slice(1);
}

export function SeatCard({
  node,
  store,
  query,
  entry,
  mates,
  selected,
  focusSeat,
  onPick,
  onRelease,
}: {
  node: Node;
  store: SeatStore;
  query: UseQueryResult<SeatResult>;
  entry?: LogEntry;
  mates: string[];
  selected?: string;
  focusSeat: string;
  onPick: (seat: string) => void;
  onRelease: () => void;
}) {
  const raft = useNodeState(node).data?.raft;
  const { data, error, isError, dataUpdatedAt } = query;
  const persona = authorName(node.id);
  const user = persona.toLowerCase();
  const leaderId = raft?.leaderId ?? "";
  const forwarded = leaderId !== "" && leaderId !== node.id;

  const badge =
    store === "naive" ? (
      <span className={`${pill} bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300`}>
        accepted locally
      </span>
    ) : !raft ? (
      <span className={`${pill} bg-slate-100 text-slate-500 dark:bg-stone-800 dark:text-stone-400`}>
        …
      </span>
    ) : leaderId === "" ? (
      <span className={`${pill} bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300`}>
        no leader
      </span>
    ) : raft.state === "Leader" ? (
      <span className={`${pill} bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300`}>
        leader
      </span>
    ) : (
      <span className={`${pill} bg-slate-100 text-slate-500 dark:bg-stone-800 dark:text-stone-400`}>
        {raft.state.toLowerCase()}
      </span>
    );

  const stale = isError || (!!raft && (leaderId === "" || raft.appliedIndex < raft.commitIndex));

  let note: Note | null = null;
  if (entry) {
    if (entry.error) {
      const text =
        entry.error === "no-leader"
          ? `no-leader — booking refused; the grid shows ${node.id}'s last applied copy.`
          : entry.error === "timeout"
            ? `timeout — outcome unknown; the request may or may not have been applied.`
            : entry.error === "unreachable"
              ? `${node.id} unreachable — showing the last known copy.`
              : entry.error;
      note = { text, cls: noteCls.bad };
    } else if (entry.result?.status === "taken") {
      note = {
        text:
          `${entry.seat}: taken by ${cap(entry.result.owner)}` +
          (forwarded ? ` (forwarded to ${leaderId})` : ""),
        cls: noteCls.neutral,
      };
    } else if (entry.result?.status === "ok") {
      if (entry.action === "release") {
        note = {
          text: `Released ${entry.seat} — committed at index ${entry.result.index}`,
          cls: noteCls.ok,
        };
      } else if (store === "raft") {
        note = {
          text:
            `Booked ${entry.seat} — committed at index ${entry.result.index}` +
            (forwarded ? ` (forwarded to ${leaderId})` : "") +
            (entry.result.duplicate ? " (duplicate request — already applied)" : ""),
          cls: noteCls.ok,
        };
      } else {
        note = {
          text:
            `Booked ${entry.seat} on ${node.id}` +
            (forwarded ? ` (forwarded to ${leaderId})` : "") +
            "." +
            (mates.length ? ` ${mates.join(" and ")} booked it too.` : ""),
          cls: mates.length ? noteCls.warn : noteCls.ok,
        };
      }
    }
  }

  const selInfo = selected ? data?.seats?.[selected] : undefined;
  const selectionText = !selected
    ? "No seat selected"
    : selInfo?.owner === user
      ? `Selected ${selected} · yours · v${selInfo?.version}`
      : selInfo?.owner
        ? `${selected} · ${cap(selInfo.owner)}'s · v${selInfo.version}`
        : `${selected} · free`;

  const focus = data?.seats?.[focusSeat];
  const stats: { label: string; value: string; bad?: boolean }[] =
    store === "raft"
      ? [
          { label: "term", value: raft ? String(raft.term) : "—" },
          { label: "leader", value: leaderId || "unknown", bad: leaderId === "" },
          { label: "read idx", value: data ? String(data.index) : "—" },
          { label: "commit", value: raft ? String(raft.commitIndex) : "—" },
          {
            label: "applied",
            value: raft ? String(raft.appliedIndex) : "—",
            bad: !!raft && raft.appliedIndex < raft.commitIndex,
          },
        ]
      : [
          { label: `${focusSeat} owner`, value: focus?.owner ? cap(focus.owner) : "—" },
          { label: `${focusSeat} version`, value: focus ? String(focus.version) : "—" },
          { label: "applied idx", value: data ? String(data.index) : "—" },
        ];

  return (
    <div
      className={`space-y-3 rounded-xl border p-4 shadow-sm ${
        isError
          ? "border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/40"
          : "border-slate-200 bg-white dark:border-stone-800 dark:bg-stone-900"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Replica {node.id}</h2>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 dark:text-stone-400">you: {persona}</span>
          {badge}
        </div>
      </div>

      {isError && (
        <div className="text-xs">
          <SeatError message={error?.message ?? ""} />
        </div>
      )}

      {data ? (
        <>
          {isError && (
            <div className="text-xs text-slate-500 dark:text-stone-400">
              stale: last good read at {new Date(dataUpdatedAt).toTimeString().slice(0, 8)}
            </div>
          )}
          <div className={`grid grid-cols-6 gap-1 ${stale ? "opacity-50" : ""}`}>
            {SEAT_IDS.map((s) => {
              const info = data.seats?.[s];
              const owner = info?.owner ?? "";
              const mine = owner === user;
              const isSel = selected === s;
              return (
                <button
                  key={s}
                  onClick={() => onPick(s)}
                  title={owner ? `${s} — ${owner}` : `${s} — free`}
                  className={`rounded border p-1.5 text-center text-xs font-medium transition-colors ${
                    isSel ? "ring-2 ring-blue-500 ring-offset-1 dark:ring-offset-stone-900" : ""
                  } ${
                    owner === ""
                      ? "border-slate-200 hover:border-blue-400 hover:bg-blue-50 dark:border-stone-700 dark:hover:border-blue-700 dark:hover:bg-blue-950/40"
                      : mine
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-slate-300 bg-slate-100 text-slate-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300"
                  }`}
                >
                  {isSel ? s : owner ? abbrev(owner) : s.slice(1)}
                </button>
              );
            })}
          </div>
        </>
      ) : (
        !isError && <div className="text-sm text-slate-400 dark:text-stone-400">loading…</div>
      )}

      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-slate-600 dark:text-stone-300">{selectionText}</span>
        <button
          onClick={onRelease}
          disabled={!selected || !selInfo?.owner}
          className="rounded border border-slate-300 px-2 py-1 hover:bg-slate-50 disabled:opacity-40 dark:border-stone-600 dark:hover:bg-stone-800"
        >
          Release
        </button>
      </div>

      {note && (
        <div className={`rounded-lg border px-2.5 py-2 text-xs ${note.cls}`}>{note.text}</div>
      )}

      <div className="grid grid-cols-3 gap-1.5">
        {stats.map((s) => (
          <div key={s.label} className="rounded-md bg-slate-50 px-2 py-1.5 dark:bg-stone-800/60">
            <div className="text-[10px] text-slate-400 dark:text-stone-500">{s.label}</div>
            <div
              className={`text-xs font-semibold ${s.bad ? "text-red-600 dark:text-red-400" : ""}`}
            >
              {s.value}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
