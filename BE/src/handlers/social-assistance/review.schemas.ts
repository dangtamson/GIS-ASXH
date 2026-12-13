import { z } from "zod";
import type { SocialAssistanceRequestStatus } from "./requests.schemas.ts";
import { socialAssistanceRequestStatusSchema } from "./requests.schemas.ts";

const REQUEST_STATUS_TRANSITIONS: Record<SocialAssistanceRequestStatus, readonly SocialAssistanceRequestStatus[]> = {
    RECEIVED: ["IN_REVIEW", "VERIFIED", "SUPPORTED", "REJECTED"],
    IN_REVIEW: ["NEEDS_INFORMATION", "VERIFIED", "SUPPORTED", "REJECTED"],
    NEEDS_INFORMATION: ["IN_REVIEW", "VERIFIED", "SUPPORTED", "REJECTED"],
    VERIFIED: ["IN_REVIEW", "SUPPORTED", "REJECTED"],
    SUPPORTED: ["SUPPORTED", "IN_REVIEW"],
    REJECTED: ["IN_REVIEW"]
};

export const canTransitionSocialAssistanceRequest = (
    current: SocialAssistanceRequestStatus,
    next: SocialAssistanceRequestStatus
): boolean => REQUEST_STATUS_TRANSITIONS[current].includes(next);

export const socialAssistanceRequestReviewQuerySchema = z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
    status: socialAssistanceRequestStatusSchema.optional(),
    provinceCode: z.string().trim().min(1).optional(),
    wardCode: z.string().trim().min(1).optional(),
    areaId: z.uuid().optional()
});

export const socialAssistanceRequestIdParamSchema = z.object({
    id: z.uuid()
});

export const SOCIAL_ASSISTANCE_ASSIGNMENT_TYPES = ["SURVEY", "SUPPORT"] as const;
export type SocialAssistanceAssignmentType = (typeof SOCIAL_ASSISTANCE_ASSIGNMENT_TYPES)[number];

export const socialAssistanceRequestAssignSchema = z
    .object({
        assignedWardCode: z.string().trim().min(1).max(20),
        assignedOrganizationId: z.uuid().optional(),
        assignmentType: z.enum(SOCIAL_ASSISTANCE_ASSIGNMENT_TYPES),
        assignmentNote: z.string().trim().max(2000).optional()
    })
    .strict();

export type SocialAssistanceRequestAssignInput = z.infer<typeof socialAssistanceRequestAssignSchema>;

export const socialAssistanceRequestStatusUpdateSchema = z
    .object({
        status: socialAssistanceRequestStatusSchema,
        internalReason: z.string().trim().max(2000).optional(),
        supportDetails: z.string().trim().max(4000).optional(),
        supportAmount: z.preprocess(
            (val) => (val === "" || val === null ? null : val),
            z.coerce.number().min(0).max(999999999999).nullable().optional()
        )
    })
    .strict()
    .refine((value) => value.status !== "REJECTED" || Boolean(value.internalReason), {
        message: "A reason is required when rejecting a request",
        path: ["internalReason"]
    })
    .refine((value) => value.status !== "SUPPORTED" || Boolean(value.supportDetails), {
        message: "Vui lòng nhập chi tiết nội dung đã hỗ trợ",
        path: ["supportDetails"]
    });