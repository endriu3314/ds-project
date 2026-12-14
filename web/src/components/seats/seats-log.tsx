import type { SeatResult } from "../../lib/api";

export type LogAction = "book" | "race" | "release";

export type LogEntry = {
  key: string;
  at: Date;
  nodeId: string;
  action: LogAction;
  user?: string;
  seat: string;
  requestId?: string;
  result?: SeatResult;
  error?: string;
  raw: unknown;
};

function summary(e: LogEntry) {
  if (e.result) {
    return (
      <>
        {e.result.status} owner={e.result.owner || "—"} v{e.result.version}
        {e.result.index > 0 && <> idx={e.result.index}</>}
        {e.result.duplicate && (
          <span className="ml-1 rounded bg-amber-100 px-1 font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            duplicate
          </span>
        )}
      </>
    );
  }
  return <span className="text-red-600 dark:text-red-400">{e.error}</span>;
}

export function SeatsLog({
  entries,
  activeKey,
  onPick,
  onClear,
}: {
  entries: LogEntry[];
  activeKey: string | null;
  onPick: (key: string) => void;
  onClear: () => void;
}) {
  const active = entries.find((e) => e.key === activeKey);

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm dark:border-stone-800 dark:bg-stone-900">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <div className="text-xs font-semibold text-slate-500 dark:text-stone-400">
            Request log{" "}
            <span className="font-normal">— newest first, click a line for the raw response</span>
          </div>
          <button
            onClick={onClear}
            className="rounded border border-slate-300 px-2 py-0.5 text-xs hover:bg-slate-50 dark:border-stone-600 dark:hover:bg-stone-800"
          >
            Clear
          </button>
        </div>
        <ul className="max-h-64 space-y-0.5 overflow-y-auto font-mono text-xs">
          {entries.length === 0 && (
            <li className="px-1.5 py-1 text-slate-400 dark:text-stone-500">no requests yet</li>
          )}
          {entries.map((e) => (
            <li key={e.key}>
              <button
                onClick={() => onPick(e.key)}
                className={`w-full rounded px-1.5 py-1 text-left ${
                  e.key === activeKey
                    ? "bg-blue-100 dark:bg-blue-950/60"
                    : "hover:bg-slate-50 dark:hover:bg-stone-800"
                }`}
              >
                <span className={e.error ? "text-red-600 dark:text-red-400" : ""}>
                  {e.at.toTimeString().slice(0, 8)} {e.nodeId.toUpperCase()} {e.action}
                  {e.user ? ` ${e.user}` : ""} {e.seat}
                </span>
                {" → "}
                {summary(e)}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <pre className="max-h-80 overflow-auto rounded-xl bg-stone-950 p-3 font-mono text-xs text-stone-100">
        {active
          ? JSON.stringify(active.raw, null, 2)
          : "// click a request to see its raw response"}
      </pre>
    </div>
  );
}
