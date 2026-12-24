import type { APIRoute } from 'astro'

import { fetchGitHubRepos } from '@/lib/github-repos'

// SSR endpoint — mirrors GitHub profile pinned repositories + live stars/forks
export const prerender = false

export const GET: APIRoute = async ({ url }) => {
  const username = (url.searchParams.get('username') ?? 'JoshuaChen2008').trim() || 'JoshuaChen2008'

  const data = await fetchGitHubRepos(username)
  if (!data) {
    return new Response(JSON.stringify({ error: 'Unable to fetch GitHub repositories' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    })
  }

  return new Response(JSON.stringify(data), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=3600'
    }
  })
}
