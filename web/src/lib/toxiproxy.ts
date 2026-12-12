const BASE = "/toxiproxy"; // Vite forwards this to localhost:8474

export type Proxy = { name: string; toxics: { name: string }[] };

const TOXICS = [
  { name: "blackhole_up", stream: "upstream" },
  { name: "blackhole_down", stream: "downstream" },
] as const;

export const SLOW_MS = 8000;

export async function fetchProxies(): Promise<Proxy[]> {
  const res = await fetch(`${BASE}/proxies`);
  if (!res.ok) throw new Error(`toxiproxy: ${res.status}`);
  const byName: Record<string, Proxy> = await res.json();
  return Object.values(byName).sort((a, b) => a.name.localeCompare(b.name));
}

export function isCut(p: Proxy) {
  return p.toxics.some((t) => t.name === "blackhole_up");
}

// "a-b-peer" -> "a -> b"
export function linkLabel(p: Proxy) {
  const [from, to] = p.name.split("-");
  return `${from.toUpperCase()} -> ${to.toUpperCase()}`;
}

export async function cutLink(name: string) {
  for (const t of TOXICS) {
    const res = await fetch(`${BASE}/proxies/${name}/toxics`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: t.name,
        type: "timeout",
        stream: t.stream,
        attributes: { timeout: 0 },
      }),
    });
    if (!res.ok) throw new Error(`cut failed: ${res.status}`);
  }
}

export async function healLink(name: string) {
  for (const t of TOXICS) {
    const res = await fetch(`${BASE}/proxies/${name}/toxics/${t.name}`, {
      method: "DELETE",
    });
    if (!res.ok && res.status !== 404) throw new Error(`heal failed: ${res.status}`);
  }
}

export function isSlow(p: Proxy) {
  return p.toxics.some((t) => t.name === "slow_up");
}

export async function slowLink(name: string) {
  const res = await fetch(`${BASE}/proxies/${name}/toxics`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "slow_up",
      type: "latency",
      stream: "upstream",
      attributes: { latency: SLOW_MS },
    }),
  });
  if (!res.ok) throw new Error(`slow failed: ${res.status}`);
}

export async function unslowLink(name: string) {
  const res = await fetch(`${BASE}/proxies/${name}/toxics/slow_up`, {
    method: "DELETE",
  });
  if (!res.ok && res.status !== 404) throw new Error(`unslow failed: ${res.status}`);
}
