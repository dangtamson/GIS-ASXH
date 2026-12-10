import { describe, expect, it } from "vitest";
import { PERMISSION_CODES } from "./permissions.ts";
import { PERMISSION_LABELS_VI, resolvePermissionLabelVi } from "./permissionLabels.ts";

describe("Vietnamese permission labels", () => {
  it("provides Vietnamese name and description for every active permission code", () => {
    const activeCodes = Object.values(PERMISSION_CODES).filter((code) => code !== PERMISSION_CODES.OwnerOnly);

    const missing: string[] = [];
    const englishLooking: string[] = [];

    for (const code of activeCodes) {
      const entry = PERMISSION_LABELS_VI[code];
      if (!entry || !entry.name.trim() || !entry.description.trim()) {
        missing.push(code);
        continue;
      }

      if (/^(View|Create|Update|Delete|Manage|Publish|Read|Auto-synced)\b/i.test(entry.name) ||
          /^(View|Create|Update|Delete|Manage|Publish|Read|Auto-synced)\b/i.test(entry.description)) {
        englishLooking.push(code);
      }
    }

    expect(missing).toEqual([]);
    expect(englishLooking).toEqual([]);
  });

  it("falls back to a Vietnamese description for unknown permission codes", () => {
    const label = resolvePermissionLabelVi("custom.module.approve");
    expect(label.name).toContain("custom.module.approve");
    expect(label.description).not.toMatch(/Auto-synced/i);
  });
});
