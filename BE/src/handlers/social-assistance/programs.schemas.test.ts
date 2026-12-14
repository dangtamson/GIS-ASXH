import { describe, expect, it } from "vitest";
import {
    socialAssistanceProgramCreateSchema,
    socialAssistanceProgramListQuerySchema,
    socialAssistanceProgramUpdateSchema
} from "./programs.schemas.ts";

describe("social assistance program schema", () => {
    it("accepts a program with public description and lifecycle dates", () => {
        const result = socialAssistanceProgramCreateSchema.safeParse({
            title: "Nha o an toan",
            publicDescription: "Ho tro sua chua nha cho ho co hoan canh kho khan.",
            category: "HOUSING",
            eligibilitySummary: "Ho da duoc xac minh tai dia phuong.",
            startDate: "2026-11-01",
            endDate: "2026-12-31",
            status: "DRAFT"
        });

        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data.isFeatured).toBe(false);
        }
    });

    it("accepts isFeatured flag on create and partial update", () => {
        const created = socialAssistanceProgramCreateSchema.safeParse({
            title: "Chuong trinh noi bat",
            publicDescription: "Mo ta cong khai",
            category: "HOUSING",
            eligibilitySummary: "Ho ngheo",
            startDate: "2026-11-01",
            endDate: "2026-12-31",
            status: "PUBLISHED",
            isFeatured: true
        });
        expect(created.success).toBe(true);
        if (created.success) {
            expect(created.data.isFeatured).toBe(true);
        }

        const updatedFeatured = socialAssistanceProgramUpdateSchema.safeParse({ isFeatured: true });
        expect(updatedFeatured.success).toBe(true);
        if (updatedFeatured.success) {
            expect(updatedFeatured.data).toEqual({ isFeatured: true });
            expect("status" in updatedFeatured.data).toBe(false);
        }

        const updatedStatus = socialAssistanceProgramUpdateSchema.safeParse({ status: "PUBLISHED" });
        expect(updatedStatus.success).toBe(true);
        if (updatedStatus.success) {
            expect(updatedStatus.data).toEqual({ status: "PUBLISHED" });
            expect("isFeatured" in updatedStatus.data).toBe(false);
        }
    });

    it("rejects an end date before the start date", () => {
        expect(socialAssistanceProgramCreateSchema.safeParse({
            title: "Nha o an toan",
            publicDescription: "Mo ta cong khai",
            category: "HOUSING",
            eligibilitySummary: "Tieu chi",
            startDate: "2026-12-31",
            endDate: "2026-11-01",
            status: "DRAFT"
        }).success).toBe(false);
    });

    it("accepts linkedDispatchIds on create and update without wiping on partial updates", () => {
        const dispatchId = "11111111-1111-4111-8111-111111111111";
        const created = socialAssistanceProgramCreateSchema.safeParse({
            title: "Chuong trinh lien ket cong van",
            publicDescription: "Mo ta cong khai",
            category: "HOUSING",
            eligibilitySummary: "Ho ngheo",
            startDate: "2026-11-01",
            endDate: "2026-12-31",
            status: "PUBLISHED",
            linkedDispatchIds: [dispatchId]
        });
        expect(created.success).toBe(true);
        if (created.success) {
            expect(created.data.linkedDispatchIds).toEqual([dispatchId]);
        }

        const updatedLinks = socialAssistanceProgramUpdateSchema.safeParse({
            linkedDispatchIds: [dispatchId]
        });
        expect(updatedLinks.success).toBe(true);
        if (updatedLinks.success) {
            expect(updatedLinks.data).toEqual({ linkedDispatchIds: [dispatchId] });
        }

        const partialUpdateWithoutLinks = socialAssistanceProgramUpdateSchema.safeParse({
            isFeatured: true
        });
        expect(partialUpdateWithoutLinks.success).toBe(true);
        if (partialUpdateWithoutLinks.success) {
            expect("linkedDispatchIds" in partialUpdateWithoutLinks.data).toBe(false);
        }

        expect(
            socialAssistanceProgramUpdateSchema.safeParse({
                linkedDispatchIds: ["not-a-uuid"]
            }).success
        ).toBe(false);
    });

    it("accepts an optional lifecycle status filter", () => {
        expect(socialAssistanceProgramListQuerySchema.safeParse({ status: "PUBLISHED" }).success).toBe(true);
        expect(socialAssistanceProgramListQuerySchema.safeParse({ status: "UNKNOWN" }).success).toBe(false);
    });
});