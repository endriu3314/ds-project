import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { applyDelay, isCut, parseLink, restoreLink, type Proxy } from "../../lib/toxiproxy";
import { CONNECTIONS, connectionKey } from "./connections";

type Direction = "fwd" | "rev" | "both";
type Channel = "peer" | "raft" | "both";

function Segmented<T extends string>({
  options,
  value,
  onChange,
  disabled,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex gap-1">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          disabled={disabled}
          className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-50 ${
            value === o.value
              ? "border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-400 dark:bg-blue-950/40 dark:text-blue-300"
              : "border-slate-200 text-gray-600 hover:border-slate-300 hover:text-gray-900 dark:border-stone-700 dark:text-gray-400 dark:hover:text-white"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

type Props = {
  links: Proxy[] | undefined;
  selected: string | null;
  onSelect: (key: string | null) => void;
};

export function ConnectionCard({ links, selected, onSelect }: Props) {
  const queryClient = useQueryClient();
  const [direction, setDirection] = useState<Direction>("both");
  const [channel, setChannel] = useState<Channel>("both");
  const [latency, setLatency] = useState(0);
  const [jitter, setJitter] = useState("");

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["proxies"] });

  const connLinks = (links ?? []).filter((p) => {
    const { from, to } = parseLink(p.name);
    return connectionKey(from, to) === selected;
  });

  const targets = connLinks.filter((p) => {
    const { from, to, channel: ch } = parseLink(p.name);
    if (channel !== "both" && ch !== channel) return false;
    const dir = `${from}-${to}`;
    if (direction === "rev") return dir !== selected;
    if (direction === "fwd") return dir === selected;
    return true;
  });

  const apply = useMutation({
    mutationFn: async () => {
      for (const p of targets) await applyDelay(p.name, latency, Number(jitter) || 0);
    },
    onSuccess: refresh,
  });

  const restore = useMutation({
    mutationFn: async () => {
      for (const p of connLinks) await restoreLink(p.name);
    },
    onSuccess: refresh,
  });

  const busy = apply.isPending || restore.isPending;
  const [a, b] = selected ? selected.split("-") : ["", ""];

  const isConnCut = (key: string) =>
    (links ?? []).some((p) => {
      const { from, to } = parseLink(p.name);
      return connectionKey(from, to) === key && isCut(p);
    });

  return (
    <div className="shrink-0 rounded-xl border border-slate-200 p-3 dark:border-stone-700">
      <div className="grid grid-cols-3 gap-2">
        {CONNECTIONS.map((key) => {
          const [x, y] = key.split("-");
          const cut = isConnCut(key);
          const isSel = selected === key;
          return (
            <button
              key={key}
              onClick={() => onSelect(isSel ? null : key)}
              className={`rounded-lg border px-2 py-1.5 transition-colors ${
                isSel
                  ? "border-blue-500 bg-blue-50 dark:border-blue-400 dark:bg-blue-950/40"
                  : "border-slate-200 hover:border-slate-300 dark:border-stone-700 dark:hover:border-stone-600"
              }`}
            >
              <div className="font-mono text-sm">
                {x} – {y}
              </div>
              <div className={`text-xs ${cut ? "text-red-500" : "text-blue-500"}`}>
                {cut ? "cut" : "open"}
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-xs text-gray-500 dark:text-gray-400">Direction</span>
        <Segmented
          disabled={!selected}
          value={direction}
          onChange={setDirection}
          options={[
            { value: "fwd", label: `${a} → ${b}` },
            { value: "rev", label: `${b} → ${a}` },
            { value: "both", label: "⇄ both" },
          ]}
        />
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-xs text-gray-500 dark:text-gray-400">Channel</span>
        <Segmented
          disabled={!selected}
          value={channel}
          onChange={setChannel}
          options={[
            { value: "peer", label: "peer" },
            { value: "raft", label: "raft" },
            { value: "both", label: "both" },
          ]}
        />
      </div>

      <div className="mt-3">
        <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400">
          <span>Latency</span>
          <span className="font-mono">{latency} ms</span>
        </div>
        <input
          type="range"
          min={0}
          max={15000}
          step={50}
          value={latency}
          disabled={!selected}
          onChange={(e) => setLatency(Number(e.target.value))}
          className="w-full accent-blue-600 disabled:opacity-50"
        />
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-xs text-gray-500 dark:text-gray-400">Jitter (ms)</span>
        <input
          type="text"
          value={jitter}
          disabled={!selected}
          onChange={(e) => setJitter(e.target.value.replace(/\D/g, ""))}
          className="w-20 rounded-md border border-slate-200 bg-white px-2 py-1 text-right text-sm disabled:opacity-50 dark:border-stone-700 dark:bg-stone-800"
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          onClick={() => apply.mutate()}
          disabled={!selected || busy || targets.length === 0}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium transition-colors hover:bg-gray-50 disabled:opacity-50 dark:border-stone-700 dark:hover:bg-stone-700"
        >
          Apply delay
        </button>
        <button
          onClick={() => restore.mutate()}
          disabled={!selected || busy}
          className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
        >
          Restore {a} ⇄ {b}
        </button>
      </div>
    </div>
  );
}
