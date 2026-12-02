/**
 * Validates an optional post-login redirect target so only safe, single-origin
 * relative paths are accepted.
 */
export function sanitizeNextPath(
  nextParam: string | null | undefined,
  fallback = '/blog/editor'
): string {
  if (!nextParam) return fallback
  const trimmed = nextParam.trim()
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    /[\r\n]/.test(trimmed)
  ) {
    return fallback
  }
  return trimmed
}
