import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const BE_ROOT = path.resolve(import.meta.dirname, "../../..");

describe("0028 phase 1 Vietnamese permissions and sidebar dedup migration", () => {
  it("contains non-destructive migration 0028 updating Vietnamese permissions and deduplicating /an-sinh/phan-bo", () => {
    const sql = readFileSync(
      path.join(BE_ROOT, "drizzle/0028_phase1_vi_permissions_and_sidebar_dedup.sql"),
      "utf8"
    );

    expect(sql).not.toMatch(/DROP\s+TABLE/i);
    expect(sql).toContain("bandoansinhcongdong");
    expect(sql).toContain("gisasxh");
    expect(sql).toContain("social_assistance.beneficiary.manage");
    expect(sql).toContain("Quản lý danh sách thụ hưởng riêng tư");
    expect(sql).toContain("social_assistance_distribution_orders");
    expect(sql).toContain("social_assistance_beneficiaries");

    const wsFeatIdx = sql.indexOf("DELETE FROM %I.workspace_features");
    const delFeatIdx = sql.indexOf("DELETE FROM %I.features");
    expect(wsFeatIdx).toBeGreaterThan(-1);
    expect(delFeatIdx).toBeGreaterThan(wsFeatIdx);
  });

  it("registers 0028_phase1_vi_permissions_and_sidebar_dedup in _journal.json", () => {
    const journal = JSON.parse(
      readFileSync(path.join(BE_ROOT, "drizzle/meta/_journal.json"), "utf8")
    ) as { entries: Array<{ idx: number; tag: string }> };

    const entry = journal.entries.find(
      (item) => item.tag === "0028_phase1_vi_permissions_and_sidebar_dedup"
    );
    expect(entry).toBeDefined();
    expect(entry?.idx).toBe(15);
  });
});
