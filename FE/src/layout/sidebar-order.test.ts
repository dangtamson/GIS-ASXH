import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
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

  it("does not expose removed legacy reports group in feature management page", () => {
    const pagePath = path.resolve(
      import.meta.dirname,
      "../app/(admin)/quan-tri/quan-ly-chuc-nang/page.tsx"
    );
    const source = readFileSync(pagePath, "utf8");

    assert.equal(source.includes('value: "reports"'), false);
  });
});
