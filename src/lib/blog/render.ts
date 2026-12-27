import hljs from 'highlight.js/lib/common'

export interface TocItem {
  id: string
  text: string
  level: 2 | 3
}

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

function headingSlug(rawText: string, seen: Map<string, number>): string {
  const base =
    rawText
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .trim()
      .replace(/\s+/g, '-')
      .slice(0, 60) || 'section'
  const count = seen.get(base) ?? 0
  seen.set(base, count + 1)
  return count === 0 ? base : `${base}-${count + 1}`
}

/**
 * Enhances sanitized blog HTML for published display on the server (0 KB client JS):
 * 1. Assigns unique `id`s to `<h2>`/`<h3>` headings and extracts Table of Contents items.
 * 2. Wraps `<table>` elements in `<div class="blog-table-wrap">` for smooth mobile scrolling.
 * 3. Syntax-highlights `<pre><code class="language-...">` blocks with `highlight.js/lib/common`.
 * 4. Numbers `<sup data-footnote="...">` inline refs into `[1]`, `[2]` links and appends a
 *    `<section class="blog-footnotes">` list at the bottom with `↩` back-links.
 */
export function extractTocAndEnhanceBlogHtml(sanitizedHtml: string): {
  html: string
  toc: TocItem[]
} {
  const toc: TocItem[] = []
  const seenHeadingIds = new Map<string, number>()

  // 1. Auto-assign heading IDs & collect TOC entries
  let html = sanitizedHtml.replace(
    /<h([23])([^>]*)>([\s\S]*?)<\/h\1>/gi,
    (_full, levelStr: string, attrs: string, innerHtml: string) => {
      const level = Number(levelStr) as 2 | 3
      const text = unescapeHtml(innerHtml.replace(/<[^>]+>/g, '')).trim()
      if (!text) return `<h${level}${attrs}>${innerHtml}</h${level}>`
      const id = headingSlug(text, seenHeadingIds)
      toc.push({ id, text, level })
      const cleanedAttrs = attrs.replace(/\s+id="[^"]*"/gi, '')
      return `<h${level}${cleanedAttrs} id="${escapeHtml(id)}">${innerHtml}</h${level}>`
    }
  )

  // 2. Wrap tables for responsive horizontal scrolling
  html = html
    .replace(/<table(?=\s|>)/g, '<div class="blog-table-wrap"><table')
    .replace(/<\/table>/g, '</table></div>')

  // 3. Server-side syntax highlighting
  html = html.replace(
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

  // 4. Number inline footnotes & build bottom footnotes section
  const footnotes: string[] = []
  html = html.replace(
    /<sup\b([^>]*)\bdata-footnote="([^"]*)"([^>]*)>[\s\S]*?<\/sup>/gi,
    (_full, _before: string, noteEncoded: string) => {
      const noteText = unescapeHtml(noteEncoded).trim()
      if (!noteText) return ''
      const num = footnotes.length + 1
      footnotes.push(noteText)
      return `<sup id="fnref-${num}" class="blog-footnote-ref"><a href="#fn-${num}" title="${escapeHtml(noteText)}">[${num}]</a></sup>`
    }
  )

  if (footnotes.length > 0) {
    const items = footnotes
      .map(
        (note, idx) =>
          `<li id="fn-${idx + 1}">${escapeHtml(note)} <a href="#fnref-${idx + 1}" class="blog-footnote-back" aria-label="Back to reference">↩</a></li>`
      )
      .join('')
    html += `<section class="blog-footnotes"><ol>${items}</ol></section>`
  }

  return { html, toc }
}

export function enhancePublishedBlogHtml(sanitizedHtml: string): string {
  return extractTocAndEnhanceBlogHtml(sanitizedHtml).html
}
