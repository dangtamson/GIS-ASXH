import { db } from "@/services/db/drizzle.ts";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  expandOrganizationDescendants,
  getAccountOrganizationIds
} from "./organizationScope.ts";

vi.mock("@/services/db/drizzle.ts", () => ({
  db: {
    select: vi.fn()
  }
}));

const mockSelectExecute = (rows: unknown[]) => {
  const execute = vi.fn().mockResolvedValue(rows);
  const where = vi.fn().mockReturnValue({ execute });
  const from = vi.fn().mockReturnValue({ where });
  vi.mocked(db.select).mockReturnValueOnce({ from } as never);
  return { from, where, execute };
};

describe("organizationScope", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("expandOrganizationDescendants", () => {
    it("returns all transitive child UUIDs from a parent-child tree without duplicates", async () => {
      mockSelectExecute([
        { uuid: "org-root", parentId: null },
        { uuid: "org-child-1", parentId: "org-root" },
        { uuid: "org-child-2", parentId: "org-root" },
        { uuid: "org-grandchild", parentId: "org-child-1" },
        { uuid: "org-other", parentId: null }
      ]);

      const result = await expandOrganizationDescendants("ws-1", ["org-root", "org-child-1"]);

      expect(result).toEqual(["org-root", "org-child-1", "org-child-2", "org-grandchild"]);
    });

    it("terminates safely when organization rows contain a parent-child cycle", async () => {
      mockSelectExecute([
        { uuid: "org-a", parentId: "org-b" },
        { uuid: "org-b", parentId: "org-a" }
      ]);

      const result = await expandOrganizationDescendants("ws-1", ["org-a"]);

      expect(result).toEqual(["org-a", "org-b"]);
    });

    it("returns input without querying DB when workspaceId or organizationIds is empty", async () => {
      expect(await expandOrganizationDescendants("", ["org-a"])).toEqual(["org-a"]);
      expect(await expandOrganizationDescendants("ws-1", [])).toEqual([]);
      expect(db.select).not.toHaveBeenCalled();
    });
  });

  describe("getAccountOrganizationIds", () => {
    it("filters out blank or null organizationId values and trims UUIDs", async () => {
      mockSelectExecute([
        { organizationId: "  org-1  " },
        { organizationId: null },
        { organizationId: "   " },
        { organizationId: "org-2" }
      ]);

      const result = await getAccountOrganizationIds("acc-1", "ws-1");

      expect(result).toEqual(["org-1", "org-2"]);
    });

    it("returns [] without querying DB when accountId or workspaceId is empty", async () => {
      expect(await getAccountOrganizationIds("", "ws-1")).toEqual([]);
      expect(await getAccountOrganizationIds("acc-1", "")).toEqual([]);
      expect(db.select).not.toHaveBeenCalled();
    });
  });
});
