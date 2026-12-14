import { api } from "@/lib/api";
import { endpoints } from "@/lib/endpoints";
import { getNotificationHref as resolveNotificationHref } from "./notification-href";

export type NotificationItem = {
    uuid: string;
    workspaceId?: string | null;
    title?: string | null;
    message?: string | null;
    type?: string | null;
    status?: string | null;
    metadata?: Record<string, unknown> | null;
    created_at?: string | Date | null;
    userNotificationId?: string;
    isRead?: boolean;
    readAt?: string | Date | null;
    deliveredAt?: string | Date | null;
};

export type NotificationListResult = {
    items: NotificationItem[];
    pagination: {
        page: number;
        limit: number;
        total: number;
        pages: number;
    };
};

type NotificationListResponse = {
    items?: NotificationItem[];
    pagination?: {
        page?: number;
        limit?: number;
        total?: number;
        pages?: number;
    };
};

function toQuery(params: Record<string, string | number | boolean | undefined>): string {
    const query = new URLSearchParams();

    Object.entries(params).forEach(([key, value]) => {
        if (value === undefined) {
            return;
        }

        query.set(key, String(value));
    });

    const asString = query.toString();
    return asString ? `?${asString}` : "";
}

export const NOTIFICATIONS_UPDATED_EVENT = "agy:notifications-updated";

export function emitNotificationsUpdated(): void {
    if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent(NOTIFICATIONS_UPDATED_EVENT));
    }
}

export async function fetchMyNotifications(params?: {
    page?: number;
    limit?: number;
    isRead?: boolean;
    type?: string;
}): Promise<NotificationListResult> {
    const page = params?.page ?? 1;
    const limit = params?.limit ?? 10;

    const query = toQuery({
        onlyMine: true,
        page,
        limit,
        sortBy: "created_at",
        sortOrder: "desc",
        isRead: params?.isRead,
        type: params?.type
    });

    const raw = await api.get<NotificationListResponse>(`${endpoints.admin.notifications}${query}`);
    const items = Array.isArray(raw?.items) ? raw.items : [];

    return {
        items,
        pagination: {
            page: Number(raw?.pagination?.page ?? page),
            limit: Number(raw?.pagination?.limit ?? limit),
            total: Number(raw?.pagination?.total ?? items.length),
            pages: Number(raw?.pagination?.pages ?? 1)
        }
    };
}

export async function markAllMyNotificationsRead(): Promise<number> {
    const payload = await api.post<{ markedRead?: number }>(endpoints.admin.notificationMarkRead);
    emitNotificationsUpdated();
    return Number(payload?.markedRead ?? 0);
}

export async function markMyNotificationRead(input: {
    userNotificationId?: string;
    notificationId?: string;
}): Promise<number> {
    const payload = await api.post<{ markedRead?: number }>(
        endpoints.admin.notificationMarkRead,
        {
            userNotificationId: input.userNotificationId,
            notificationId: input.notificationId
        }
    );

    emitNotificationsUpdated();
    return Number(payload?.markedRead ?? 0);
}

export function formatNotificationRelativeTime(value?: string | Date | null): string {
    if (!value) {
        return "Vừa xong";
    }

    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) {
        return "Vừa xong";
    }

    const diffSeconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));

    if (diffSeconds < 60) {
        return "Vừa xong";
    }

    if (diffSeconds < 3600) {
        const minutes = Math.floor(diffSeconds / 60);
        return `${minutes} phút trước`;
    }

    if (diffSeconds < 86400) {
        const hours = Math.floor(diffSeconds / 3600);
        return `${hours} giờ trước`;
    }

    if (diffSeconds < 604800) {
        const days = Math.floor(diffSeconds / 86400);
        return `${days} ngày trước`;
    }

    return date.toLocaleDateString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
    });
}

export function getNotificationTitle(item: NotificationItem): string {
    return (item.title || "Thông báo").trim();
}

export function getNotificationMessage(item: NotificationItem): string {
    return (item.message || "Không có nội dung").trim();
}

export function getNotificationHref(item: NotificationItem): string | null {
    return resolveNotificationHref(item.metadata);
}
