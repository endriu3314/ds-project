import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { postFeed, type FeedMessage, type FeedStore } from "../lib/api";
import { useNodeState } from "../lib/use-node-state";
import type { Node } from "../lib/nodes";

function waitingFor(m: FeedMessage, delivered: FeedMessage[]): string[] {
  const have = new Map<string, number>();
  for (const d of delivered) {
    have.set(d.created_by, (have.get(d.created_by) ?? 0) + 1);
  }
  const missing: string[] = [];
  for (const [node, n] of Object.entries(m.clock ?? {})) {
    const need = node === m.created_by ? n - 1 : n; // its own number is itself
    const got = have.get(node) ?? 0;
    if (got < need) missing.push(`${node}-${got + 1}`);
  }
  return missing;
}

export function FeedCard({ node, store }: { node: Node; store: FeedStore }) {
  const queryClient = useQueryClient();
  const { data, isError } = useNodeState(node);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState("");

  const post = useMutation({
    mutationFn: () => postFeed(node.url, store, text, replyTo),
    onSuccess: () => {
      setText("");
      setReplyTo("");
      queryClient.invalidateQueries({ queryKey: ["state", node.id] });
    },
  });

  const messages = data?.feed[store] ?? [];
  const position = new Map(messages.map((m, i) => [m.id, i]));
  const pending = store === "causal" ? (data?.feedPending ?? []) : [];

  return (
    <div
      className={`space-y-3 rounded-xl border p-4 shadow-sm ${
        isError
          ? "border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/40"
          : "border-slate-200 bg-white dark:border-stone-800 dark:bg-stone-900"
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
              const parent = m.replyTo ? position.get(m.replyTo) : undefined;
              const broken = m.replyTo !== "" && (parent === undefined || parent > i);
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
                          ? "font-semibold text-amber-600 dark:text-amber-400"
                          : "text-slate-500 dark:text-stone-400"
                      }`}
                    >
                      ↳ reply to {m.replyTo}
                      {broken && " (shown before the message it answers!)"}
                    </div>
                  )}
                  <div>{m.text}</div>
                </li>
              );
            })}
          </ul>

          {pending.length > 0 && (
            <div className="space-y-1 rounded-lg border border-amber-300 bg-amber-50 p-2 text-sm dark:border-amber-900 dark:bg-amber-950/40">
              <div className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                Held back
              </div>
              {pending.map((m) => (
                <div key={m.id}>
                  <span className="font-mono text-xs">{m.id}</span> {m.text}
                  <div className="text-xs text-amber-700 dark:text-amber-400">
                    waiting for {waitingFor(m, messages).join(", ")}
                  </div>
                </div>
              ))}
            </div>
          )}

          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) post.mutate();
            }}
          >
            {replyTo && (
              <div className="text-xs">
                Replying to <b>{replyTo}</b>{" "}
                <button type="button" className="underline" onClick={() => setReplyTo("")}>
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
  );
}
