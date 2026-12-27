import type { BlogComment, BlogCommentNode } from './types'

export const MAX_COMMENT_AUTHOR_LEN = 80
export const MAX_COMMENT_BODY_LEN = 2000

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value.trim())
}

export function validateCommentInput(input: {
  authorName?: unknown
  body?: unknown
}):
  | { ok: true; authorName: string; body: string }
  | { ok: false; error: string } {
  const authorName =
    typeof input.authorName === 'string' ? input.authorName.trim() : ''
  const body = typeof input.body === 'string' ? input.body.trim() : ''

  if (!authorName || authorName.length > MAX_COMMENT_AUTHOR_LEN) {
    return {
      ok: false,
      error: `Name must be between 1 and ${MAX_COMMENT_AUTHOR_LEN} characters.`,
    }
  }
  if (!body || body.length > MAX_COMMENT_BODY_LEN) {
    return {
      ok: false,
      error: `Comment must be between 1 and ${MAX_COMMENT_BODY_LEN} characters.`,
    }
  }

  return { ok: true, authorName, body }
}

/**
 * Organizes a flat list of comments (ordered by `created_at ASC`) into nested
 * reply chains. If a reply's parent is missing (e.g. deleted or unapproved),
 * it safely promotes to top-level so no approved comment is ever dropped.
 */
export function buildCommentTree(comments: BlogComment[]): BlogCommentNode[] {
  const byId = new Map<string, BlogCommentNode>()
  const roots: BlogCommentNode[] = []

  for (const comment of comments) {
    byId.set(comment.id, { ...comment, replies: [] })
  }

  for (const comment of comments) {
    const node = byId.get(comment.id)
    if (!node) continue
    if (comment.parent_id && byId.has(comment.parent_id)) {
      byId.get(comment.parent_id)!.replies.push(node)
    } else {
      roots.push(node)
    }
  }

  return roots
}
