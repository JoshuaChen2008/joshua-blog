import type { Root } from 'mdast'
import { visit } from 'unist-util-visit'

const CJK_RE = /[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g
const LATIN_WORD_RE = /[A-Za-z0-9_]+(?:[-'][A-Za-z0-9_]+)*/g

export default function remarkReadingTime() {
  return function transformer(tree: Root, file: { data?: Record<string, unknown> }) {
    let cjkCount = 0
    let latinCount = 0

    visit(tree, (node) => {
      if (node.type === 'text' || node.type === 'inlineCode' || node.type === 'code') {
        const value = 'value' in node && typeof node.value === 'string' ? node.value : ''
        if (!value) return
        const cjkMatches = value.match(CJK_RE)
        if (cjkMatches) cjkCount += cjkMatches.length
        const withoutCjk = value.replace(CJK_RE, ' ')
        const latinMatches = withoutCjk.match(LATIN_WORD_RE)
        if (latinMatches) latinCount += latinMatches.length
      }
    })

    const totalWords = cjkCount + latinCount
    const minutes = Math.max(1, Math.ceil(cjkCount / 360 + latinCount / 220))

    if (!file.data) file.data = {}
    const astro = (file.data.astro ?? {}) as Record<string, unknown>
    const frontmatter = (astro.frontmatter ?? {}) as Record<string, unknown>
    frontmatter.minutesRead = `${minutes} 分钟阅读`
    frontmatter.words = totalWords
    astro.frontmatter = frontmatter
    file.data.astro = astro
  }
}
