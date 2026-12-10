import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildPrimaryNavOrder } from "./sidebar-order.ts";

describe("buildPrimaryNavOrder", () => {
  it("places poverty and social assistance groups before remaining main items", () => {
    const povertyGroup = { name: "Hộ nghèo" };
    const socialAssistanceGroup = { name: "An sinh xã hội" };
    const documentsItem = { name: "Văn bản", path: "/van-ban" };

    const result = buildPrimaryNavOrder(
      [povertyGroup, socialAssistanceGroup],
      [documentsItem]
    );

    assert.deepEqual(result, [povertyGroup, socialAssistanceGroup, documentsItem]);
  });

  it("returns main items unchanged when groups is empty", () => {
    const documentsItem = { name: "Văn bản", path: "/van-ban" };

    assert.deepEqual(buildPrimaryNavOrder([], [documentsItem]), [documentsItem]);
  });
});
