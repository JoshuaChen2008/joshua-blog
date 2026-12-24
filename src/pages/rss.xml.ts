import rss from '@astrojs/rss'
import type { APIContext } from 'astro'

import { getAllWriting, getEntryPublishDate, getEntryUrl } from '@/lib/posts'
import siteConfig from '@/site.config'

export async function GET(context: APIContext) {
  const posts = await getAllWriting()

  return rss({
    title: siteConfig.siteTitle,
    description: siteConfig.description,
    site: context.site ?? siteConfig.siteUrl,
    trailingSlash: false,
    stylesheet: '/scripts/pretty-feed-v3.xsl',
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: getEntryPublishDate(post),
      link: getEntryUrl(post),
      categories: post.data.tags
    }))
  })
}
