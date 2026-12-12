import { isCut, isSlow, parseLink, type Proxy } from "../../lib/toxiproxy";
import { CONNECTIONS, connectionKey, NODE_POS, NODES } from "./connections";

function connProxies(links: Proxy[] | undefined, key: string) {
  return (links ?? []).filter((p) => {
    const { from, to } = parseLink(p.name);
    return connectionKey(from, to) === key;
  });
}

function edgeState(links: Proxy[] | undefined, key: string) {
  const ps = connProxies(links, key);
  const slow = ps.filter(isSlow);
  const latency = Math.max(
    0,
    ...slow.map((p) => p.toxics.find((t) => t.name === "slow_up")?.attributes?.latency ?? 0),
  );
  const dirs = new Set(slow.map((p) => `${parseLink(p.name).from}→${parseLink(p.name).to}`));
  return {
    cut: ps.some(isCut),
    latency,
    dirLabel: dirs.size === 1 ? [...dirs][0] : null,
  };
}

function isIsolated(links: Proxy[] | undefined, id: string) {
  const touching = (links ?? []).filter((p) => {
    const { from, to } = parseLink(p.name);
    return from === id || to === id;
  });
  return touching.length > 0 && touching.every(isCut);
}

function Badge({ x, y, text, fill }: { x: number; y: number; text: string; fill: string }) {
  const w = text.length * 5.5 + 10;
  return (
    <g pointerEvents="none">
      <rect x={x - w / 2} y={y - 7} width={w} height={14} rx={7} className={fill} />
      <text
        x={x}
        y={y}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={8}
        className="fill-white font-semibold"
      >
        {text}
      </text>
    </g>
  );
}

type Props = {
  links: Proxy[] | undefined;
  selected: string | null;
  onSelect: (key: string | null) => void;
};

export function NetworkGraph({ links, selected, onSelect }: Props) {
  const selectedNodes = new Set(selected ? selected.split("-") : []);

  return (
    <svg viewBox="0 0 200 154" className="mx-auto w-2/3 shrink-0">
      {CONNECTIONS.map((key) => {
        const [a, b] = key.split("-");
        const na = NODE_POS.get(a)!;
        const nb = NODE_POS.get(b)!;
        const { cut, latency, dirLabel } = edgeState(links, key);
        const isSel = selected === key;
        const mx = (na.x + nb.x) / 2;
        const my = (na.y + nb.y) / 2;
        const latText = latency >= 1000 ? `+${latency / 1000} s` : `+${latency} ms`;
        const badges = [
          cut ? { text: "cut", fill: "fill-red-500" } : null,
          latency > 0
            ? { text: dirLabel ? `${dirLabel} ${latText}` : latText, fill: "fill-amber-600" }
            : null,
        ].filter(Boolean) as { text: string; fill: string }[];

        return (
          <g key={key} onClick={() => onSelect(isSel ? null : key)} className="cursor-pointer">
            <line
              x1={na.x}
              y1={na.y}
              x2={nb.x}
              y2={nb.y}
              strokeWidth={isSel ? 3 : 2}
              strokeDasharray={cut ? "5 4" : undefined}
              className={
                cut
                  ? "stroke-red-400 dark:stroke-red-500"
                  : isSel
                    ? "stroke-blue-500 dark:stroke-blue-400"
                    : "stroke-emerald-500 transition-colors hover:stroke-emerald-600 dark:stroke-emerald-400 dark:hover:stroke-emerald-300"
              }
            />
            {latency > 0 && !cut && (
              <line
                x1={na.x}
                y1={na.y}
                x2={nb.x}
                y2={nb.y}
                strokeWidth={isSel ? 3 : 2}
                strokeDasharray="4 4"
                className="stroke-amber-500"
              />
            )}
            {badges.map((bd, i) => (
              <Badge
                key={bd.text}
                x={mx}
                y={my - (badges.length - 1) * 8 + i * 16}
                text={bd.text}
                fill={bd.fill}
              />
            ))}
            <line
              x1={na.x}
              y1={na.y}
              x2={nb.x}
              y2={nb.y}
              strokeWidth={16}
              className="stroke-transparent"
            />
          </g>
        );
      })}
      {NODES.map((n) => {
        const isolated = isIsolated(links, n.id);
        const hot = selectedNodes.has(n.id);
        return (
          <g key={n.id}>
            <circle
              cx={n.x}
              cy={n.y}
              r={18}
              strokeWidth={isolated ? 3 : 2}
              className={
                isolated
                  ? "fill-white stroke-red-500 dark:fill-stone-800"
                  : hot
                    ? "fill-stone-900 stroke-stone-900 dark:fill-white dark:stroke-white"
                    : "fill-white stroke-slate-400 dark:fill-stone-800 dark:stroke-stone-500"
              }
            />
            <text
              x={n.x}
              y={n.y}
              textAnchor="middle"
              dominantBaseline="central"
              className={`text-sm font-semibold select-none ${
                !isolated && hot
                  ? "fill-white dark:fill-stone-900"
                  : "fill-gray-900 dark:fill-white"
              }`}
            >
              {n.id}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
