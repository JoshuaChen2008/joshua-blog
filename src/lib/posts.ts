import { getCollection, type CollectionEntry } from 'astro:content'

export type BlogEntry = CollectionEntry<'blog'>
export type DiaryEntry = CollectionEntry<'diary'>
export type NoteEntry = CollectionEntry<'note'>
export type AnyEntry = BlogEntry | DiaryEntry | NoteEntry

export const NOTE_STATUS_LABELS: Record<NoteEntry['data']['status'], string> = {
  'in-progress': '整理中',
  incomplete: '待补充',
  ready: '已完成',
  archived: '已归档'
}

export const NOTE_TYPE_LABELS: Record<NoteEntry['data']['type'], string> = {
  note: '笔记',
  snippet: '片段',
  draft: '草稿',
  idea: '想法',
  research: '调研',
  reference: '参考'
}

export const COLLECTION_LABELS: Record<AnyEntry['collection'], string> = {
  blog: 'Blog',
  diary: 'Diary',
  note: 'Note'
}

export function getEntryPublishDate(entry: AnyEntry): Date {
  if (entry.collection === 'note') {
    return entry.data.date
  }
  return entry.data.publishDate
}

export function getEntryUrl(entry: AnyEntry): string {
  return `/${entry.collection}/${entry.id}`
}

export function formatDate(date: Date | string): string {
  const d = date instanceof Date ? date : new Date(date)
  if (Number.isNaN(d.getTime())) return String(date)
  return d.toISOString().slice(0, 10)
}

export function sortEntriesByDate<T extends AnyEntry>(entries: T[]): T[] {
  return [...entries].sort(
    (a, b) => getEntryPublishDate(b).getTime() - getEntryPublishDate(a).getTime()
  )
}

function filterDrafts<T extends AnyEntry>(entries: T[]): T[] {
  return entries.filter((entry) => (import.meta.env.PROD ? !entry.data.draft : true))
}

export async function getAllBlogPosts(): Promise<BlogEntry[]> {
  return sortEntriesByDate(filterDrafts(await getCollection('blog')))
}

export async function getAllDiaryPosts(): Promise<DiaryEntry[]> {
  return sortEntriesByDate(filterDrafts(await getCollection('diary')))
}

export async function getAllNotes(): Promise<NoteEntry[]> {
  return sortEntriesByDate(filterDrafts(await getCollection('note')))
}

export async function getAllWriting(): Promise<(BlogEntry | DiaryEntry)[]> {
  const [blogs, diaries] = await Promise.all([getAllBlogPosts(), getAllDiaryPosts()])
  return sortEntriesByDate([...blogs, ...diaries])
}

export async function getAllContent(): Promise<AnyEntry[]> {
  const [blogs, diaries, notes] = await Promise.all([
    getAllBlogPosts(),
    getAllDiaryPosts(),
    getAllNotes()
  ])
  return sortEntriesByDate([...blogs, ...diaries, ...notes])
}

export function getTagCounts(entries: AnyEntry[]): [string, number][] {
  const map = new Map<string, number>()
  for (const entry of entries) {
    for (const tag of entry.data.tags) {
      map.set(tag, (map.get(tag) ?? 0) + 1)
    }
  }
  return Array.from(map.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
}

export function groupByYear<T extends AnyEntry>(entries: T[]): [number, T[]][] {
  const map = new Map<number, T[]>()
  for (const entry of sortEntriesByDate(entries)) {
    const year = getEntryPublishDate(entry).getUTCFullYear()
    const bucket = map.get(year)
    if (bucket) {
      bucket.push(entry)
    } else {
      map.set(year, [entry])
    }
  }
  return Array.from(map.entries()).sort((a, b) => b[0] - a[0])
}

export function stripMarkdown(source = ''): string {
  return source
    .replace(/```[^\n]*\n([\s\S]*?)```/g, ' $1 ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[\[[^\]]*\]\]/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target, alias) =>
      String(alias || target).replace(/^#/, '')
    )
    .replace(/^>+\s*\[![^\]]+\][+-]?/gm, ' ')
    .replace(/[#>*_~|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
