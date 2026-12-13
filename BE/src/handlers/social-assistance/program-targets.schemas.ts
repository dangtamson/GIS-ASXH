import { z } from "zod";

export const SOCIAL_ASSISTANCE_TARGET_STATUSES = ["NEEDING_SUPPORT", "IN_PROGRESS", "COMPLETED"] as const;
export type SocialAssistanceTargetStatus = (typeof SOCIAL_ASSISTANCE_TARGET_STATUSES)[number];

export const SOCIAL_ASSISTANCE_TARGET_FILE_ENTITY_TYPE = "social_assistance_program_target";

export const DEFAULT_SOCIAL_ASSISTANCE_TARGET_TYPES = [
    "Cầu",
    "Nhà ở",
    "Cầu dân sinh",
    "Nhà Đại đoàn kết",
    "Hộ nghèo / Hoàn cảnh khó khăn",
    "Điểm trường / Học sinh khó khăn",
    "Tuyến đường / Hạ tầng nông thôn",
    "Công trình nước sạch / Vệ sinh",
    "Y tế / Chăm sóc sức khỏe"
] as const;

const optionalNumber = (min: number, max: number) =>
    z.preprocess(
        (value) => (value === "" || value === null || value === undefined ? null : Number(value)),
        z.number().min(min).max(max).nullable().optional()
    );

const optionalMoney = z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? null : Number(value)),
    z.number().min(0).max(1_000_000_000_000_000).nullable().optional()
);

const customFieldsSchema = z
    .record(z.string().trim().min(1).max(100), z.string().trim().max(500))
    .refine((record) => Object.keys(record).length <= 20, {
        message: "At most 20 dynamic attributes are allowed"
    });

const targetBaseSchema = z.object({
    programId: z.uuid(),
    name: z.string().trim().min(1, "Tên đối tượng không được để trống").max(255),
    targetType: z.string().trim().min(1, "Loại đối tượng không được để trống").max(120),
    wardCode: z.string().trim().max(32).nullable().optional(),
    wardName: z.string().trim().max(150).nullable().optional(),
    address: z.string().trim().max(1000).nullable().optional(),
    latitude: optionalNumber(-90, 90),
    longitude: optionalNumber(-180, 180),
    estimatedBudget: optionalMoney,
    raisedAmount: optionalMoney,
    quantityLabel: z.string().trim().max(150).nullable().optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    imageUrl: z
        .string()
        .trim()
        .max(2000)
        .refine(
            (val) => !val || /^https?:\/\//i.test(val) || val.startsWith("/"),
            "Link hình ảnh phải bắt đầu bằng http://, https:// hoặc /"
        )
        .nullable()
        .optional(),
    customFields: customFieldsSchema.optional(),
    status: z.enum(SOCIAL_ASSISTANCE_TARGET_STATUSES),
    sortOrder: z.coerce.number().int().min(0).max(100000).optional()
});

export const programTargetCreateSchema = targetBaseSchema
    .extend({
        targetType: z.string().trim().min(1).max(120).default("Đối tượng hỗ trợ"),
        status: z.enum(SOCIAL_ASSISTANCE_TARGET_STATUSES).default("NEEDING_SUPPORT"),
        customFields: customFieldsSchema.default({})
    })
    .strict();

export const programTargetUpdateSchema = targetBaseSchema
    .omit({ programId: true })
    .partial()
    .strict()
    .refine((value) => Object.keys(value).length > 0, {
        message: "At least one target field is required"
    });

export const programTargetBulkImportSchema = z
    .object({
        programId: z.uuid(),
        items: z
            .array(
                targetBaseSchema
                    .omit({ programId: true })
                    .extend({
                        targetType: z.string().trim().min(1).max(120).default("Đối tượng hỗ trợ"),
                        status: z.enum(SOCIAL_ASSISTANCE_TARGET_STATUSES).default("NEEDING_SUPPORT"),
                        customFields: customFieldsSchema.default({})
                    })
                    .strict()
            )
            .min(1, "Danh sách import phải có ít nhất 1 dòng")
            .max(500, "Tối đa 500 đối tượng mỗi lần import")
    })
    .strict();

export const programTargetIdParamSchema = z.object({
    id: z.uuid()
});

export const programTargetListQuerySchema = z.object({
    programId: z.uuid().optional(),
    targetType: z.string().trim().max(120).optional(),
    wardCode: z.string().trim().max(32).optional(),
    status: z.enum(SOCIAL_ASSISTANCE_TARGET_STATUSES).optional(),
    search: z.string().trim().max(255).optional(),
    hasCoordinates: z
        .union([z.boolean(), z.enum(["true", "false"])])
        .transform((value) => value === true || value === "true")
        .optional()
});

export type ProgramTargetCreateInput = z.infer<typeof programTargetCreateSchema>;
export type ProgramTargetUpdateInput = z.infer<typeof programTargetUpdateSchema>;
export type ProgramTargetBulkImportInput = z.infer<typeof programTargetBulkImportSchema>;
export type ProgramTargetListQuery = z.infer<typeof programTargetListQuerySchema>;
