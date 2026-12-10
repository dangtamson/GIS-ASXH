import { describe, expect, it } from "vitest";
import { SOCIAL_ASSISTANCE_FEATURES, SOCIAL_ASSISTANCE_PERMISSIONS } from "@/social-assistance/features.ts";

describe("social assistance feature catalog", () => {
    it("exposes a single unique sidebar entry for /an-sinh/phan-bo without duplicate path entries", () => {
        const allocationEntries = SOCIAL_ASSISTANCE_FEATURES.filter((item) => item.path === "/an-sinh/phan-bo");
        expect(allocationEntries).toHaveLength(1);
        expect(allocationEntries[0]).toEqual(expect.objectContaining({
            code: "social_assistance_allocations",
            requiredPermissionCode: "social_assistance.allocation.view",
            path: "/an-sinh/phan-bo"
        }));

        const uniquePaths = new Set(SOCIAL_ASSISTANCE_FEATURES.map((item) => item.path));
        expect(uniquePaths.size).toBe(SOCIAL_ASSISTANCE_FEATURES.length);
    });

    it("declares Vietnamese labels for private beneficiary and distribution batch permissions", () => {
        expect(SOCIAL_ASSISTANCE_PERMISSIONS).toContainEqual([
            "social_assistance.beneficiary.view",
            "Xem danh sách thụ hưởng riêng tư"
        ]);
        expect(SOCIAL_ASSISTANCE_PERMISSIONS).toContainEqual([
            "social_assistance.beneficiary.manage",
            "Quản lý danh sách thụ hưởng riêng tư"
        ]);
        expect(SOCIAL_ASSISTANCE_PERMISSIONS).toContainEqual([
            "social_assistance.distribution_batch.view",
            "Xem đợt phân bổ theo địa bàn"
        ]);
    });
});
