export interface GitHubRepoItem {
  name: string
  fullName: string
  description: string
  url: string
  homepageUrl: string | null
  stars: number
  forks: number
  language: string | null
  topics: string[]
  pushedAt: string | null
  isPinned: boolean
}

export interface GitHubReposPayload {
  repos: GitHubRepoItem[]
  source: 'graphql-pinned' | 'graphql-top' | 'rest-public'
}

const REPOS_QUERY = `
  query($login: String!) {
    user(login: $login) {
      pinnedItems(first: 6, types: REPOSITORY) {
        nodes {
          ... on Repository {
            name
            nameWithOwner
            description
            url
            homepageUrl
            stargazerCount
            forkCount
            pushedAt
            isArchived
            primaryLanguage {
              name
            }
            repositoryTopics(first: 4) {
              nodes {
                topic {
                  name
                }
              }
            }
          }
        }
      }
      repositories(
        first: 6
        ownerAffiliations: OWNER
        privacy: PUBLIC
        isFork: false
        orderBy: { field: STARGAZERS, direction: DESC }
      ) {
        nodes {
          name
          nameWithOwner
          description
          url
          homepageUrl
          stargazerCount
          forkCount
          pushedAt
          isArchived
          primaryLanguage {
            name
          }
          repositoryTopics(first: 4) {
            nodes {
              topic {
                name
              }
            }
          }
        }
      }
    }
  }
`

type GraphQLRepoNode = {
  name?: string
  nameWithOwner?: string
  description?: string | null
  url?: string
  homepageUrl?: string | null
  stargazerCount?: number
  forkCount?: number
  pushedAt?: string | null
  isArchived?: boolean
  primaryLanguage?: { name?: string | null } | null
  repositoryTopics?: { nodes?: { topic?: { name?: string } | null }[] } | null
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 8000
): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

function normalizeHomepage(url?: string | null): string | null {
  const trimmed = String(url ?? '').trim()
  if (!trimmed) return null
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed)) return `https://${trimmed}`
  return null
}

function mapGraphQLNode(node: GraphQLRepoNode, isPinned: boolean): GitHubRepoItem | null {
  if (!node.name || !node.url) return null
  const topics = (node.repositoryTopics?.nodes ?? [])
    .map((n) => n.topic?.name)
    .filter((t): t is string => Boolean(t))

  return {
    name: node.name,
    fullName: node.nameWithOwner || node.name,
    description: (node.description ?? '').trim(),
    url: node.url,
    homepageUrl: normalizeHomepage(node.homepageUrl),
    stars: Number(node.stargazerCount ?? 0),
    forks: Number(node.forkCount ?? 0),
    language: node.primaryLanguage?.name ?? null,
    topics,
    pushedAt: node.pushedAt ? node.pushedAt.slice(0, 10) : null,
    isPinned
  }
}

async function fetchViaGraphQL(
  username: string,
  token: string
): Promise<GitHubReposPayload | null> {
  try {
    const res = await fetchWithTimeout('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'blog.joshua2008.top'
      },
      body: JSON.stringify({ query: REPOS_QUERY, variables: { login: username } })
    })
    if (!res.ok) return null

    const payload = (await res.json()) as {
      data?: {
        user?: {
          pinnedItems?: { nodes?: (GraphQLRepoNode | null)[] }
          repositories?: { nodes?: (GraphQLRepoNode | null)[] }
        }
      }
      errors?: { message: string }[]
    }
    if (payload.errors?.length) return null

    const pinned = (payload.data?.user?.pinnedItems?.nodes ?? [])
      .filter((n): n is GraphQLRepoNode => Boolean(n && n.name))
      .map((n) => mapGraphQLNode(n, true))
      .filter((n): n is GitHubRepoItem => n !== null)

    if (pinned.length > 0) {
      return { repos: pinned, source: 'graphql-pinned' }
    }

    const topRepos = (payload.data?.user?.repositories?.nodes ?? [])
      .filter((n): n is GraphQLRepoNode => Boolean(n && n.name && !n.isArchived))
      .map((n) => mapGraphQLNode(n, false))
      .filter((n): n is GitHubRepoItem => n !== null)

    if (topRepos.length > 0) {
      return { repos: topRepos, source: 'graphql-top' }
    }
    return null
  } catch {
    return null
  }
}

async function fetchViaRestPublic(username: string): Promise<GitHubReposPayload | null> {
  try {
    const res = await fetchWithTimeout(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=pushed&per_page=18&type=owner`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': 'blog.joshua2008.top'
        }
      }
    )
    if (!res.ok) return null

    const raw = (await res.json()) as Array<{
      name?: string
      full_name?: string
      description?: string | null
      html_url?: string
      homepage?: string | null
      stargazers_count?: number
      forks_count?: number
      language?: string | null
      topics?: string[]
      pushed_at?: string | null
      fork?: boolean
      archived?: boolean
    }>
    if (!Array.isArray(raw)) return null

    const repos: GitHubRepoItem[] = raw
      .filter((r) => Boolean(r.name && r.html_url && !r.fork && !r.archived))
      .sort(
        (a, b) =>
          (b.stargazers_count ?? 0) - (a.stargazers_count ?? 0) ||
          String(b.pushed_at ?? '').localeCompare(String(a.pushed_at ?? ''))
      )
      .slice(0, 6)
      .map((r) => ({
        name: r.name!,
        fullName: r.full_name || r.name!,
        description: (r.description ?? '').trim(),
        url: r.html_url!,
        homepageUrl: normalizeHomepage(r.homepage),
        stars: Number(r.stargazers_count ?? 0),
        forks: Number(r.forks_count ?? 0),
        language: r.language ?? null,
        topics: Array.isArray(r.topics) ? r.topics.slice(0, 4) : [],
        pushedAt: r.pushed_at ? r.pushed_at.slice(0, 10) : null,
        isPinned: false
      }))

    if (repos.length === 0) return null
    return { repos, source: 'rest-public' }
  } catch {
    return null
  }
}

export async function fetchGitHubRepos(
  username = 'JoshuaChen2008'
): Promise<GitHubReposPayload | null> {
  const token = import.meta.env.GITHUB_TOKEN ?? process.env.GITHUB_TOKEN
  if (token) {
    const gql = await fetchViaGraphQL(username, token)
    if (gql) return gql
  }
  return fetchViaRestPublic(username)
}
