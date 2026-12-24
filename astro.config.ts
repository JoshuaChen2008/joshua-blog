import { rehypeHeadingIds } from '@astrojs/markdown-remark'
import mdx from '@astrojs/mdx'
import sitemap from '@astrojs/sitemap'
import vercel from '@astrojs/vercel'
import { defineConfig } from 'astro/config'
import rehypeKatex from 'rehype-katex'
import remarkMath from 'remark-math'

import rehypeAutolinkHeadings from './src/plugins/rehype-auto-link-headings.ts'
import rehypeTableWrap from './src/plugins/rehype-table-wrap.ts'
import remarkObsidian from './src/plugins/remark-obsidian.ts'
import remarkReadingTime from './src/plugins/remark-reading-time.ts'
import {
  addCollapse,
  addCopyButton,
  addLanguage,
  addTitle,
  updateStyle
} from './src/plugins/shiki-custom-transformers.ts'
import {
  transformerNotationDiff,
  transformerNotationHighlight,
  transformerRemoveNotationEscape
} from './src/plugins/shiki-official/transformers.ts'

export default defineConfig({
  site: 'https://blog.joshua2008.top',
  trailingSlash: 'never',
  server: {
    host: true,
    port: process.env.PORT ? Number(process.env.PORT) : 4321
  },
  prefetch: {
    defaultStrategy: 'viewport'
  },
  adapter: vercel({ imageService: true }),
  output: 'static',
  redirects: {
    '/docs': '/note'
  },
  image: {
    responsiveStyles: true,
    service: { entrypoint: 'astro/assets/services/sharp' },
    remotePatterns: [{ protocol: 'https' }]
  },
  markdown: {
    remarkPlugins: [remarkObsidian, remarkMath, remarkReadingTime],
    rehypePlugins: [
      [rehypeKatex, {}],
      rehypeHeadingIds,
      [
        rehypeAutolinkHeadings,
        {
          behavior: 'append',
          properties: { className: ['anchor'], ariaHidden: 'true', tabIndex: -1 },
          content: []
        }
      ],
      rehypeTableWrap
    ],
    shikiConfig: {
      themes: {
        light: 'github-light',
        dark: 'github-dark'
      },
      transformers: [
        // @ts-ignore shiki version mismatch across nested deps
        transformerNotationDiff(),
        // @ts-ignore shiki version mismatch across nested deps
        transformerNotationHighlight(),
        // @ts-ignore shiki version mismatch across nested deps
        transformerRemoveNotationEscape(),
        // @ts-ignore shiki version mismatch across nested deps
        updateStyle(),
        // @ts-ignore shiki version mismatch across nested deps
        addTitle(),
        // @ts-ignore shiki version mismatch across nested deps
        addLanguage(),
        // @ts-ignore shiki version mismatch across nested deps
        addCopyButton(2000),
        // @ts-ignore shiki version mismatch across nested deps
        addCollapse(18)
      ]
    }
  },
  integrations: [mdx(), sitemap()]
})
