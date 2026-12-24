export type ContributionLevel = 0 | 1 | 2 | 3 | 4

export type ContributionDay = {
  date: string
  count: number
  level: ContributionLevel
}

export type GitHubContributionsPayload = {
  total: { lastYear: number } & Record<string, number>
  contributions: ContributionDay[]
  source: 'graphql' | 'public-api' | 'github-html'
}

const LEVEL_MAP: Record<string, ContributionLevel> = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4
}

const GRAPHQL_QUERY = `
  query($login: String!) {
    user(login: $login) {
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
            }
          }
        }
      }
    }
  }
`

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

async function fetchViaGraphQL(username: string, token: string): Promise<GitHubContributionsPayload | null> {
  try {
    const res = await fetchWithTimeout('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'blog.joshua2008.top'
      },
      body: JSON.stringify({ query: GRAPHQL_QUERY, variables: { login: username } })
    })
    if (!res.ok) return null

    const payload = (await res.json()) as {
      data?: {
        user?: {
          contributionsCollection?: {
            contributionCalendar?: {
              totalContributions: number
              weeks: {
                contributionDays: {
                  date: string
                  contributionCount: number
                  contributionLevel: string
                }[]
              }[]
            }
          }
        }
      }
      errors?: { message: string }[]
    }

    if (payload.errors?.length) return null
    const calendar = payload.data?.user?.contributionsCollection?.contributionCalendar
    if (!calendar) return null

    const contributions: ContributionDay[] = []
    for (const week of calendar.weeks) {
      for (const day of week.contributionDays) {
        contributions.push({
          date: day.date,
          count: day.contributionCount,
          level: LEVEL_MAP[day.contributionLevel] ?? 0
        })
      }
    }

    return {
      total: { lastYear: calendar.totalContributions },
      contributions,
      source: 'graphql'
    }
  } catch {
    return null
  }
}

async function fetchViaPublicApi(username: string): Promise<GitHubContributionsPayload | null> {
  try {
    const res = await fetchWithTimeout(
      `https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(username)}?y=last`,
      { headers: { 'User-Agent': 'blog.joshua2008.top' } }
    )
    if (!res.ok) return null

    const data = (await res.json()) as {
      total?: { lastYear?: number } & Record<string, number>
      contributions?: { date: string; count: number; level: number }[]
    }

    if (!Array.isArray(data.contributions) || data.contributions.length === 0) return null

    const contributions: ContributionDay[] = data.contributions.map((c) => ({
      date: c.date,
      count: Number(c.count) || 0,
      level: Math.max(0, Math.min(4, Number(c.level) || 0)) as ContributionLevel
    }))

    const computedTotal =
      typeof data.total?.lastYear === 'number'
        ? data.total.lastYear
        : contributions.reduce((sum, c) => sum + c.count, 0)

    return {
      total: { ...(data.total ?? {}), lastYear: computedTotal },
      contributions,
      source: 'public-api'
    }
  } catch {
    return null
  }
}

async function fetchViaGitHubHtml(username: string): Promise<GitHubContributionsPayload | null> {
  try {
    const res = await fetchWithTimeout(
      `https://github.com/users/${encodeURIComponent(username)}/contributions`,
      {
        headers: {
          'User-Agent': 'blog.joshua2008.top',
          Accept: 'text/html'
        }
      }
    )
    if (!res.ok) return null
    const html = await res.text()

    const countById = new Map<string, number>()
    const tooltipRe = /<tool-tip[^>]*\bfor="([^"]+)"[^>]*>([^<]+)<\/tool-tip>/g
    let tipMatch: RegExpExecArray | null
    while ((tipMatch = tooltipRe.exec(html)) !== null) {
      const id = tipMatch[1]
      const text = tipMatch[2].trim()
      const numMatch = text.match(/^([\d,]+)\s+contribution/i)
      countById.set(id, numMatch ? parseInt(numMatch[1].replace(/,/g, ''), 10) : 0)
    }

    const dayMap = new Map<string, ContributionDay>()
    const tdRe = /<td\b([^>]*\bdata-date="(\d{4}-\d{2}-\d{2})"[^>]*)>/g
    let tdMatch: RegExpExecArray | null
    while ((tdMatch = tdRe.exec(html)) !== null) {
      const attrs = tdMatch[1]
      const date = tdMatch[2]
      const levelMatch = attrs.match(/\bdata-level="([0-4])"/)
      const idMatch = attrs.match(/\bid="([^"]+)"/)
      const level = (levelMatch ? parseInt(levelMatch[1], 10) : 0) as ContributionLevel
      const count = idMatch ? (countById.get(idMatch[1]) ?? 0) : 0
      dayMap.set(date, { date, count, level })
    }

    if (dayMap.size === 0) return null
    const contributions = Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date))
    const total = contributions.reduce((sum, d) => sum + d.count, 0)

    return {
      total: { lastYear: total },
      contributions,
      source: 'github-html'
    }
  } catch {
    return null
  }
}

export async function fetchGitHubContributions(
  username = 'JoshuaChen2008'
): Promise<GitHubContributionsPayload | null> {
  const token = import.meta.env.GITHUB_TOKEN ?? process.env.GITHUB_TOKEN
  if (token) {
    const gql = await fetchViaGraphQL(username, token)
    if (gql) return gql
  }

  const pub = await fetchViaPublicApi(username)
  if (pub) return pub

  return fetchViaGitHubHtml(username)
}
