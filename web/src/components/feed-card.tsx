import { useLayoutEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { postFeed, type FeedMessage, type FeedStore } from "../lib/api";
import { useNodeState } from "../lib/use-node-state";
import { authorName, type Node } from "../lib/nodes";

const pill = "rounded-full px-2 py-0.5 text-xs font-semibold";
const statusTone = {
  ok: `${pill} bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300`,
  wait: `${pill} bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300`,
  bad: `${pill} bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300`,
};

// "a-3" -> "a · L3"
function stamp(id: string): string {
  const i = id.lastIndexOf("-");
  return i < 0 ? id : `${id.slice(0, i)} · L${id.slice(i + 1)}`;
}

// Dependencies of m that have not been delivered yet, as message ids like "a-2".
function missingDeps(m: FeedMessage, delivered: FeedMessage[]): string[] {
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
  const listRef = useRef<HTMLUListElement | null>(null);
  const pinned = useRef(true);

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
  const byId = new Map(messages.map((m) => [m.id, m]));
  const pending = store === "causal" ? (data?.feedPending ?? []) : [];
  const hasBroken = messages.some((m, i) => {
    if (m.replyTo === "") return false;
    const p = position.get(m.replyTo);
    return p === undefined || p > i;
  });

  const status = hasBroken
    ? { label: "broken order", tone: statusTone.bad }
    : pending.length > 0
      ? { label: "waiting", tone: statusTone.wait }
      : { label: "up to date", tone: statusTone.ok };

  const replyTarget = byId.get(replyTo);

  useLayoutEffect(() => {
    pinned.current = true;
  }, [store]);

  useLayoutEffect(() => {
    const el = listRef.current;
    if (el && pinned.current) el.scrollTop = el.scrollHeight;
  }, [messages.length, store]);

  return (
    <div
      className={`flex h-[36rem] flex-col gap-3 rounded-xl border p-4 shadow-sm ${
        isError
          ? "border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/40"
          : "border-slate-200 bg-white dark:border-stone-800 dark:bg-stone-900"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Replica {node.id}</h2>
        {!isError && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 dark:text-stone-400">
              {messages.length} shown
              {pending.length > 0 && ` · ${pending.length} pending`}
            </span>
            <span className={status.tone}>{status.label}</span>
          </div>
        )}
      </div>

      {isError ? (
        <b className="text-red-600 dark:text-red-300">node not reachable</b>
      ) : (
        <>
          <ul
            ref={listRef}
            className="min-h-0 flex-1 space-y-2 overflow-y-auto"
            onScroll={(e) => {
              const el = e.currentTarget;
              pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
            }}
          >
            {messages.length === 0 && pending.length === 0 && (
              <li className="text-sm text-slate-400 dark:text-stone-400">no messages yet</li>
            )}
            {messages.map((m, i) => {
              const parentIdx = m.replyTo ? position.get(m.replyTo) : undefined;
              const parent = m.replyTo ? byId.get(m.replyTo) : undefined;
              const broken = m.replyTo !== "" && (parentIdx === undefined || parentIdx > i);
              return (
                <li key={m.id}>
                  <div
                    className={`rounded-lg border p-2.5 text-sm ${
                      broken
                        ? "border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/30"
                        : "border-slate-200 dark:border-stone-700"
                    }`}
                  >
                    {m.replyTo && (
                      <div
                        className={`mb-1.5 truncate rounded px-1.5 py-0.5 text-xs ${
                          broken
                            ? "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"
                            : "bg-slate-100 text-slate-500 dark:bg-stone-800 dark:text-stone-400"
                        }`}
                      >
                        {parent
                          ? `↳ to ${authorName(parent.created_by)}: ${parent.text}`
                          : "↳ to a message this replica doesn't have"}
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <span>
                        <b>{authorName(m.created_by)}</b>{" "}
                        <span className="text-xs text-slate-400 dark:text-stone-500">
                          {stamp(m.id)}
                        </span>
                      </span>
                      <button
                        className="rounded border border-slate-300 px-2 py-0.5 text-xs hover:bg-slate-50 dark:border-stone-600 dark:hover:bg-stone-800"
                        onClick={() => setReplyTo(m.id)}
                      >
                        Reply
                      </button>
                    </div>
                    <div className="break-words">{m.text}</div>
                  </div>
                  {broken && (
                    <div className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">
                      Anomaly: the reply is visible before the post.
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {pending.length > 0 && (
            <div className="space-y-1 rounded-lg border border-dashed border-amber-400 bg-amber-50 p-2.5 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
              <div className="font-semibold">
                {pending.length} message{pending.length > 1 ? "s" : ""} held back
              </div>
              {pending.map((m) => (
                <div key={m.id}>
                  {authorName(m.created_by)}'s {m.replyTo ? "reply" : "post"} is waiting for{" "}
                  {missingDeps(m, messages)
                    .map((d) => `${authorName(d.split("-")[0])}'s post (${stamp(d)})`)
                    .join(", ") || "delivery"}
                </div>
              ))}
            </div>
          )}

          <form
            className="mt-auto space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) post.mutate();
            }}
          >
            <div className="text-xs text-slate-500 dark:text-stone-400">
              Posting as <b className="text-slate-700 dark:text-stone-300">{authorName(node.id)}</b>{" "}
              on replica {node.id}
            </div>
            {replyTo && (
              <div className="flex items-center justify-between rounded-md bg-blue-50 px-2 py-1 text-xs text-blue-800 dark:bg-blue-950/50 dark:text-blue-300">
                <span>
                  Replying to{" "}
                  <b>{replyTarget ? authorName(replyTarget.created_by) : stamp(replyTo)}</b>
                </span>
                <button type="button" className="px-1 font-bold" onClick={() => setReplyTo("")}>
                  ×
                </button>
              </div>
            )}
            <div className="flex gap-2">
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Write a message"
                className="flex-1 rounded border border-slate-300 px-2 py-1.5 text-sm dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
              />
              <button
                type="submit"
                disabled={post.isPending || !text.trim()}
                className="rounded-lg bg-blue-600 px-4 py-1.5 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                Post
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
