import { existsSync, readdirSync, statSync } from 'node:fs'
import { basename, dirname, extname, join, relative, resolve } from 'node:path'

import GithubSlugger from 'github-slugger'
import type { BlockContent, Blockquote, Image, Paragraph, PhrasingContent, Root, Text } from 'mdast'
import { visit } from 'unist-util-visit'

const CALLOUT_RE = /^\[!([a-zA-Z0-9_-]+)\]([+-])?(?:[ \t]+([^\n]*))?(?:\n([\s\S]*))?$/
const WIKI_TOKEN_RE = /(!?\[\[[^[\]\n]+\]\])/g
const NOTE_ROOT = resolve(process.cwd(), 'src/content/note')

const CALLOUT_LABELS: Record<string, string> = {
  note: 'Note',
  abstract: 'Abstract',
  summary: 'Summary',
  info: 'Info',
  tip: 'Tip',
  hint: 'Hint',
  important: 'Important',
  warning: 'Warning',
  caution: 'Caution',
  danger: 'Danger',
  example: 'Example',
  quote: 'Quote',
  question: 'Question',
  todo: 'Todo',
  success: 'Success',
  bug: 'Bug'
}

let cachedNoteMap: Map<string, string> | null = null

function getNoteIndex(): Map<string, string> {
  if (cachedNoteMap) return cachedNoteMap
  const map = new Map<string, string>()
  if (!existsSync(NOTE_ROOT)) {
    cachedNoteMap = map
    return map
  }

  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry)
      const st = statSync(full)
      if (st.isDirectory()) {
        walk(full)
      } else if (/\.(md|mdx)$/i.test(entry)) {
        const rel = relative(NOTE_ROOT, full).replace(/\\/g, '/')
        const noExt = rel.replace(/\.(md|mdx)$/i, '')
        // Astro glob loader normalizes id to lowercase without trailing /index
        const id = noExt.replace(/\/index$/i, '').toLowerCase()
        const stem = basename(noExt).toLowerCase()
        const folderName = basename(dirname(full)).toLowerCase()
        map.set(noExt.toLowerCase(), id)
        map.set(id, id)
        if (!map.has(stem)) map.set(stem, id)
        if (stem === 'index' && !map.has(folderName)) map.set(folderName, id)
      }
    }
  }
  try {
    walk(NOTE_ROOT)
  } catch {
    // Ignore scan failure
  }
  cachedNoteMap = map
  return map
}

function resolveNoteUrl(rawTarget: string): string | null {
  const cleaned = rawTarget.replace(/\\/g, '/').replace(/^\/+/, '').replace(/\.(md|mdx)$/i, '')
  if (!cleaned) return null
  const map = getNoteIndex()
  const direct = map.get(cleaned.toLowerCase())
  if (direct) return `/note/${direct}`
  const stem = basename(cleaned).toLowerCase()
  const byStem = map.get(stem)
  if (byStem) return `/note/${byStem}`
  return null
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function slugifyHeading(headingText: string): string {
  const slugger = new GithubSlugger()
  return slugger.slug(headingText.trim())
}

function transformCallouts(tree: Root) {
  visit(tree, 'blockquote', (node: Blockquote, index, parent) => {
    if (!parent || typeof index !== 'number') return
    const first = node.children[0]
    if (!first || first.type !== 'paragraph') return
    const firstChild = first.children[0]
    if (!firstChild || firstChild.type !== 'text') return

    const match = firstChild.value.match(CALLOUT_RE)
    if (!match) return

    const rawType = match[1].toLowerCase()
    const foldSign = match[2]
    const customTitle = match[3]?.trim()
    const remainder = match[4] ?? ''
    const titleText = customTitle || CALLOUT_LABELS[rawType] || rawType.toUpperCase()

    const bodyChildren: BlockContent[] = []
    const restInline: PhrasingContent[] = []
    if (remainder.length > 0) {
      restInline.push({ type: 'text', value: remainder })
    }
    if (first.children.length > 1) {
      restInline.push(...first.children.slice(1))
    }
    if (restInline.length > 0) {
      bodyChildren.push({ type: 'paragraph', children: restInline })
    }
    for (let i = 1; i < node.children.length; i++) {
      const child = node.children[i]
      if (child.type !== 'definition') {
        bodyChildren.push(child as BlockContent)
      }
    }

    const isCollapsible = foldSign === '-' || foldSign === '+'
    const titleNode: Paragraph = {
      type: 'paragraph',
      data: {
        hName: isCollapsible ? 'summary' : 'p',
        hProperties: { className: ['callout-title'] }
      },
      children: [{ type: 'text', value: titleText }]
    }

    const bodyWrapper = {
      type: 'blockquote',
      data: {
        hName: 'div',
        hProperties: { className: ['callout-body'] }
      },
      children: bodyChildren
    }

    const wrapperProps: Record<string, unknown> = {
      className: ['callout', `callout-${rawType}`],
      'data-callout': rawType
    }
    if (isCollapsible && foldSign === '+') {
      wrapperProps.open = true
    }

    const asideNode = {
      type: 'blockquote',
      data: {
        hName: isCollapsible ? 'details' : 'aside',
        hProperties: wrapperProps
      },
      children: [titleNode, bodyWrapper]
    }

    parent.children.splice(index, 1, asideNode as unknown as BlockContent)
  })
}

function transformWikilinks(tree: Root, filePath?: string) {
  const fileDir = filePath ? dirname(filePath) : null

  visit(tree, 'text', (node: Text, index, parent) => {
    if (!parent || typeof index !== 'number') return
    if (!node.value.includes('[[')) return

    const parts = node.value.split(WIKI_TOKEN_RE)
    if (parts.length <= 1) return

    const replacements: PhrasingContent[] = []
    for (const part of parts) {
      if (!part) continue
      if (part.startsWith('![[') && part.endsWith(']]')) {
        const inner = part.slice(3, -2).trim()
        const [rawFile, rawAlt] = inner.split('|')
        const fileName = (rawFile || inner).trim()
        const alt = (rawAlt || basename(fileName, extname(fileName))).trim()
        const isImg = /\.(png|jpe?g|webp|gif|svg|avif)$/i.test(fileName)

        if (isImg && fileDir && existsSync(join(fileDir, fileName))) {
          const imgNode: Image = {
            type: 'image',
            url: fileName.startsWith('./') || fileName.startsWith('../') ? fileName : `./${fileName}`,
            alt
          }
          replacements.push(imgNode)
        } else {
          replacements.push({
            type: 'html',
            value: `<span class="missing-embed">图片待补 · ${escapeHtml(fileName)}</span>`
          })
        }
      } else if (part.startsWith('[[') && part.endsWith(']]')) {
        const inner = part.slice(2, -2).trim()
        const [rawTarget, rawAlias] = inner.split('|')
        const target = (rawTarget || '').trim()
        const alias = rawAlias?.trim()

        if (target.startsWith('#')) {
          const heading = target.slice(1).trim()
          const label = alias || heading
          const slug = slugifyHeading(heading)
          replacements.push({
            type: 'html',
            value: `<a class="wikilink wikilink--anchor" href="#${escapeHtml(slug)}">${escapeHtml(label)}</a>`
          })
        } else {
          const hashIdx = target.indexOf('#')
          const notePart = hashIdx === -1 ? target : target.slice(0, hashIdx).trim()
          const headingPart = hashIdx === -1 ? '' : target.slice(hashIdx + 1).trim()
          const resolvedNote = resolveNoteUrl(notePart)
          const label = alias || (headingPart ? `${basename(notePart)} · ${headingPart}` : basename(notePart))

          if (resolvedNote) {
            const href = headingPart
              ? `${resolvedNote}#${slugifyHeading(headingPart)}`
              : resolvedNote
            replacements.push({
              type: 'html',
              value: `<a class="wikilink wikilink--note" href="${escapeHtml(href)}">${escapeHtml(label)}</a>`
            })
          } else {
            replacements.push({
              type: 'html',
              value: `<span class="wikilink">${escapeHtml(label)}</span>`
            })
          }
        }
      } else {
        replacements.push({ type: 'text', value: part })
      }
    }

    parent.children.splice(index, 1, ...replacements)
    return index + replacements.length
  })
}

export default function remarkObsidian() {
  return function transformer(tree: Root, file?: { path?: string; history?: string[] }) {
    const filePath = file?.path ?? file?.history?.[0]
    transformCallouts(tree)
    transformWikilinks(tree, filePath)
  }
}
