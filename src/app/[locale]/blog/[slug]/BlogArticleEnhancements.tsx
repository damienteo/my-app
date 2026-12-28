'use client'

import React, { useEffect } from 'react'
import { trackEvent } from '@/lib/gtag'
import type { TocItem } from '@/src/lib/blog/render'

interface BlogArticleEnhancementsProps {
  toc: TocItem[]
  locale: string
}

/**
 * Lightweight client island for published blog articles:
 * 1. Renders an automatic collapsible Table of Contents when the article has >= 2 headings.
 * 2. Attaches subtle one-click Copy buttons to all `<pre>` code blocks inside `.blog-prose`.
 */
const BlogArticleEnhancements: React.FC<BlogArticleEnhancementsProps> = ({
  toc,
  locale,
}) => {
  const isJp = locale === 'jp'

  useEffect(() => {
    const pres = Array.from(
      document.querySelectorAll<HTMLPreElement>('.blog-prose pre')
    )
    const cleanups: Array<() => void> = []

    for (const pre of pres) {
      if (pre.querySelector('.blog-copy-btn')) continue
      pre.style.position = 'relative'

      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'blog-copy-btn'
      btn.textContent = isJp ? 'コピー' : 'Copy'
      btn.setAttribute('aria-label', isJp ? 'コードをコピー' : 'Copy code')

      let timer: number | null = null
      const onClick = () => {
        const codeText =
          pre.querySelector('code')?.textContent ?? pre.textContent ?? ''
        void navigator.clipboard?.writeText(codeText).then(() => {
          trackEvent('blog_code_copy', { locale })
          btn.textContent = isJp ? 'コピー済み' : 'Copied!'
          btn.dataset.copied = 'true'
          if (timer) window.clearTimeout(timer)
          timer = window.setTimeout(() => {
            btn.textContent = isJp ? 'コピー' : 'Copy'
            delete btn.dataset.copied
          }, 1800)
        })
      }

      btn.addEventListener('click', onClick)
      pre.appendChild(btn)
      cleanups.push(() => {
        if (timer) window.clearTimeout(timer)
        btn.removeEventListener('click', onClick)
        btn.remove()
      })
    }

    return () => {
      for (const fn of cleanups) fn()
    }
  }, [isJp])

  if (toc.length < 2) return null

  return (
    <details className="mt-6 rounded-xl border border-raised bg-canvas/70 px-4 py-3 text-sm">
      <summary className="cursor-pointer select-none font-semibold text-ink">
        {isJp ? '目次' : 'On this page'}
      </summary>
      <nav aria-label={isJp ? '目次' : 'Table of contents'} className="mt-2.5">
        <ol className="space-y-1.5 text-xs">
          {toc.map((item) => (
            <li
              key={item.id}
              className={item.level === 3 ? 'pl-4 text-muted' : 'text-ink'}
            >
              <a
                href={`#${item.id}`}
                className="transition hover:text-accent-text hover:underline"
              >
                {item.text}
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </details>
  )
}

export default BlogArticleEnhancements
