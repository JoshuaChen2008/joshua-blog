import type { APIRoute } from 'astro'

import { fetchGitHubContributions } from '@/lib/github-contributions'

// SSR endpoint — keeps GITHUB_TOKEN server-side and falls back cleanly to public contributions
export const prerender = false

export const GET: APIRoute = async ({ url }) => {
  const username = (url.searchParams.get('username') ?? 'JoshuaChen2008').trim() || 'JoshuaChen2008'

  const data = await fetchGitHubContributions(username)
  if (!data) {
    return new Response(JSON.stringify({ error: 'Unable to fetch GitHub contributions' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    })
  }

  return new Response(
    JSON.stringify({
      total: data.total,
      contributions: data.contributions
    }),
    {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600'
      }
    }
  )
}
