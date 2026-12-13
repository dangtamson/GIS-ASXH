import { describe, expect, it } from "vitest";
import {
    programTargetBulkImportSchema,
    programTargetCreateSchema,
    programTargetListQuerySchema,
    programTargetUpdateSchema
} from "./program-targets.schemas.ts";

const sampleProgramId = "11111111-1111-4111-8111-111111111111";

describe("program support targets schemas", () => {
    it("accepts dynamic target types with coordinates, budget, image URL, and custom attributes", () => {
        const result = programTargetCreateSchema.safeParse({
            programId: sampleProgramId,
            name: "Cầu Kênh Rạch Gòi",
            targetType: "Cầu dân sinh",
            wardCode: "31168",
            wardName: "Phường Hưng Phú",
            address: "Khu vực 3, phường Hưng Phú, TP. Cần Thơ",
            latitude: 10.01245,
            longitude: 105.78123,
            estimatedBudget: 350000000,
            quantityLabel: "Dài 24m × Rộng 3,2m",
            description: "Cầu gỗ cũ xuống cấp nặng, phục vụ 180 hộ dân và học sinh đi học.",
            imageUrl: "https://example.com/cau-rach-goi.jpg",
            customFields: {
                "Chiều dài": "24m",
                "Chiều rộng": "3,2m",
                "Hiện trạng": "Cầu gỗ xuống cấp"
            }
        });

        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data.status).toBe("NEEDING_SUPPORT");
            expect(result.data.targetType).toBe("Cầu dân sinh");
        }
    });

    it("rejects out-of-range coordinates and unsafe image URLs", () => {
        expect(
            programTargetCreateSchema.safeParse({
                programId: sampleProgramId,
                name: "Cầu A",
                targetType: "Cầu dân sinh",
                latitude: 95,
                longitude: 105.7
            }).success
        ).toBe(false);

        expect(
            programTargetCreateSchema.safeParse({
                programId: sampleProgramId,
                name: "Cầu B",
                targetType: "Cầu dân sinh",
                imageUrl: "javascript:alert(1)"
            }).success
        ).toBe(false);
    });

    it("validates partial updates without overwriting status", () => {
        expect(programTargetUpdateSchema.safeParse({}).success).toBe(false);
        const partial = programTargetUpdateSchema.safeParse({ name: "Cầu Kênh B (cập nhật)" });
        expect(partial.success).toBe(true);
        if (partial.success) {
            expect(partial.data.status).toBeUndefined();
        }
    });

    it("validates bulk Excel/CSV import payload and list query filters", () => {
        const bulk = programTargetBulkImportSchema.safeParse({
            programId: sampleProgramId,
            items: [
                {
                    name: "Cầu Kênh 1",
                    targetType: "Cầu dân sinh",
                    wardName: "Xã Giai Xuân",
                    latitude: 10.025,
                    longitude: 105.68,
                    estimatedBudget: 280000000
                },
                {
                    name: "Cầu Kênh 2",
                    targetType: "Cầu dân sinh",
                    wardName: "Xã Mỹ Khánh",
                    latitude: 10.005,
                    longitude: 105.71,
                    estimatedBudget: 320000000
                }
            ]
        });

        expect(bulk.success).toBe(true);
        expect(
            programTargetListQuerySchema.safeParse({
                programId: sampleProgramId,
                targetType: "Cầu dân sinh",
                hasCoordinates: "true"
            }).success
        ).toBe(true);
    });
});
