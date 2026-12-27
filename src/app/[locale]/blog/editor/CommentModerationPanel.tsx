'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import type { AdminBlogComment } from '@/src/lib/blog/types'
import {
  blueButton,
  focusRing,
  surfaceCard,
} from '../../components/common/classes'

interface CommentModerationPanelProps {
  onPendingCountChange?: (count: number) => void
}

interface AiModerationSummary {
  deletedCount: number
  approvedCount: number
  summary: string
  deleted: Array<{ id: string; author_name: string; reason: string }>
}

const CommentModerationPanel: React.FC<CommentModerationPanelProps> = ({
  onPendingCountChange,
}) => {
  const [comments, setComments] = useState<AdminBlogComment[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'pending' | 'approved' | 'all'>(
    'pending'
  )
  const [busyId, setBusyId] = useState<string | null>(null)
  const [aiRunning, setAiRunning] = useState(false)
  const [aiSummary, setAiSummary] = useState<AiModerationSummary | null>(null)
  const [error, setError] = useState<string | null>(null)

  const loadComments = useCallback(async () => {
    setError(null)
    try {
      const res = await fetch('/api/blog/comments/moderate')
      const data = (await res.json().catch(() => null)) as {
        comments?: AdminBlogComment[]
        error?: string
      } | null
      if (!res.ok) {
        setError(data?.error ?? 'Failed to load comments')
        return
      }
      const list = Array.isArray(data?.comments) ? data.comments : []
      setComments(list)
      onPendingCountChange?.(list.filter((c) => c.status === 'pending').length)
    } catch {
      setError('Failed to load comments')
    } finally {
      setLoading(false)
    }
  }, [onPendingCountChange])

  useEffect(() => {
    let cancelled = false
    fetch('/api/blog/comments/moderate')
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as {
          comments?: AdminBlogComment[]
          error?: string
        } | null
        if (cancelled) return
        if (!res.ok) {
          setError(data?.error ?? 'Failed to load comments')
          return
        }
        const list = Array.isArray(data?.comments) ? data.comments : []
        setComments(list)
        onPendingCountChange?.(
          list.filter((c) => c.status === 'pending').length
        )
      })
      .catch(() => {
        if (!cancelled) setError('Failed to load comments')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [onPendingCountChange])

  const pendingCount = useMemo(
    () => comments.filter((c) => c.status === 'pending').length,
    [comments]
  )
  const approvedCount = useMemo(
    () => comments.filter((c) => c.status === 'approved').length,
    [comments]
  )

  const visibleComments = useMemo(() => {
    if (filter === 'all') return comments
    return comments.filter((c) => c.status === filter)
  }, [comments, filter])

  const handleSetStatus = async (
    id: string,
    status: 'approved' | 'pending'
  ) => {
    setBusyId(id)
    setError(null)
    try {
      const res = await fetch('/api/blog/comments/moderate', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      })
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string
        } | null
        setError(data?.error ?? 'Failed to update comment')
        return
      }
      setComments((prev) => {
        const next = prev.map((c) => (c.id === id ? { ...c, status } : c))
        onPendingCountChange?.(
          next.filter((c) => c.status === 'pending').length
        )
        return next
      })
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async (id: string) => {
    setBusyId(id)
    setError(null)
    try {
      const res = await fetch('/api/blog/comments/moderate', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      })
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string
        } | null
        setError(data?.error ?? 'Failed to delete comment')
        return
      }
      setComments((prev) => {
        const next = prev.filter((c) => c.id !== id && c.parent_id !== id)
        onPendingCountChange?.(
          next.filter((c) => c.status === 'pending').length
        )
        return next
      })
    } finally {
      setBusyId(null)
    }
  }

  const handleAiModerate = async () => {
    setAiRunning(true)
    setError(null)
    setAiSummary(null)
    try {
      const res = await fetch('/api/blog/comments/moderate', {
        method: 'POST',
      })
      const data = (await res.json().catch(() => null)) as
        (AiModerationSummary & { error?: string }) | null
      if (!res.ok || !data) {
        setError(data?.error ?? 'AI moderation failed')
        return
      }
      setAiSummary(data)
      await loadComments()
    } catch {
      setError('AI moderation failed')
    } finally {
      setAiRunning(false)
    }
  }

  return (
    <div className={`${surfaceCard} space-y-4 p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-raised pb-3">
        <div className="inline-flex rounded-lg bg-canvas p-1 text-xs ring-1 ring-raised">
          {(
            [
              { id: 'pending', label: `Pending (${pendingCount})` },
              { id: 'approved', label: `Approved (${approvedCount})` },
              { id: 'all', label: `All (${comments.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-md px-3 py-1 font-medium transition ${focusRing} ${
                filter === tab.id
                  ? 'bg-accent text-white'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={aiRunning || pendingCount === 0}
            onClick={() => {
              void handleAiModerate()
            }}
            className={`rounded-full px-4 py-1.5 text-xs font-medium transition disabled:opacity-50 ${blueButton} ${focusRing}`}
          >
            {aiRunning
              ? 'AI Moderating...'
              : `AI Moderate Pending (${pendingCount})`}
          </button>
          <button
            type="button"
            onClick={() => {
              void loadComments()
            }}
            className={`rounded-lg bg-raised px-3 py-1.5 text-xs text-muted hover:text-ink ${focusRing}`}
          >
            Refresh
          </button>
        </div>
      </div>

      {error ? <p className="text-xs text-down">{error}</p> : null}

      {aiSummary ? (
        <div className="space-y-2 rounded-xl border border-accent/40 bg-accent/10 p-3.5 text-xs text-ink">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold">{aiSummary.summary}</span>
            <button
              type="button"
              onClick={() => setAiSummary(null)}
              className="text-muted hover:text-ink"
            >
              Dismiss
            </button>
          </div>
          {aiSummary.deleted.length > 0 ? (
            <ul className="list-disc space-y-1 pl-4 text-muted">
              {aiSummary.deleted.map((d) => (
                <li key={d.id}>
                  <span className="text-down">Deleted</span>{' '}
                  <strong className="text-ink">{d.author_name}</strong>:{' '}
                  {d.reason}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {loading ? (
        <p className="text-xs text-muted">Loading comments...</p>
      ) : visibleComments.length === 0 ? (
        <p className="text-xs text-muted">
          No {filter === 'all' ? '' : filter} comments found.
        </p>
      ) : (
        <ul className="space-y-3">
          {visibleComments.map((c) => (
            <li
              key={c.id}
              className="rounded-xl border border-raised bg-canvas/70 p-3.5 text-xs"
            >
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-ink">
                    {c.author_name}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                      c.status === 'approved'
                        ? 'bg-up/20 text-up'
                        : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {c.status}
                  </span>
                  {c.parent_id ? (
                    <span className="rounded bg-raised px-1.5 py-0.5 text-[10px] text-muted">
                      ↳ Reply
                    </span>
                  ) : null}
                  <span className="text-muted">
                    on {c.post_title_en || c.post_slug}
                  </span>
                </div>
                <time dateTime={c.created_at} className="text-muted">
                  {new Date(c.created_at).toLocaleString()}
                </time>
              </div>

              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink/95">
                {c.body}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {c.status === 'pending' ? (
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => {
                      void handleSetStatus(c.id, 'approved')
                    }}
                    className={`rounded-md bg-up/20 px-2.5 py-1 font-medium text-up hover:bg-up/30 disabled:opacity-50 ${focusRing}`}
                  >
                    Approve
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => {
                      void handleSetStatus(c.id, 'pending')
                    }}
                    className={`rounded-md bg-raised px-2.5 py-1 text-muted hover:text-ink disabled:opacity-50 ${focusRing}`}
                  >
                    Set Pending
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === c.id}
                  onClick={() => {
                    void handleDelete(c.id)
                  }}
                  className={`rounded-md bg-down/15 px-2.5 py-1 font-medium text-down hover:bg-down/25 disabled:opacity-50 ${focusRing}`}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default CommentModerationPanel
