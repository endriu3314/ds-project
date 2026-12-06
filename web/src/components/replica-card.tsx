import { useQuery } from '@tanstack/react-query'
import { fetchState } from '../lib/api'
import type { Node } from '../lib/nodes'

export function ReplicaCard({ node }: { node: Node }) {
  const { data, isError } = useQuery({
    queryKey: ['state', node.id],
    queryFn: () => fetchState(node.url),
    refetchInterval: 1000,
    retry: false,
  })

  return (
    <div className={isError ? 'node down' : 'node'}>
      <h2>Replica {node.id.toUpperCase()}</h2>
      {isError && <b className="bad">node not reachable</b>}
      {!isError &&
        data &&
        Object.entries(data.peers ?? {}).map(([id, p]) => (
          <div key={id}>
            to {id}: <b className={p.ok ? 'ok' : 'bad'}>{p.ok ? `ok, ${p.latency} ms` : 'unreachable'}</b>
          </div>
        ))}
      {!isError && data && <pre>{JSON.stringify(data, null, 2)}</pre>}
    </div>
  )
}