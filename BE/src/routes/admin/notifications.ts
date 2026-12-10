import { markUserNotificationsReadAdmin } from "@/handlers/admin/resources/notifications/index.ts";
import type { Application, RequestHandler } from "express";

export function setupNotificationAdminRoutes(
  app: Application,
  guards?: readonly RequestHandler[]
) {
  const adminGuards = guards || [];

  /**
   * POST /admin/notifications/mark-read
   * Mark all unread notifications as read for current user
   * Requires: notification.update permission
   */
  app.post(
    "/admin/notifications/mark-read",
    ...adminGuards,
    markUserNotificationsReadAdmin
  );
}
