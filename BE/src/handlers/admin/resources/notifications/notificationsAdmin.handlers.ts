import { HttpErrors, HttpStatusCode } from "@/helpers/Http.ts";
import { asyncHandler } from "@/helpers/request.ts";
import { apiResponse } from "@/helpers/response.ts";
import { userNotifications } from "@/schema.ts";
import { db } from "@/services/db/drizzle.ts";
import { and, eq, isNull, or } from "drizzle-orm";
import type { Request, Response } from "express";
import { z } from "zod";

const markReadSchema = z.object({
  userNotificationId: z.uuid().optional(),
  notificationId: z.uuid().optional()
});

/**
 * Mark unread notifications as read for current user
 */
export const markUserNotificationsReadAdmin = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.workspaceId?.trim();
    if (!workspaceId) {
      const response = apiResponse.error(
        HttpErrors.MissingParameter("x-workspace-id header")
      );
      res.status(response.code).send(response);
      return;
    }

    const userId = req.accountId;
    if (!userId) {
      const response = apiResponse.error(HttpErrors.Unauthorized("User not authenticated"));
      res.status(response.code).send(response);
      return;
    }

    const parsed = markReadSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const response = apiResponse.error(
        HttpErrors.ValidationFailed(parsed.error.message)
      );
      res.status(response.code).send(response);
      return;
    }

    try {
      const { userNotificationId, notificationId } = parsed.data;
      const conditions = [
        or(eq(userNotifications.workspaceId, workspaceId), isNull(userNotifications.workspaceId)),
        eq(userNotifications.userId, userId),
        eq(userNotifications.isRead, false)
      ];

      if (userNotificationId) {
        conditions.push(eq(userNotifications.uuid, userNotificationId));
      }

      if (notificationId) {
        conditions.push(eq(userNotifications.notificationId, notificationId));
      }

      const unreadRows = await db
        .update(userNotifications)
        .set({
          isRead: true,
          readAt: new Date()
        })
        .where(and(...conditions))
        .returning({ id: userNotifications.uuid });

      const response = apiResponse.success(
        HttpStatusCode.OK,
        {
          workspaceId,
          userId,
          markedRead: unreadRows.length
        },
        "Notifications marked as read"
      );

      res.status(response.code).send(response);
    } catch (error) {
      const response = apiResponse.error(
        HttpErrors.InternalError(
          `Failed to mark notifications as read: ${error instanceof Error ? error.message : String(error)}`
        )
      );
      res.status(response.code).send(response);
    }
  }
);

export default {
  markUserNotificationsReadAdmin
};
