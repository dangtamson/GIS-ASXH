import { describe, expect, it } from "vitest";
import {
  SOCIAL_ASSISTANCE_ASSIGNMENT_TYPES,
  socialAssistanceRequestAssignSchema
} from "./review.schemas.ts";
import { publicSocialAssistancePledgeSchema } from "./pledges.schemas.ts";
import { attachWardNamesToRequests } from "./requests.repository.ts";
import { SOCIAL_ASSISTANCE_FEATURES } from "@/social-assistance/features.ts";

describe("Phase 3 social assistance workflow schemas & helpers", () => {
  it("validates request assignment payload for SURVEY and SUPPORT", () => {
    expect(SOCIAL_ASSISTANCE_ASSIGNMENT_TYPES).toEqual(["SURVEY", "SUPPORT"]);

    const parsed = socialAssistanceRequestAssignSchema.parse({
      assignedWardCode: "31117",
      assignmentType: "SURVEY",
      assignmentNote: "Đề nghị phường xác minh thực tế hộ dân trong 3 ngày"
    });

    expect(parsed.assignedWardCode).toBe("31117");
    expect(parsed.assignmentType).toBe("SURVEY");
  });

  it("accepts optional donorAddress in public pledge schema", () => {
    const parsed = publicSocialAssistancePledgeSchema.parse({
      programId: "11111111-1111-4111-8111-111111111111",
      donorType: "ORGANIZATION",
      donorName: "Công ty TNHH Cần Thơ Xanh",
      donorAddress: "Số 12 Đường 30/4, Ninh Kiều, TP. Cần Thơ",
      contactPhone: "0909123456",
      pledgeType: "CASH",
      pledgedAmount: 20000000,
      consent: true
    });

    expect(parsed.donorAddress).toBe("Số 12 Đường 30/4, Ninh Kiều, TP. Cần Thơ");
  });

  it("attaches wardName and assignedWardName onto request rows", () => {
    const wardMap = new Map<string, string>([
      ["31117", "Phường An Khánh"],
      ["31120", "Phường Hưng Lợi"]
    ]);

    const enriched = attachWardNamesToRequests(
      [
        { id: "r1", wardCode: "31117", assignedWardCode: "31120" },
        { id: "r2", wardCode: "99999", assignedWardCode: null }
      ],
      wardMap
    );

    expect(enriched[0]).toMatchObject({
      wardName: "Phường An Khánh",
      assignedWardName: "Phường Hưng Lợi"
    });
    expect(enriched[1]).toMatchObject({
      wardName: null,
      assignedWardName: null
    });
  });

  it("consolidates /an-sinh/dieu-phoi out of standalone social assistance sidebar features", () => {
    expect(SOCIAL_ASSISTANCE_FEATURES.some((item) => item.path === "/an-sinh/dieu-phoi")).toBe(false);
  });
});
