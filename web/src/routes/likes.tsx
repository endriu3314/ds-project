import { createFileRoute } from '@tanstack/react-router'
import { NODES } from '../lib/nodes'
import { LikesCard } from '../components/likes-card'

export const Route = createFileRoute('/likes')({
  component: RouteComponent,
})

function RouteComponent() {
  return <div>
     <h1 className="text-2xl font-bold">Eventual consistency: likes</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        {NODES.map((n) => (
          <LikesCard key={n.id} node={n} />
        ))}
      </div>
  </div>
}
