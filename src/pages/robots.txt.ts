import type { APIRoute } from 'astro'
import siteConfig from '@/site.config'

const robotsTxt = `User-agent: *
Allow: /

Sitemap: ${new URL('sitemap-index.xml', siteConfig.siteUrl).href}
`

export const GET: APIRoute = () =>
  new Response(robotsTxt, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  })
