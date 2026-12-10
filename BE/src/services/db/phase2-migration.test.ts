import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = path.resolve(
  __dirname,
  "../../../drizzle/0029_phase2_household_needs_and_program_link.sql"
);
const journalPath = path.resolve(__dirname, "../../../drizzle/meta/_journal.json");

describe("0029 phase 2 migration", () => {
  it("adds household needs columns, program_id FK on household_supports, and disables standalone poverty report feature", () => {
    const sql = fs.readFileSync(migrationPath, "utf8");

    expect(sql).toContain("ARRAY['bandoansinhcongdong', 'gisasxh']");
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS family_situation text");
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS support_needs jsonb NOT NULL DEFAULT ''[]''::jsonb");
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS support_need_note text");
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS program_id uuid");
    expect(sql).toContain("household_supports_program_id_fkey");
    expect(sql).toContain("ON DELETE SET NULL");
    expect(sql).toContain("path = ''/ho-ngheo/bao-cao''");
  });

  it("is registered in drizzle meta journal", () => {
    const journal = JSON.parse(fs.readFileSync(journalPath, "utf8")) as {
      entries: Array<{ tag: string }>;
    };

    expect(journal.entries.some((entry) => entry.tag === "0029_phase2_household_needs_and_program_link")).toBe(true);
  });
});
