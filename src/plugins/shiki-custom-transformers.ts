import type { Element, ElementContent, Properties } from 'hast'
import type { ShikiTransformer } from 'shiki'

function el(
  tagName: string,
  properties: Properties = {},
  children: ElementContent[] = []
): Element {
  return { type: 'element', tagName, properties, children }
}

function appendClasses(node: Element, ...extra: string[]) {
  const props = (node.properties ??= {})
  const list: string[] = []
  const rawClassName: unknown = props.className
  if (Array.isArray(rawClassName)) {
    list.push(...rawClassName.map(String))
  } else if (typeof rawClassName === 'string') {
    list.push(...rawClassName.split(/\s+/).filter(Boolean))
  }
  const rawClass: unknown = props.class
  if (typeof rawClass === 'string') {
    list.push(...rawClass.split(/\s+/).filter(Boolean))
    delete props.class
  }
  for (const cls of extra) {
    if (cls && !list.includes(cls)) list.push(cls)
  }
  props.className = list
}

function parseMetaString(str = '') {
  return Object.fromEntries(
    str.split(' ').reduce(
      (acc: [string, string | true][], cur) => {
        const matched = cur.match(/(.+)?=("(.+)"|'(.+)')$/)
        if (matched === null) return acc
        const key = matched[1]
        const value = matched[3] || matched[4] || true
        acc.push([key, value])
        return acc
      },
      [] as [string, string | true][]
    )
  )
}

export const updateStyle = (): ShikiTransformer => ({
  name: 'shiki-transformer-update-style',
  pre(node) {
    // Move scroll & keyboard focus onto the inner <pre>; keep outer .code-frame overflow: hidden
    const container = el('pre', { tabIndex: 0 }, node.children)
    node.children = [container]
    node.tagName = 'div'

    const props = { ...(node.properties ?? {}) }
    delete props.tabindex
    delete props.tabIndex
    if (typeof props.style === 'string') {
      const cleanedStyle = props.style
        .split(';')
        .map((s) => s.trim())
        .filter((s) => s && !/^overflow(-x|-y)?\s*:/i.test(s))
        .join('; ')
      if (cleanedStyle) props.style = cleanedStyle
      else delete props.style
    }
    node.properties = props
    appendClasses(node, 'code-frame')
  }
})

export const addTitle = (): ShikiTransformer => ({
  name: 'shiki-transformer-add-title',
  pre(node) {
    const rawMeta = this.options.meta?.__raw
    if (!rawMeta) return
    const meta = parseMetaString(rawMeta)
    if (!meta.title) return

    node.children.unshift(
      el('div', { className: ['code-block-title'] }, [
        { type: 'text', value: String(meta.title) }
      ])
    )
  }
})

export const addLanguage = (): ShikiTransformer => ({
  name: 'shiki-transformer-add-language',
  pre(node) {
    if (!this.options.lang) return
    node.children.push(
      el('span', { className: ['language'] }, [{ type: 'text', value: this.options.lang }])
    )
  }
})

export const addCopyButton = (timeout = 2000): ShikiTransformer => ({
  name: 'shiki-transformer-copy-button',
  pre(node) {
    node.children.push(
      el(
        'button',
        {
          type: 'button',
          className: ['copy'],
          'aria-label': 'Copy code',
          'data-code': this.source,
          'data-timeout': String(timeout)
        },
        [
          el('span', { className: ['copy-ready'] }, [{ type: 'text', value: 'copy' }]),
          el('span', { className: ['copy-done'] }, [{ type: 'text', value: 'copied' }])
        ]
      )
    )
  }
})

export const addCollapse = (displayLineCount = 18): ShikiTransformer => ({
  name: 'shiki-transformer-add-collapse',
  pre(node) {
    if (this.lines.length <= displayLineCount) return
    appendClasses(node, 'collapsed')
    node.children.push(
      el(
        'button',
        {
          type: 'button',
          className: ['collapse-toggle'],
          'aria-label': 'Toggle code block height'
        },
        [
          el('span', { className: ['collapse-expand'] }, [{ type: 'text', value: '展开代码 ↓' }]),
          el('span', { className: ['collapse-shrink'] }, [{ type: 'text', value: '收起代码 ↑' }])
        ]
      )
    )
  }
})
