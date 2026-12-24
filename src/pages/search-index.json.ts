import type { APIRoute } from 'astro'

import {
  COLLECTION_LABELS,
  formatDate,
  getAllContent,
  getEntryPublishDate,
  getEntryUrl,
  stripMarkdown
} from '@/lib/posts'

export const GET: APIRoute = async () => {
  const all = await getAllContent()

  const payload = all.map((entry) => {
    const plain = stripMarkdown(entry.body ?? '')
    return {
      title: entry.data.title,
      description: entry.data.description ?? '',
      collection: COLLECTION_LABELS[entry.collection],
      date: formatDate(getEntryPublishDate(entry)),
      tags: entry.data.tags,
      url: getEntryUrl(entry),
      excerpt: plain.slice(0, 180),
      body: plain
    }
  })

  return new Response(JSON.stringify(payload), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  })
}
