const ERRORS: Record<string, { text: string; cls: string }> = {
  timeout: {
    text: "outcome UNKNOWN: the operation may or may not have been applied; read again to find out.",
    cls: "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300",
  },
  "no-leader": {
    text: "definitely NOT applied: there was no leader. Safe to retry.",
    cls: "border-red-400 bg-red-100 text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-200",
  },
  unreachable: {
    text: "node not reachable (network error).",
    cls: "border-slate-300 bg-slate-50 text-slate-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300",
  },
};
const DEFAULT_CLS =
  "border-red-300 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300";

export function SeatError({ message }: { message: string }) {
  const known = ERRORS[message];
  return (
    <span className={`rounded border px-1 ${known?.cls ?? DEFAULT_CLS}`}>
      <b>{message}</b>
      {known && `: ${known.text}`}
    </span>
  );
}
