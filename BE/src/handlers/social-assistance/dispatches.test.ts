import { describe, expect, it } from "vitest";
import { SOCIAL_ASSISTANCE_FEATURES } from "@/social-assistance/features.ts";
import {
    socialAssistanceDispatchCreateSchema,
    socialAssistanceDispatchListQuerySchema,
    socialAssistanceDispatchUpdateSchema
} from "./dispatches.schemas.ts";
import { canTransitionSocialAssistancePledge } from "./pledges.schemas.ts";

describe("simplified social assistance dispatches schema", () => {
    it("accepts minimal dispatch fields (number, date, title, content) and defaults status to PUBLISHED", () => {
        const result = socialAssistanceDispatchCreateSchema.safeParse({
            documentNumber: "125/CV-MTTQ-BTT",
            documentDate: "2026-12-13",
            title: "Công văn phân bổ quà Tết cho hộ nghèo quận Ninh Kiều",
            content: "Đề nghị Ban Thường trực Ủy ban MTTQ các phường phối hợp trao 200 phần quà hỗ trợ."
        });

        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data.status).toBe("PUBLISHED");
        }
    });

    it("rejects empty title or invalid date format", () => {
        expect(
            socialAssistanceDispatchCreateSchema.safeParse({
                documentNumber: "125/CV-MTTQ",
                documentDate: "13/12/2026",
                title: "Tiêu đề",
                content: "Nội dung"
            }).success
        ).toBe(false);

        expect(
            socialAssistanceDispatchCreateSchema.safeParse({
                documentNumber: "125/CV-MTTQ",
                documentDate: "2026-12-13",
                title: "   ",
                content: "Nội dung"
            }).success
        ).toBe(false);
    });

    it("validates partial updates and list query filters", () => {
        expect(socialAssistanceDispatchUpdateSchema.safeParse({}).success).toBe(false);
        expect(socialAssistanceDispatchUpdateSchema.safeParse({ status: "DRAFT" }).success).toBe(true);
        expect(socialAssistanceDispatchListQuerySchema.safeParse({ status: "PUBLISHED", search: "Ninh Kiều" }).success).toBe(true);
    });
});

describe("standardized social assistance sidebar menu & streamlined workflows", () => {
    it("exposes 4 clean Vietnamese menu items without redundant 'An sinh - ' prefix", () => {
        expect(SOCIAL_ASSISTANCE_FEATURES).toHaveLength(4);
        expect(SOCIAL_ASSISTANCE_FEATURES.every((item) => !item.name.startsWith("An sinh - "))).toBe(true);
        expect(SOCIAL_ASSISTANCE_FEATURES.map((item) => item.path)).toEqual([
            "/an-sinh/chuong-trinh",
            "/an-sinh/tiep-nhan",
            "/an-sinh/tai-tro",
            "/an-sinh/phan-bo"
        ]);
    });

    it("supports direct 1-click receipt confirmation for pending pledges", () => {
        expect(canTransitionSocialAssistancePledge("PENDING_REVIEW", "RECEIVED")).toBe(true);
        expect(canTransitionSocialAssistancePledge("PENDING_REVIEW", "REJECTED")).toBe(true);
    });
});
