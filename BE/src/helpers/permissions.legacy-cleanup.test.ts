import { describe, expect, it } from "vitest";
import { API_ROUTES, PERMISSION_CODES, permissions } from "./permissions.ts";

describe("legacy task management cleanup in permissions", () => {
  it("removes all workflow, task report, and task due-soon notification routes", () => {
    const routes = Object.values(API_ROUTES);
    const forbiddenPrefixes = [
      "/workflow/",
      "/report/",
      "/admin/notifications/trigger-due-soon",
      "/admin/notifications/stats"
    ];

    const stray = routes.filter((route) =>
      forbiddenPrefixes.some((prefix) => route.startsWith(prefix))
    );

    expect(stray).toEqual([]);
  });

  it("removes all task.* permission codes", () => {
    const codes = Object.values(PERMISSION_CODES);
    const stray = codes.filter((code) => code.startsWith("task."));

    expect(stray).toEqual([]);
  });

  it("preserves documents, files (including AI summary), and base notifications routes and permissions", () => {
    expect(API_ROUTES.adminDocuments).toBe("/content/documents");
    expect(API_ROUTES.adminFiles).toBe("/content/files");
    expect(API_ROUTES.adminFileSummary).toBe("/content/files/:id/summary");
    expect(API_ROUTES.adminNotifications).toBe("/content/notifications");
    expect(API_ROUTES.adminNotificationMarkRead).toBe("/admin/notifications/mark-read");

    expect(permissions.has(API_ROUTES.adminDocuments)).toBe(true);
    expect(permissions.has(API_ROUTES.adminFiles)).toBe(true);
    expect(permissions.has(API_ROUTES.adminFileSummary)).toBe(true);
    expect(permissions.has(API_ROUTES.adminNotifications)).toBe(true);
    expect(permissions.has(API_ROUTES.adminNotificationMarkRead)).toBe(true);

    expect(PERMISSION_CODES.DocumentView).toBe("document.view");
    expect(PERMISSION_CODES.FileView).toBe("file.view");
    expect(PERMISSION_CODES.NotificationView).toBe("notification.view");
    expect(PERMISSION_CODES.NotificationUpdate).toBe("notification.update");
  });
});
