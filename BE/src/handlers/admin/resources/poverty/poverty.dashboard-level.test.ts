import { describe, expect, it } from "vitest";
import { resolveDashboardTopGroupLevel } from "./poverty.repository.ts";
import { buildSuperAdminPovertyAccessScope, type PovertyAccessScope } from "./poverty.scope.ts";

const makeScope = (overrides: Partial<PovertyAccessScope>): PovertyAccessScope => ({
  organizationIds: ["org-1"],
  provinceCodes: [],
  wardCodes: [],
  areaIds: [],
  isBranchAdmin: false,
  isSuperAdmin: false,
  hasScope: true,
  ...overrides
});

describe("resolveDashboardTopGroupLevel", () => {
  it("groups by ward for superadmin when no ward filter is selected", () => {
    expect(
      resolveDashboardTopGroupLevel({ provinceCode: "92" }, buildSuperAdminPovertyAccessScope())
    ).toBe("ward");
  });

  it("groups by ward for city/province-level account when no ward filter is selected", () => {
    expect(
      resolveDashboardTopGroupLevel(
        { provinceCode: "92" },
        makeScope({ provinceCodes: ["92"], wardCodes: [], areaIds: [] })
      )
    ).toBe("ward");
    expect(
      resolveDashboardTopGroupLevel(
        { provinceCode: "92" },
        makeScope({ provinceCodes: ["92"], wardCodes: ["31510", "31639"], areaIds: [] })
      )
    ).toBe("ward");
  });

  it("groups by area when a specific ward filter is selected", () => {
    expect(
      resolveDashboardTopGroupLevel(
        { provinceCode: "92", wardCode: "31117" },
        buildSuperAdminPovertyAccessScope()
      )
    ).toBe("area");
  });

  it("groups by area for ward-level or area-level accounts", () => {
    expect(
      resolveDashboardTopGroupLevel({}, makeScope({ wardCodes: ["31117"] }))
    ).toBe("area");
    expect(
      resolveDashboardTopGroupLevel({}, makeScope({ areaIds: ["area-1"] }))
    ).toBe("area");
  });
});
