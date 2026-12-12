import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { NODES, type Node } from "../lib/nodes";
import { lastPeerOkAt, useNodeState } from "../lib/use-node-state";
import { fetchProxies, isCut, parseLink, type Proxy } from "../lib/toxiproxy";

const pill = "rounded-full px-2 py-0.5 text-xs font-semibold";
const tones = {
  up: `${pill} bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300`,
  bad: `${pill} bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300`,
  open: `${pill} bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300`,
  warn: `${pill} bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300`,
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <span className="text-slate-500 dark:text-stone-400">{label}</span>
      <span className="font-mono text-slate-800 dark:text-stone-200">{children}</span>
    </div>
  );
}

function Section({
  title,
  badge,
  children,
}: {
  title: string;
  badge: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg bg-slate-100 p-2.5 dark:bg-stone-800/60">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-sm font-semibold text-slate-700 dark:text-stone-200">{title}</span>
        {badge}
      </div>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function LinkPill({ link, rttMs }: { link?: Proxy; rttMs?: number }) {
  if (!link) return <span className="font-mono text-xs text-slate-400">–</span>;
  if (isCut(link)) return <span className={tones.bad}>cut</span>;
  const slow = link.toxics.find((t) => t.name === "slow_up")?.attributes;
  const label =
    rttMs != null
      ? `open · ${rttMs} ms`
      : slow?.latency != null
        ? `open · ${slow.latency}${slow.jitter ? `±${slow.jitter}` : ""} ms`
        : "open";
  return <span className={tones.open}>{label}</span>;
}

function ago(ms: number) {
  return `${Math.max(1, Math.round(ms / 1000))} s ago`;
}

export function ReplicaCard({ node }: { node: Node }) {
  const { data, isError } = useNodeState(node);
  const { data: links } = useQuery({
    queryKey: ["proxies"],
    queryFn: fetchProxies,
    refetchInterval: 1000,
    retry: false,
  });
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const peers = data?.peers ?? {};
  const okPeers = Object.entries(peers).filter(([, p]) => p.ok);

  const port = new URL(node.url).port;
  const others = NODES.filter((n) => n.id !== node.id).map((n) => n.id);
  const linkTo = (to: string, channel: string) =>
    (links ?? []).find((p) => {
      const l = parseLink(p.name);
      return l.from === node.id && l.to === to && l.channel === channel;
    });

  const outLinks = (links ?? []).filter((p) => parseLink(p.name).from === node.id);
  const cutOff = outLinks.length > 0 && outLinks.every(isCut);

  const raft = data?.raft;
  const raftBadge = !raft ? (
    <span className="text-xs text-slate-400">no data</span>
  ) : !raft.leaderId ? (
    <span className={tones.bad}>no leader</span>
  ) : (
    <span className={tones.open}>{raft.state.toLowerCase()}</span>
  );

  const peerBadge =
    okPeers.length === others.length ? (
      <span className={tones.up}>{`${okPeers.length} of ${others.length} reachable`}</span>
    ) : okPeers.length === 0 ? (
      <span className={tones.bad}>{`0 of ${others.length} reachable`}</span>
    ) : (
      <span className={tones.warn}>{`${okPeers.length} of ${others.length} reachable`}</span>
    );

  return (
    <section
      className={`flex flex-col gap-3 rounded-xl border p-4 shadow-sm ${
        isError
          ? "border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/40"
          : "border-slate-200 bg-white dark:border-stone-800 dark:bg-stone-900"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Replica {node.id.toUpperCase()}</h2>
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-slate-400">:{port}</span>
          <span className={isError ? tones.bad : cutOff ? tones.bad : tones.up}>
            {isError ? "down" : cutOff ? "up · cut off" : "up"}
          </span>
        </div>
      </div>

      <div className="text-xs text-slate-500 dark:text-stone-400">
        {data ? `browser → node: ${data.httpStatus} · ${data.latencyMs} ms` : "browser → node: –"}
      </div>

      {isError ? (
        <p className="text-sm font-medium text-red-700 dark:text-red-300">node not reachable</p>
      ) : !data ? (
        <p className="text-sm text-slate-400">loading…</p>
      ) : (
        <>
          <Section title="Raft" badge={raftBadge}>
            <Row label="term">{raft?.term ?? "–"}</Row>
            <Row label="leader">
              {raft?.leaderId ? (
                raft.leaderId
              ) : (
                <span className="text-red-600 dark:text-red-400">unknown</span>
              )}
            </Row>
            <Row label="commit / applied">
              {raft ? `${raft.commitIndex} / ${raft.appliedIndex}` : "–"}
            </Row>
            {others.map((o) => (
              <Row key={o} label={`raft → ${o}`}>
                <LinkPill link={linkTo(o, "raft")} />
              </Row>
            ))}
          </Section>

          <Section title="Peer" badge={peerBadge}>
            {others.map((o) => (
              <Row key={o} label={`peer → ${o}`}>
                <span className="flex items-center gap-2">
                  <LinkPill
                    link={linkTo(o, "peer")}
                    rttMs={peers[o]?.ok ? peers[o].latency : undefined}
                  />
                  <span className="text-xs font-normal text-slate-400 dark:text-stone-400">
                    {lastPeerOkAt(node.id, o) ? ago(now - lastPeerOkAt(node.id, o)) : "never"}
                  </span>
                </span>
              </Row>
            ))}
          </Section>
        </>
      )}
    </section>
  );
}
