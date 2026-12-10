import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = path.resolve(
  __dirname,
  "../../../drizzle/0030_phase3_social_assistance_workflow.sql"
);
const journalPath = path.resolve(__dirname, "../../../drizzle/meta/_journal.json");

describe("0030 phase 3 migration", () => {
  it("adds request assignment columns, donor_address on pledges, and disables standalone coordination menu", () => {
    const sql = fs.readFileSync(migrationPath, "utf8");

    expect(sql).toContain("ARRAY['bandoansinhcongdong', 'gisasxh']");
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS assigned_ward_code varchar(20)");
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS assigned_organization_id uuid");
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS assignment_type varchar(32)");
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS assigned_by uuid");
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS assigned_at timestamp(6) with time zone");
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS assignment_note text");
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS donor_address text");
    expect(sql).toContain("path = ''/an-sinh/dieu-phoi''");
  });

  it("is registered in drizzle meta journal", () => {
    const journal = JSON.parse(fs.readFileSync(journalPath, "utf8")) as {
      entries: Array<{ tag: string }>;
    };

    expect(journal.entries.some((entry) => entry.tag === "0030_phase3_social_assistance_workflow")).toBe(true);
  });
});
