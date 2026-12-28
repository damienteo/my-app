'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { trackEvent } from '@/lib/gtag'
import { buildCommentTree } from '@/src/lib/blog/comments'
import type { BlogComment, BlogCommentNode } from '@/src/lib/blog/types'
import {
  blueButton,
  focusRing,
  surfaceCard,
} from '../../components/common/classes'

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string
          action?: string
          theme?: 'dark' | 'light' | 'auto'
          callback: (token: string) => void
          'expired-callback'?: () => void
          'error-callback'?: () => void
        }
      ) => string
      reset: (widgetId?: string) => void
      remove: (widgetId: string) => void
    }
  }
}

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim()

interface BlogCommentsProps {
  postId: string
  locale: string
}

interface CommentFormProps {
  postId: string
  parentId: string | null
  locale: string
  replyToName?: string
  onCancel?: () => void
  onSubmitted: () => void
}

const CommentForm: React.FC<CommentFormProps> = ({
  postId,
  parentId,
  locale,
  replyToName,
  onCancel,
  onSubmitted,
}) => {
  const isJp = locale === 'jp'
  const [authorName, setAuthorName] = useState('')
  const [body, setBody] = useState('')
  const [website, setWebsite] = useState('') // honeypot
  const [turnstileToken, setTurnstileToken] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const turnstileRef = useRef<HTMLDivElement>(null)
  const widgetIdRef = useRef<string | null>(null)

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !turnstileRef.current) return

    let cancelled = false
    const renderWidget = () => {
      if (cancelled || !turnstileRef.current || !window.turnstile) return
      if (widgetIdRef.current) return
      widgetIdRef.current = window.turnstile.render(turnstileRef.current, {
        sitekey: TURNSTILE_SITE_KEY,
        action: 'blog_comment',
        theme: 'dark',
        callback: (token) => setTurnstileToken(token),
        'expired-callback': () => setTurnstileToken(''),
        'error-callback': () => setTurnstileToken(''),
      })
    }

    if (window.turnstile) {
      renderWidget()
    } else {
      const existing = document.querySelector<HTMLScriptElement>(
        'script[src*="challenges.cloudflare.com/turnstile"]'
      )
      if (!existing) {
        const script = document.createElement('script')
        script.src =
          'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
        script.async = true
        script.defer = true
        script.onload = renderWidget
        document.head.appendChild(script)
      } else {
        existing.addEventListener('load', renderWidget)
      }
    }

    return () => {
      cancelled = true
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current)
        widgetIdRef.current = null
      }
    }
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      const res = await fetch('/api/blog/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          postId,
          parentId,
          authorName,
          body,
          website,
          turnstileToken,
        }),
      })
      const data = (await res.json().catch(() => null)) as {
        error?: string
      } | null
      if (!res.ok) {
        setError(
          data?.error ??
            (isJp
              ? 'コメントの送信に失敗しました。'
              : 'Failed to submit comment.')
        )
        if (widgetIdRef.current && window.turnstile) {
          window.turnstile.reset(widgetIdRef.current)
          setTurnstileToken('')
        }
        return
      }
      setAuthorName('')
      setBody('')
      setWebsite('')
      trackEvent('blog_comment_submit', {
        is_reply: Boolean(parentId),
        locale,
      })
      onSubmitted()
    } catch {
      setError(
        isJp ? '通信エラーが発生しました。' : 'Network error. Please try again.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form
      onSubmit={(e) => {
        void handleSubmit(e)
      }}
      className="space-y-3"
    >
      {replyToName ? (
        <div className="flex items-center justify-between text-xs text-muted">
          <span>
            {isJp
              ? `${replyToName} さんへの返信`
              : `Replying to ${replyToName}`}
          </span>
          {onCancel ? (
            <button
              type="button"
              onClick={onCancel}
              className="text-muted underline hover:text-ink"
            >
              {isJp ? 'キャンセル' : 'Cancel'}
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Hidden honeypot field for bots */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        className="hidden"
        aria-hidden="true"
      />

      <div>
        <label className="mb-1 block text-xs text-muted">
          {isJp ? 'お名前' : 'Name'}
        </label>
        <input
          type="text"
          required
          maxLength={80}
          value={authorName}
          onChange={(e) => setAuthorName(e.target.value)}
          placeholder={isJp ? 'ニックネーム可' : 'Your name'}
          className={`w-full rounded-lg border border-raised bg-canvas px-3 py-2 text-sm text-ink ${focusRing}`}
        />
      </div>

      <div>
        <label className="mb-1 block text-xs text-muted">
          {isJp ? 'コメント' : 'Comment'}
        </label>
        <textarea
          required
          rows={3}
          maxLength={2000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={
            isJp ? 'コメントを入力してください...' : 'Write a comment...'
          }
          className={`w-full rounded-lg border border-raised bg-canvas px-3 py-2 text-sm text-ink ${focusRing}`}
        />
      </div>

      {TURNSTILE_SITE_KEY ? <div ref={turnstileRef} /> : null}

      {error ? <p className="text-xs text-down">{error}</p> : null}

      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-muted">
          {isJp
            ? 'コメントは承認後に公開されます。'
            : 'Comments appear after approval.'}
        </span>
        <button
          type="submit"
          disabled={
            submitting ||
            !authorName.trim() ||
            !body.trim() ||
            (Boolean(TURNSTILE_SITE_KEY) && !turnstileToken)
          }
          className={`rounded-full px-4 py-1.5 text-xs font-medium transition disabled:opacity-50 ${blueButton} ${focusRing}`}
        >
          {submitting
            ? isJp
              ? '送信中...'
              : 'Posting...'
            : parentId
              ? isJp
                ? '返信を送信'
                : 'Post Reply'
              : isJp
                ? 'コメントを送信'
                : 'Post Comment'}
        </button>
      </div>
    </form>
  )
}

interface CommentThreadProps {
  node: BlogCommentNode
  depth: number
  postId: string
  locale: string
  replyingToId: string | null
  onReplyToggle: (id: string | null) => void
  onSubmitted: () => void
}

const CommentThread: React.FC<CommentThreadProps> = ({
  node,
  depth,
  postId,
  locale,
  replyingToId,
  onReplyToggle,
  onSubmitted,
}) => {
  const isJp = locale === 'jp'
  const dateLocale = isJp ? 'ja-JP' : 'en-US'
  const isReplying = replyingToId === node.id

  return (
    <li
      className={
        depth > 0 ? 'mt-3 border-l-2 border-raised pl-3.5 sm:pl-4' : ''
      }
    >
      <div className="rounded-xl border border-raised bg-canvas/60 p-3.5">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-ink">{node.author_name}</span>
          <time dateTime={node.created_at} className="text-muted">
            {new Date(node.created_at).toLocaleDateString(dateLocale, {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            })}
          </time>
        </div>

        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink/95">
          {node.body}
        </p>

        <div className="mt-2">
          <button
            type="button"
            onClick={() => onReplyToggle(isReplying ? null : node.id)}
            className={`text-xs font-medium text-accent-text hover:underline ${focusRing}`}
          >
            {isReplying
              ? isJp
                ? '閉じる'
                : 'Close'
              : isJp
                ? '返信する'
                : 'Reply'}
          </button>
        </div>

        {isReplying ? (
          <div className="mt-3 border-t border-raised pt-3">
            <CommentForm
              postId={postId}
              parentId={node.id}
              locale={locale}
              replyToName={node.author_name}
              onCancel={() => onReplyToggle(null)}
              onSubmitted={() => {
                onReplyToggle(null)
                onSubmitted()
              }}
            />
          </div>
        ) : null}
      </div>

      {node.replies.length > 0 ? (
        <ul className="list-none space-y-2 p-0">
          {node.replies.map((reply) => (
            <CommentThread
              key={reply.id}
              node={reply}
              depth={Math.min(depth + 1, 3)}
              postId={postId}
              locale={locale}
              replyingToId={replyingToId}
              onReplyToggle={onReplyToggle}
              onSubmitted={onSubmitted}
            />
          ))}
        </ul>
      ) : null}
    </li>
  )
}

const BlogComments: React.FC<BlogCommentsProps> = ({ postId, locale }) => {
  const isJp = locale === 'jp'
  const [comments, setComments] = useState<BlogComment[]>([])
  const [loading, setLoading] = useState(true)
  const [replyingToId, setReplyingToId] = useState<string | null>(null)
  const [submittedNotice, setSubmittedNotice] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetch(`/api/blog/comments?postId=${encodeURIComponent(postId)}`)
      .then((res) => (res.ok ? res.json() : { comments: [] }))
      .then((data: { comments?: BlogComment[] }) => {
        if (!cancelled) {
          setComments(Array.isArray(data.comments) ? data.comments : [])
        }
      })
      .catch(() => {
        if (!cancelled) setComments([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [postId])

  const tree = useMemo(() => buildCommentTree(comments), [comments])

  return (
    <section
      aria-labelledby="comments-heading"
      className={`${surfaceCard} mt-8 space-y-6 p-5 sm:p-8`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-raised pb-3">
        <h2
          id="comments-heading"
          className="text-lg font-semibold text-ink sm:text-xl"
        >
          {isJp ? 'コメント' : 'Comments'}
          {comments.length > 0 ? (
            <span className="ml-2 text-sm font-normal text-muted">
              ({comments.length})
            </span>
          ) : null}
        </h2>
      </div>

      {submittedNotice ? (
        <div className="rounded-lg border border-up/40 bg-up/10 px-3.5 py-2.5 text-xs text-up">
          {isJp
            ? 'ありがとうございます！コメントを受け付けました。承認後に表示されます。'
            : 'Thanks! Your comment has been received and is pending approval.'}
        </div>
      ) : null}

      <CommentForm
        postId={postId}
        parentId={null}
        locale={locale}
        onSubmitted={() => setSubmittedNotice(true)}
      />

      {loading ? (
        <p className="text-xs text-muted">
          {isJp ? 'コメントを読み込み中...' : 'Loading comments...'}
        </p>
      ) : tree.length === 0 ? (
        <p className="text-xs text-muted">
          {isJp
            ? 'まだコメントはありません。最初のコメントをどうぞ。'
            : 'No comments yet. Be the first to share a thought.'}
        </p>
      ) : (
        <ul className="list-none space-y-4 p-0">
          {tree.map((node) => (
            <CommentThread
              key={node.id}
              node={node}
              depth={0}
              postId={postId}
              locale={locale}
              replyingToId={replyingToId}
              onReplyToggle={setReplyingToId}
              onSubmitted={() => setSubmittedNotice(true)}
            />
          ))}
        </ul>
      )}
    </section>
  )
}

export default BlogComments
