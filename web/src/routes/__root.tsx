import { createRootRoute, Link, Outlet } from '@tanstack/react-router'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { NetworkPanel } from '../components/network-panel'

export const Route = createRootRoute({
  component: () => (
    <main className="p-4 bg-white dark:bg-black dark:text-white">
      <h1 className="text-2xl font-bold">Replicas</h1>

        <nav className="flex gap-2 my-4">
            <Link to='/'>Overview</Link>
            <Link to='/likes'>Likes</Link>
            <Link to='/feed'>Feed</Link>
            <Link to='/seats'>Seats</Link>
        </nav>

      <Outlet />

      <NetworkPanel />
      <ReactQueryDevtools />
    </main>
  ),
})