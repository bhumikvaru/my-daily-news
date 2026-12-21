import {defineCollection, z} from 'astro:content';
import {glob} from 'astro/loaders';

const editions = defineCollection({
    loader: glob({pattern: '*.json', base: './src/content/editions'}),
    schema: z.object({
        date: z.string(),
        stories: z.array(z.object({
            title: z.string(),
            url: z.string(),
            why_read: z.string(),
        })),
    }),
});

export const collections = {editions};