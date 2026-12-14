import { describe, expect, it } from "vitest";
import {
    programNewsCreateSchema,
    programNewsListQuerySchema,
    programNewsUpdateSchema
} from "./program-news.schemas.ts";

describe("social assistance program news schema", () => {
    const programId = "11111111-1111-4111-8111-111111111111";

    it("accepts a news post with defaults on create", () => {
        const result = programNewsCreateSchema.safeParse({
            programId,
            title: "Khởi công cầu dân sinh ấp Thới Bình",
            content: "Ủy ban MTTQ Việt Nam TP. Cần Thơ phối hợp địa phương tổ chức lễ khởi công.",
            publishedDate: "2026-12-14",
            locationText: "Xã Trường Long Tây, TP. Cần Thơ"
        });
        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data.status).toBe("PUBLISHED");
            expect(result.data.isPinned).toBe(false);
        }
    });

    it("does not overwrite omitted status or isPinned on partial update", () => {
        const pinUpdate = programNewsUpdateSchema.safeParse({ isPinned: true });
        expect(pinUpdate.success).toBe(true);
        if (pinUpdate.success) {
            expect(pinUpdate.data).toEqual({ isPinned: true });
            expect("status" in pinUpdate.data).toBe(false);
        }

        const statusUpdate = programNewsUpdateSchema.safeParse({ status: "DRAFT" });
        expect(statusUpdate.success).toBe(true);
        if (statusUpdate.success) {
            expect(statusUpdate.data).toEqual({ status: "DRAFT" });
            expect("isPinned" in statusUpdate.data).toBe(false);
        }
    });

    it("rejects empty updates and invalid date format", () => {
        expect(programNewsUpdateSchema.safeParse({}).success).toBe(false);
        expect(
            programNewsCreateSchema.safeParse({
                programId,
                title: "Tin mới",
                content: "Nội dung",
                publishedDate: "14/12/2026"
            }).success
        ).toBe(false);
    });

    it("validates list filters", () => {
        expect(programNewsListQuerySchema.safeParse({ programId, status: "PUBLISHED" }).success).toBe(true);
        expect(programNewsListQuerySchema.safeParse({ status: "INVALID" }).success).toBe(false);
    });
});
