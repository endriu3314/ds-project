import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { postFeed, type FeedStore } from '../lib/api'
import { useNodeState } from '../lib/use-node-state'
import type { Node } from '../lib/nodes'

export function FeedCard({ node, store }: { node: Node; store: FeedStore }) {
  const queryClient = useQueryClient()
  const { data, isError } = useNodeState(node)
  const [text, setText] = useState('')
  const [replyTo, setReplyTo] = useState('')

  const post = useMutation({
    mutationFn: () => postFeed(node.url, store, text, replyTo),
    onSuccess: () => {
      setText('')
      setReplyTo('')
      queryClient.invalidateQueries({ queryKey: ['state', node.id] })
    },
  })

  const messages = data?.feed[store] ?? []
  const position = new Map(messages.map((m, i) => [m.id, i]))

  return (
    <div
      className={`space-y-3 rounded-xl border p-4 shadow-sm ${
        isError
          ? 'border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/40'
          : 'border-slate-200 bg-white dark:border-stone-800 dark:bg-stone-900'
      }`}
    >
      <h2 className="text-lg font-semibold">Replica {node.id.toUpperCase()}</h2>
      {isError ? (
        <b className="text-red-600 dark:text-red-300">node not reachable</b>
      ) : (
        <>
          <ul className="space-y-2">
            {messages.length === 0 && (
              <li className="text-sm text-slate-400 dark:text-stone-400">no messages</li>
            )}
            {messages.map((m, i) => {
              const parent = m.replyTo ? position.get(m.replyTo) : undefined
              const broken = m.replyTo !== '' && (parent === undefined || parent > i)
              return (
                <li key={m.id} className="rounded-lg bg-slate-50 p-2 text-sm dark:bg-stone-800">
                  <div className="flex justify-between text-xs text-slate-500 dark:text-stone-400">
                    <span className="font-mono">{m.id}</span>
                    <button className="underline" onClick={() => setReplyTo(m.id)}>
                      Reply
                    </button>
                  </div>
                  {m.replyTo && (
                    <div
                      className={`text-xs ${
                        broken
                          ? 'font-semibold text-amber-600 dark:text-amber-400'
                          : 'text-slate-500 dark:text-stone-400'
                      }`}
                    >
                      ↳ reply to {m.replyTo}
                      {broken && ' (shown before the message it answers!)'}
                    </div>
                  )}
                  <div>{m.text}</div>
                </li>
              )
            })}
          </ul>

          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (text.trim()) post.mutate()
            }}
          >
            {replyTo && (
              <div className="text-xs">
                Replying to <b>{replyTo}</b>{' '}
                <button type="button" className="underline" onClick={() => setReplyTo('')}>
                  cancel
                </button>
              </div>
            )}
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write a message"
              className="w-full rounded border border-slate-300 px-2 py-1 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
            />
            <button
              type="submit"
              disabled={post.isPending}
              className="rounded-lg bg-blue-600 px-4 py-1.5 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              Post
            </button>
          </form>
        </>
      )}
    </div>
  )
}