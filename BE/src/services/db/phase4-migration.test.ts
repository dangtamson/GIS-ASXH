import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = path.resolve(
  __dirname,
  "../../../drizzle/0031_phase4_tt_dieu_hanh_and_map_merge.sql"
);
const journalPath = path.resolve(__dirname, "../../../drizzle/meta/_journal.json");

describe("0031 phase 4 migration", () => {
  it("renames command center to TT Điều hành, disables standalone map menu, and sets defaultFeatureId", () => {
    const sql = fs.readFileSync(migrationPath, "utf8");

    expect(sql).toContain("ARRAY['bandoansinhcongdong', 'gisasxh']");
    expect(sql).toContain("TT Điều hành");
    expect(sql).toContain("/ho-ngheo/dashboard-dieu-hanh");
    expect(sql).toContain("/ho-ngheo/ban-do");
    expect(sql).toContain("defaultFeatureId");
  });

  it("is registered in drizzle meta journal", () => {
    const journal = JSON.parse(fs.readFileSync(journalPath, "utf8")) as {
      entries: Array<{ tag: string }>;
    };

    expect(journal.entries.some((entry) => entry.tag === "0031_phase4_tt_dieu_hanh_and_map_merge")).toBe(true);
  });
});
