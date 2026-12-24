import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'

import { noteSchema, postSchema } from './content.schemas'

const blog = defineCollection({
  loader: glob({ base: './src/content/blog', pattern: '**/*.{md,mdx}' }),
  schema: postSchema
})

const diary = defineCollection({
  loader: glob({ base: './src/content/diary', pattern: '**/*.{md,mdx}' }),
  schema: postSchema
})

const note = defineCollection({
  loader: glob({ base: './src/content/note', pattern: ['**/*.{md,mdx}', '!**/*.en.{md,mdx}'] }),
  schema: noteSchema
})

export const collections = { blog, diary, note }
