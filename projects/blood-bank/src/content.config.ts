import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { CATEGORIES, STATUSES } from "./lib/catalog.ts";

const entries = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/entries" }),
  schema: z.object({
    title: z.string().min(1),
    specimen: z.string().regex(/^BB-\d{3}$/),
    creator: z.string().min(1),
    creatorUrl: z.url(),
    repo: z.url(),
    demo: z.url().optional(),
    xPost: z.url().optional(),
    media: z.url().optional(),
    mediaAlt: z.string().optional(),
    category: z.enum(CATEGORIES),
    status: z.enum(STATUSES),
    featured: z.boolean().default(false),
    addedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    bloodVersion: z.string().optional(),
    metric: z.string().optional(),
    summary: z.string().min(10),
    demonstrates: z.string().min(20),
    tags: z.array(z.string().min(1)).min(1),
  }),
});

export const collections = { entries };
