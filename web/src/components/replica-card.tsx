import type { Node } from '../lib/nodes'
import { useNodeState } from '../lib/use-node-state'

export function ReplicaCard({ node }: { node: Node }) {
  const { data, isError } = useNodeState(node)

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