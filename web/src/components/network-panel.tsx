import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { cutLink, fetchProxies, healLink, isCut, linkLabel } from '../lib/toxiproxy'

export function NetworkPanel() {
  const queryClient = useQueryClient()
  const { data, isError } = useQuery({
    queryKey: ['proxies'],
    queryFn: fetchProxies,
    retry: false,
  })

  const toggle = useMutation({
    mutationFn: (p: { name: string; cut: boolean }) =>
      p.cut ? healLink(p.name) : cutLink(p.name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['proxies'] }),
  })

  return (
    <section className="mt-8 rounded-xl border border-slate-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
      <h2 className="mb-3 text-lg font-semibold">Network</h2>
      {isError && <p className="text-red-600">Toxiproxy not reachable</p>}
      <div className="grid gap-2 sm:grid-cols-3">
        {data?.map((p) => {
          const cut = isCut(p)
          return (
            <div
              key={p.name}
              className={`flex items-center justify-between rounded-lg border px-3 py-2 ${
                cut
                  ? 'border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/40'
                  : 'border-slate-200 dark:border-stone-800'
              }`}
            >
              <span className="font-mono">{linkLabel(p)}</span>
              <button
                onClick={() => toggle.mutate({ name: p.name, cut })}
                disabled={toggle.isPending}
                className={`rounded px-3 py-1 text-sm font-medium text-white disabled:opacity-50 ${
                  cut ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {cut ? 'Heal' : 'Cut'}
              </button>
            </div>
          )
        })}
      </div>
    </section>
  )
}