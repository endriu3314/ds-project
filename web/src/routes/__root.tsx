import { createRootRoute, Link, Outlet } from '@tanstack/react-router'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { NetworkPanel } from '../components/network-panel'

export const Route = createRootRoute({
  component: () => (
    <main className="p-4">
      <h1 className="text-2xl font-bold">Replicas</h1>

        <nav className="flex gap-2">
            <Link to='/'>Overview</Link>
            <Link to='/likes'>Likes</Link>
        </nav>

      <Outlet />

      <NetworkPanel />
      <ReactQueryDevtools />
    </main>
  ),
})