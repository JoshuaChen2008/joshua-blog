import type { Element, Root } from 'hast'
import { visit } from 'unist-util-visit'

export default function rehypeTableWrap() {
  return function transformer(tree: Root) {
    visit(tree, 'element', (node: Element, index, parent) => {
      if (node.tagName === 'table' && parent && typeof index === 'number') {
        const parentClasses =
          parent.type === 'element' && Array.isArray(parent.properties?.className)
            ? parent.properties.className
            : []
        if (!parentClasses.includes('table-wrap')) {
          const wrapper: Element = {
            type: 'element',
            tagName: 'div',
            properties: { className: ['table-wrap'] },
            children: [node]
          }
          parent.children[index] = wrapper
          return index + 1
        }
      }

      if (node.tagName === 'a' && typeof node.properties?.href === 'string') {
        const href = node.properties.href
        if (/^https?:\/\//i.test(href) && !href.startsWith('https://blog.joshua2008.top')) {
          node.properties.target = '_blank'
          node.properties.rel = ['noopener', 'noreferrer']
        }
      }
    })
  }
}
