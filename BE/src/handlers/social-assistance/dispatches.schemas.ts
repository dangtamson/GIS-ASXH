import { z } from "zod";

export const SOCIAL_ASSISTANCE_DISPATCH_STATUSES = ["DRAFT", "PUBLISHED"] as const;
export type SocialAssistanceDispatchStatus = (typeof SOCIAL_ASSISTANCE_DISPATCH_STATUSES)[number];

export const SOCIAL_ASSISTANCE_DISPATCH_FILE_ENTITY_TYPE = "social_assistance_dispatch";

const dispatchBaseSchema = z.object({
    documentNumber: z.string().trim().min(1, "Số công văn không được để trống").max(100),
    documentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày ban hành phải có định dạng YYYY-MM-DD"),
    title: z.string().trim().min(1, "Tiêu đề công văn không được để trống").max(255),
    content: z.string().trim().min(1, "Nội dung công văn không được để trống").max(10000),
    programId: z.uuid().nullable().optional(),
    status: z.enum(SOCIAL_ASSISTANCE_DISPATCH_STATUSES)
});

export const socialAssistanceDispatchCreateSchema = dispatchBaseSchema
    .extend({
        status: z.enum(SOCIAL_ASSISTANCE_DISPATCH_STATUSES).default("PUBLISHED")
    })
    .strict();

export const socialAssistanceDispatchUpdateSchema = dispatchBaseSchema
    .partial()
    .strict()
    .refine((value) => Object.keys(value).length > 0, {
        message: "At least one dispatch field is required"
    });

export const socialAssistanceDispatchIdParamSchema = z.object({
    id: z.uuid()
});

export const socialAssistanceDispatchListQuerySchema = z.object({
    status: z.enum(SOCIAL_ASSISTANCE_DISPATCH_STATUSES).optional(),
    programId: z.uuid().optional(),
    search: z.string().trim().max(255).optional()
});

export type SocialAssistanceDispatchCreateInput = z.infer<typeof socialAssistanceDispatchCreateSchema>;
export type SocialAssistanceDispatchUpdateInput = z.infer<typeof socialAssistanceDispatchUpdateSchema>;
export type SocialAssistanceDispatchListQuery = z.infer<typeof socialAssistanceDispatchListQuerySchema>;
