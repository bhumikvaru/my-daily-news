import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const editions = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/editions' }),
  schema: z.object({
    date: z.string(),
    stories: z.array(z.object({
      title: z.string(),
      url: z.string(),
      why_read: z.string(),
      section: z.string().optional(),
      points: z.number().optional(),
      rank: z.number().optional(),
      comments: z.string().optional(),
      summary: z.string().optional(),
      image: z.string().optional(),
      usefulness: z.number().optional(),
      relevance: z.number().optional(),
      reason: z.string().optional(),
      pick: z.number().optional(),
    })),
  }),
});

export const collections = { editions };
