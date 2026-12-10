import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const BE_ROOT = path.resolve(import.meta.dirname, "../../..");

describe("0027 legacy task metadata cleanup migration and seeds", () => {
  it("writes an idempotent non-destructive migration 0027 covering both schemas and FK order", () => {
    const migrationPath = path.join(BE_ROOT, "drizzle/0027_remove_legacy_task_metadata.sql");
    const sql = readFileSync(migrationPath, "utf8");

    // Must NOT drop tables, enums, or functions (Cách A)
    expect(sql).not.toMatch(/DROP\s+TABLE/i);
    expect(sql).not.toMatch(/DROP\s+TYPE/i);
    expect(sql).not.toMatch(/DROP\s+FUNCTION/i);

    // Covers both schemas with to_regclass guard
    expect(sql).toContain("bandoansinhcongdong");
    expect(sql).toContain("gisasxh");
    expect(sql).toMatch(/to_regclass\s*\(/i);

    // Deletes workspace_features (ON DELETE RESTRICT), role_features, feature_sub_items BEFORE features
    const wsFeatIdx = sql.indexOf("DELETE FROM %I.workspace_features");
    const roleFeatIdx = sql.indexOf("DELETE FROM %I.role_features");
    const subItemsIdx = sql.indexOf("DELETE FROM %I.feature_sub_items");
    const deleteFeaturesIdx = sql.indexOf("DELETE FROM %I.features");

    expect(wsFeatIdx).toBeGreaterThan(-1);
    expect(roleFeatIdx).toBeGreaterThan(-1);
    expect(subItemsIdx).toBeGreaterThan(-1);
    expect(deleteFeaturesIdx).toBeGreaterThan(wsFeatIdx);
    expect(deleteFeaturesIdx).toBeGreaterThan(roleFeatIdx);
    expect(deleteFeaturesIdx).toBeGreaterThan(subItemsIdx);

    // Targets legacy codes including dashboard and exact /bao-cao paths (NOT '/bao-cao%')
    for (const code of ["'dashboard'", "'assigned_tasks'", "'received_tasks'", "'evaluations'", "'reports'"]) {
      expect(sql).toContain(code);
    }
    expect(sql).toContain("group_name = 'reports'");
    expect(sql).toContain("path = '/'");
    expect(sql).toContain("path = '/bao-cao'");
    expect(sql).toContain("path LIKE '/bao-cao/%'");
    expect(sql).not.toContain("'/bao-cao%'");
    expect(sql).toContain("/nhiem-vu-da-giao");
    expect(sql).toContain("/nhiem-vu-duoc-giao");
    expect(sql).toContain("/danh-gia");

    // Cleans task.% permissions (escaped %% for PostgreSQL format()) and clears dangling defaultFeatureId
    expect(sql).toContain("code LIKE ''task.%%''");
    expect(sql).toContain("DELETE FROM %I.role_permissions");
    expect(sql).toContain("system_configs");
    expect(sql).toContain("defaultFeatureId");

    // Step 5 must run ONCE after END LOOP and match deleted legacy feature UUIDs (safe on multi-schema DBs)
    const endLoopIdx = sql.search(/END\s+LOOP\s*;/i);
    const updateSystemConfigsIdx = sql.search(/UPDATE\s+public\.system_configs/i);
    expect(endLoopIdx).toBeGreaterThan(-1);
    expect(updateSystemConfigsIdx).toBeGreaterThan(endLoopIdx);
    expect(sql).toContain("deleted_legacy_features");
  });

  it("regenerated OpenAPI artifact has no removed /workflow or /report paths", () => {
    const openapiPath = path.join(BE_ROOT, "docs/generated/openapi.json");
    const openapi = JSON.parse(readFileSync(openapiPath, "utf8")) as {
      paths?: Record<string, unknown>;
    };

    const strayPaths = Object.keys(openapi.paths ?? {}).filter(
      (routePath) => routePath.startsWith("/workflow/") || routePath.startsWith("/report/")
    );
    expect(strayPaths).toEqual([]);
  });

  it("registers 0027_remove_legacy_task_metadata in Drizzle _journal.json", () => {
    const journalPath = path.join(BE_ROOT, "drizzle/meta/_journal.json");
    const journal = JSON.parse(readFileSync(journalPath, "utf8")) as {
      entries: Array<{ idx: number; tag: string }>;
    };

    const entry = journal.entries.find((item) => item.tag === "0027_remove_legacy_task_metadata");
    expect(entry).toBeDefined();
    expect(entry?.idx).toBe(14);
  });

  it("removes legacy task/report/dashboard features from seed-features.ts", () => {
    const seedFeaturesPath = path.join(BE_ROOT, "scripts/seed-features.ts");
    const content = readFileSync(seedFeaturesPath, "utf8");

    expect(content).not.toContain('code: "dashboard"');
    expect(content).not.toContain("assigned_tasks");
    expect(content).not.toContain("received_tasks");
    expect(content).not.toContain('code: "evaluations"');
    expect(content).not.toContain('code: "reports"');
    expect(content).not.toContain('groupName: "reports"');
    expect(content).not.toContain("task.view");
  });

  it("removes task.* permissions from rbac.ts seed while keeping document, file, and notification", () => {
    const rbacSeedPath = path.join(BE_ROOT, "src/services/db/seeds/rbac.ts");
    const content = readFileSync(rbacSeedPath, "utf8");

    expect(content).not.toContain('"task.');
    expect(content).toContain('"document.view"');
    expect(content).toContain('"file.view"');
    expect(content).toContain('"notification.view"');
  });
});
