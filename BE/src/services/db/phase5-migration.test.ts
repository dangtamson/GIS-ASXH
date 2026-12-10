import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = path.resolve(
  __dirname,
  "../../../drizzle/0032_phase5_admin_cleanup_and_fund_config.sql"
);
const journalPath = path.resolve(__dirname, "../../../drizzle/meta/_journal.json");

describe("0032 phase 5 migration", () => {
  it("moves categories under system menu and consolidates permission group management", () => {
    const sql = fs.readFileSync(migrationPath, "utf8");

    expect(sql).toContain("ARRAY['bandoansinhcongdong', 'gisasxh']");
    expect(sql).toContain("/quan-tri/danh-muc");
    expect(sql).toContain("group_name = ''system''");
    expect(sql).toContain("/quan-tri/cau-hinh-he-thong");
    expect(sql).toContain("Thông tin hệ thống");
    expect(sql).toContain("/quan-tri/quan-ly-workspace-membership");
    expect(sql).toContain("/quan-tri/quan-ly-nhom-quyen");
  });

  it("is registered in drizzle meta journal", () => {
    const journal = JSON.parse(fs.readFileSync(journalPath, "utf8")) as {
      entries: Array<{ tag: string }>;
    };

    expect(journal.entries.some((entry) => entry.tag === "0032_phase5_admin_cleanup_and_fund_config")).toBe(true);
  });
});
