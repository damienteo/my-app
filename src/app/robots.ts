import type { MetadataRoute } from 'next'

import { SITE_URL } from '../lib/seo'

const AI_BOTS = [
  'GPTBot',
  'ChatGPT-User',
  'CCBot',
  'Bytespider',
  'ClaudeBot',
  'anthropic-ai',
]

const SEO_SCRAPER_BOTS = [
  'AhrefsBot',
  'SemrushBot',
  'DotBot',
  'MJ12bot',
  'PetalBot',
  'BLEXBot',
  'DataForSeoBot',
]

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/api/',
          '/*/blog/editor',
          '/*/blog/login',
          '/*/transcribe',
          '/*/transcribe/login',
        ],
      },
      {
        // Direct AI crawlers to the lightweight /llms.txt summary instead of full-site scraping.
        userAgent: AI_BOTS,
        allow: '/llms.txt',
        disallow: '/',
      },
      {
        userAgent: SEO_SCRAPER_BOTS,
        disallow: '/',
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
