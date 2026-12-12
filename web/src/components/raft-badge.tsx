import type { RaftStatus } from "../lib/api";

const roleStyle: Record<string, string> = {
  Leader:
    "bg-amber-100 text-amber-900 border-amber-400 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-900",
  Follower:
    "bg-slate-100 text-slate-700 border-slate-300 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700",
  Candidate:
    "bg-red-100 text-red-800 border-red-400 dark:bg-red-950 dark:text-red-300 dark:border-red-900",
};
const unknownStyle =
  "bg-slate-200 text-slate-500 border-slate-300 dark:bg-stone-800 dark:text-stone-400 dark:border-stone-700";

export function RaftBadge({ raft }: { raft?: RaftStatus }) {
  if (!raft) {
    return <span className="text-xs text-slate-400 dark:text-stone-400">raft: no data</span>;
  }
  return (
    <div
      className={`inline-flex items-center gap-2 rounded border px-2 py-0.5 text-xs ${
        roleStyle[raft.state] ?? unknownStyle
      }`}
    >
      <span className="font-semibold">{raft.state}</span>
      <span>term {raft.term}</span>
      <span>leader {raft.leaderId ? raft.leaderId.toUpperCase() : "none"}</span>
      <span className="opacity-60">commit {raft.commitIndex}</span>
    </div>
  );
}
