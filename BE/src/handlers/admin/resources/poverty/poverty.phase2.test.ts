import { describe, expect, it } from "vitest";
import {
  HOUSEHOLD_SUPPORT_NEED_CODES,
  POVERTY_TYPES,
  householdCreateSchema,
  householdSupportCreateSchema,
  normalizePovertyType
} from "./poverty.schemas.js";
import { summarizeSocialAssistanceMetrics } from "./poverty.repository.js";

describe("Phase 2 poverty schemas & ASXH dashboard metrics", () => {
  it("includes VULNERABLE alongside POOR, NEAR_POOR, and NONE", () => {
    expect(POVERTY_TYPES).toContain("VULNERABLE");
    expect(POVERTY_TYPES).toContain("NONE");
    expect(normalizePovertyType("VULNERABLE")).toBe("VULNERABLE");
    expect(normalizePovertyType("Hộ khó khăn, yếu thế")).toBe("VULNERABLE");
    expect(normalizePovertyType("Hộ yếu thế")).toBe("VULNERABLE");
    expect(normalizePovertyType("Thoát nghèo")).toBe("NONE");
  });

  it("validates household create payload with familySituation, supportNeeds, and supportNeedNote", () => {
    expect(HOUSEHOLD_SUPPORT_NEED_CODES).toContain("HOUSING");
    expect(HOUSEHOLD_SUPPORT_NEED_CODES).toContain("SCHOLARSHIP");

    const parsed = householdCreateSchema.parse({
      year: 2026,
      povertyType: "VULNERABLE",
      provinceCode: "92",
      wardCode: "31117",
      areaId: "9fb97875-4916-41b8-8151-b0d655e0352b",
      familySituation: "Người già neo đơn, nhà xuống cấp",
      supportNeeds: ["HOUSING", "HEALTHCARE"],
      supportNeedNote: "Cần sửa mái tôn trước mùa mưa"
    });

    expect(parsed.povertyType).toBe("VULNERABLE");
    expect(parsed.familySituation).toBe("Người già neo đơn, nhà xuống cấp");
    expect(parsed.supportNeeds).toEqual(["HOUSING", "HEALTHCARE"]);
    expect(parsed.supportNeedNote).toBe("Cần sửa mái tôn trước mùa mưa");
  });

  it("validates household support payload with optional programId", () => {
    const parsed = householdSupportCreateSchema.parse({
      supportDate: "2026-12-10",
      supportTypes: ["HOUSING", "CASH"],
      amounts: { HOUSING: 50000000, CASH: 2000000 },
      programId: "11111111-2222-4333-8444-555555555555",
      content: "Hỗ trợ xây nhà Đại đoàn kết"
    });

    expect(parsed.programId).toBe("11111111-2222-4333-8444-555555555555");
  });

  it("summarizes ASXH metrics with distinct supported households and total support amount", () => {
    const summary = summarizeSocialAssistanceMetrics({
      activeProgramsCount: 4,
      supportRows: [
        { householdId: "h1", amounts: { HOUSING: 50000000, CASH: 1000000 } },
        { householdId: "h1", amounts: { FOOD: 500000 } },
        { householdId: "h2", amounts: { EDUCATION: 2000000 } },
        { householdId: "h3", amounts: null }
      ]
    });

    expect(summary).toEqual({
      activeProgramsCount: 4,
      supportedHouseholdsCount: 3,
      totalSupportAmount: 53500000
    });
  });
});
