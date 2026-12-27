import hljs from 'highlight.js/lib/common'

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function unescapeHtml(text: string): string {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&')
}

/**
 * Enhances sanitized blog HTML for published display on the server (0 KB client JS):
 * 1. Wraps `<table>` elements in `<div class="blog-table-wrap">` for smooth mobile horizontal scrolling.
 * 2. Syntax-highlights `<pre><code class="language-...">` blocks with `highlight.js/lib/common`.
 */
export function enhancePublishedBlogHtml(sanitizedHtml: string): string {
  const withScrollableTables = sanitizedHtml
    .replace(/<table(?=\s|>)/g, '<div class="blog-table-wrap"><table')
    .replace(/<\/table>/g, '</table></div>')

  return withScrollableTables.replace(
    /<pre><code class="language-([a-z0-9-]+)">([\s\S]*?)<\/code><\/pre>/gi,
    (full, lang: string, rawCode: string) => {
      const normalizedLang = lang.toLowerCase()
      if (!hljs.getLanguage(normalizedLang)) return full
      try {
        const { value } = hljs.highlight(unescapeHtml(rawCode), {
          language: normalizedLang,
        })
        return `<pre><code class="hljs language-${escapeHtml(normalizedLang)}">${value}</code></pre>`
      } catch {
        return full
      }
    }
  )
}
