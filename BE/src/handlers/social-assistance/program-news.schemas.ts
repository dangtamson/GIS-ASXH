import { z } from "zod";

export const SOCIAL_ASSISTANCE_PROGRAM_NEWS_FILE_ENTITY_TYPE = "social_assistance_program_news";
export const SOCIAL_ASSISTANCE_PROGRAM_NEWS_STATUSES = ["DRAFT", "PUBLISHED"] as const;

const programNewsBaseSchema = z.object({
    programId: z.uuid(),
    title: z.string().trim().min(2).max(255),
    summary: z.string().trim().max(1000).nullable().optional(),
    content: z.string().trim().min(1).max(20000),
    publishedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    locationText: z.string().trim().max(255).nullable().optional(),
    status: z.enum(SOCIAL_ASSISTANCE_PROGRAM_NEWS_STATUSES),
    isPinned: z.boolean()
});

export const programNewsCreateSchema = programNewsBaseSchema.extend({
    status: z.enum(SOCIAL_ASSISTANCE_PROGRAM_NEWS_STATUSES).default("PUBLISHED"),
    isPinned: z.boolean().default(false)
});

export const programNewsUpdateSchema = programNewsBaseSchema
    .omit({ programId: true })
    .extend({
        programId: z.uuid().optional()
    })
    .partial()
    .refine((value) => Object.keys(value).length > 0, {
        message: "At least one field is required"
    });

export const programNewsIdParamSchema = z.object({
    id: z.uuid()
});

export const programNewsListQuerySchema = z.object({
    programId: z.uuid().optional(),
    status: z.enum(SOCIAL_ASSISTANCE_PROGRAM_NEWS_STATUSES).optional(),
    search: z.string().trim().max(120).optional()
});

export type ProgramNewsCreateInput = z.infer<typeof programNewsCreateSchema>;
export type ProgramNewsUpdateInput = z.infer<typeof programNewsUpdateSchema>;
export type ProgramNewsListQuery = z.infer<typeof programNewsListQuerySchema>;
