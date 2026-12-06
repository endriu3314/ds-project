import { createRootRoute, Outlet } from '@tanstack/react-router'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'

export const Route = createRootRoute({
  component: () => (
    <main className="p-4">
      <h1 className="text-2xl font-bold">Replicas</h1>
      <Outlet />
      <ReactQueryDevtools />
    </main>
  ),
})