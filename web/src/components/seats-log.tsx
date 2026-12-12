import type { SeatResult } from "../lib/api";
import { SeatError } from "./seat-error";

export type LogAction = "book" | "race" | "retry" | "release";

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

export function SeatsLog({ entries }: { entries: LogEntry[] }) {
  if (entries.length === 0) return null;
  return (
    <div className="space-y-1">
      <div className="text-xs font-semibold text-slate-500 dark:text-stone-400">log</div>
      {entries.map((e) => (
        <div
          key={e.key}
          className="rounded border border-slate-200 bg-white p-1.5 font-mono text-xs dark:border-stone-800 dark:bg-stone-900"
        >
          <div>
            {e.at.toTimeString().slice(0, 8)} {e.nodeId.toUpperCase()} {e.action}
            {e.user ? ` ${e.user}` : ""} {e.seat}
            {" → "}
            {e.result ? (
              <>
                {e.result.status} owner={e.result.owner || "—"} v{e.result.version} idx=
                {e.result.index}
                {e.result.duplicate && (
                  <span className="ml-1 rounded bg-amber-100 px-1 font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                    duplicate
                  </span>
                )}
                {e.requestId && (
                  <span className="ml-1 text-slate-400 dark:text-stone-500">
                    req={e.requestId.slice(0, 8)}
                  </span>
                )}
              </>
            ) : (
              <SeatError message={e.error ?? ""} />
            )}
          </div>
          <details>
            <summary className="cursor-pointer text-slate-400 dark:text-stone-500">raw</summary>
            <pre className="overflow-auto text-slate-500 dark:text-stone-400">
              {JSON.stringify(e.raw, null, 2)}
            </pre>
          </details>
        </div>
      ))}
    </div>
  );
}
