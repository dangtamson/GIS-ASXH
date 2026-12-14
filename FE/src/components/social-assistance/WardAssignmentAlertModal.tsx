"use client";

import { isAuthenticated } from "@/lib/auth";
import {
    fetchMyNotifications,
    formatNotificationRelativeTime,
    getNotificationHref,
    getNotificationMessage,
    getNotificationTitle,
    markMyNotificationRead,
    NOTIFICATIONS_UPDATED_EVENT,
    type NotificationItem
} from "@/lib/notifications";
import { getSocialAssistanceCategoryLabel } from "@/lib/social-assistance-utils";
import { Button, Modal, Tag } from "antd";
import {
    ArrowRight,
    BellRing,
    CheckCheck,
    Clock,
    MapPin,
    Phone,
    User,
    X
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

export const WARD_ASSIGNMENT_ALERT_DISMISSED_KEY = "sa_ward_assignment_alert_dismissed_sig";
const ASSIGNMENT_NOTIFICATION_TYPE = "SOCIAL_ASSISTANCE_ASSIGNMENT";

type AssignmentMeta = {
    requestId?: string;
    receiptCode?: string;
    contactName?: string;
    phone?: string;
    needCategory?: string;
    needDescription?: string | null;
    address?: string | null;
    assignedWardName?: string | null;
    assignmentType?: "SURVEY" | "SUPPORT";
    assignmentNote?: string | null;
};

const getSignature = (items: NotificationItem[]): string =>
    items
        .map((item) => item.userNotificationId || item.uuid)
        .sort()
        .join(",");

export default function WardAssignmentAlertModal() {
    const router = useRouter();
    const [items, setItems] = useState<NotificationItem[]>([]);
    const [open, setOpen] = useState(false);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [markingAll, setMarkingAll] = useState(false);

    const checkUnreadAssignments = useCallback(async () => {
        if (typeof window === "undefined" || !isAuthenticated()) return;
        try {
            const result = await fetchMyNotifications({
                page: 1,
                limit: 10,
                isRead: false,
                type: ASSIGNMENT_NOTIFICATION_TYPE
            });
            const unread = (result.items ?? []).filter((item) => item.isRead === false);
            setItems(unread);
            if (unread.length === 0) {
                setOpen(false);
                return;
            }
            const sig = getSignature(unread);
            const dismissedSig = window.sessionStorage.getItem(WARD_ASSIGNMENT_ALERT_DISMISSED_KEY);
            if (dismissedSig !== sig) {
                setOpen(true);
            }
        } catch {
            // Silently skip if user has no notification permissions or network is temporarily unavailable
        }
    }, []);

    useEffect(() => {
        void checkUnreadAssignments();

        const handleSync = () => {
            void checkUnreadAssignments();
        };
        const handleFocus = () => {
            void checkUnreadAssignments();
        };

        window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, handleSync);
        window.addEventListener("focus", handleFocus);
        const intervalId = window.setInterval(() => {
            void checkUnreadAssignments();
        }, 60_000);

        return () => {
            window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, handleSync);
            window.removeEventListener("focus", handleFocus);
            window.clearInterval(intervalId);
        };
    }, [checkUnreadAssignments]);

    const handleDismiss = () => {
        if (typeof window !== "undefined" && items.length > 0) {
            window.sessionStorage.setItem(WARD_ASSIGNMENT_ALERT_DISMISSED_KEY, getSignature(items));
        }
        setOpen(false);
    };

    const handleOpenRequest = async (item: NotificationItem) => {
        const key = item.userNotificationId || item.uuid;
        const href = getNotificationHref(item) || "/an-sinh/tiep-nhan";
        setBusyId(key);
        try {
            await markMyNotificationRead({
                userNotificationId: item.userNotificationId,
                notificationId: item.uuid
            });
            const remaining = items.filter((entry) => (entry.userNotificationId || entry.uuid) !== key);
            setItems(remaining);
            if (typeof window !== "undefined") {
                if (remaining.length > 0) {
                    window.sessionStorage.setItem(WARD_ASSIGNMENT_ALERT_DISMISSED_KEY, getSignature(remaining));
                } else {
                    window.sessionStorage.removeItem(WARD_ASSIGNMENT_ALERT_DISMISSED_KEY);
                }
            }
        } catch {
            // Proceed to navigation even if mark-read fails transiently
        } finally {
            setBusyId(null);
            setOpen(false);
            router.push(href);
        }
    };

    const handleMarkAllAssignmentsRead = async () => {
        if (markingAll || items.length === 0) return;
        setMarkingAll(true);
        try {
            await Promise.allSettled(
                items.map((item) =>
                    markMyNotificationRead({
                        userNotificationId: item.userNotificationId,
                        notificationId: item.uuid
                    })
                )
            );
            setItems([]);
            if (typeof window !== "undefined") {
                window.sessionStorage.removeItem(WARD_ASSIGNMENT_ALERT_DISMISSED_KEY);
            }
            setOpen(false);
        } finally {
            setMarkingAll(false);
        }
    };

    if (!open || items.length === 0) return null;

    return (
        <Modal
            centered
            open={open}
            onCancel={handleDismiss}
            width={680}
            zIndex={1150}
            closable
            closeIcon={<X size={18} className="text-white/90 transition hover:text-white" />}
            maskClosable
            title={null}
            footer={null}
            styles={{
                body: { padding: 0 },
                container: { padding: 0, overflow: "hidden", borderRadius: 18 }
            }}
        >
            {/* Prominent MTTQ Red-Orange Header */}
            <div className="relative bg-gradient-to-r from-[#7c1d12] via-[#b93815] to-[#d95b16] px-5 py-4 text-white sm:px-6 sm:py-5">
                <div className="flex items-start gap-3.5 pr-8">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/15 text-amber-200 ring-1 ring-white/25 backdrop-blur-xs">
                        <BellRing size={22} className="animate-pulse" />
                    </span>
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <h2 className="!m-0 text-base font-extrabold tracking-tight text-white sm:text-lg">
                                Phân công xử lý yêu cầu hỗ trợ mới
                            </h2>
                            <span className="inline-flex items-center rounded-full bg-amber-300 px-2.5 py-0.5 text-xs font-extrabold text-red-950">
                                {items.length} hồ sơ chưa đọc
                            </span>
                        </div>
                        <p className="!m-0 mt-1 text-xs leading-5 text-orange-50/95 sm:text-sm">
                            Đơn vị của bạn được phân công tiếp nhận và xử lý các yêu cầu hỗ trợ an sinh xã hội dưới đây. Bấm vào từng hồ sơ để xem chi tiết và xử lý ngay.
                        </p>
                    </div>
                </div>
            </div>

            {/* Assigned Request Cards */}
            <div className="max-h-[56vh] space-y-3 overflow-y-auto bg-[#fdfaf7] p-4 sm:p-5">
                {items.map((item) => {
                    const key = item.userNotificationId || item.uuid;
                    const meta = (item.metadata ?? {}) as AssignmentMeta;
                    const assignmentLabel =
                        meta.assignmentType === "SUPPORT" ? "Trực tiếp hỗ trợ" : "Khảo sát xác minh";
                    const categoryLabel = meta.needCategory
                        ? getSocialAssistanceCategoryLabel(meta.needCategory)
                        : null;
                    const isOpening = busyId === key;

                    return (
                        <article
                            key={key}
                            className="rounded-xl border border-orange-200/90 bg-white p-4 shadow-2xs transition hover:border-[#b93815] hover:shadow-sm"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <Tag color={meta.assignmentType === "SUPPORT" ? "green" : "volcano"} className="!m-0 font-semibold">
                                        {assignmentLabel}
                                    </Tag>
                                    {categoryLabel ? (
                                        <Tag color="blue" className="!m-0">
                                            {categoryLabel}
                                        </Tag>
                                    ) : null}
                                    {meta.receiptCode ? (
                                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                            {meta.receiptCode}
                                        </span>
                                    ) : null}
                                </div>
                                <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                                    <Clock size={12} />
                                    {formatNotificationRelativeTime(item.created_at || item.deliveredAt)}
                                </span>
                            </div>

                            {meta.contactName ? (
                                <div className="mt-2.5 space-y-1.5">
                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                                        <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                                            <User size={14} className="text-[#b93815]" />
                                            {meta.contactName}
                                        </span>
                                        {meta.phone ? (
                                            <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-slate-700">
                                                <Phone size={12} className="text-slate-400" />
                                                {meta.phone}
                                            </span>
                                        ) : null}
                                    </div>
                                    {(meta.assignedWardName || meta.address) ? (
                                        <p className="!m-0 flex items-start gap-1.5 text-xs text-slate-600">
                                            <MapPin size={13} className="mt-0.5 shrink-0 text-red-600" />
                                            <span>
                                                {[meta.address, meta.assignedWardName]
                                                    .filter((part, idx, arr) =>
                                                        Boolean(part) &&
                                                        (idx === 0 || !String(arr[0] ?? "").includes(String(part)))
                                                    )
                                                    .join(" · ")}
                                            </span>
                                        </p>
                                    ) : null}
                                    {meta.needDescription ? (
                                        <p className="!m-0 line-clamp-2 text-xs leading-5 text-slate-600">
                                            {meta.needDescription}
                                        </p>
                                    ) : null}
                                    {meta.assignmentNote ? (
                                        <p className="!m-0 rounded-lg bg-orange-50/70 px-2.5 py-1.5 text-xs text-[#9a2810]">
                                            <strong>Ghi chú phân công:</strong> {meta.assignmentNote}
                                        </p>
                                    ) : null}
                                </div>
                            ) : (
                                <div className="mt-2 space-y-1">
                                    <h3 className="!m-0 text-sm font-bold text-slate-900">
                                        {getNotificationTitle(item)}
                                    </h3>
                                    <p className="!m-0 text-xs leading-5 text-slate-600">
                                        {getNotificationMessage(item)}
                                    </p>
                                </div>
                            )}

                            <div className="mt-3 flex justify-end border-t border-slate-100 pt-3">
                                <Button
                                    type="primary"
                                    size="small"
                                    loading={isOpening}
                                    onClick={() => void handleOpenRequest(item)}
                                    className="!rounded-lg !border-[#b93815] !bg-[#b93815] font-semibold hover:!bg-[#93290e]"
                                >
                                    <span className="inline-flex items-center gap-1.5">
                                        <span>Xem chi tiết &amp; Xử lý ngay</span>
                                        <ArrowRight size={14} />
                                    </span>
                                </Button>
                            </div>
                        </article>
                    );
                })}
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-5 py-3.5 sm:px-6">
                <Button
                    size="small"
                    type="text"
                    icon={<CheckCheck size={14} />}
                    loading={markingAll}
                    onClick={() => void handleMarkAllAssignmentsRead()}
                    className="!text-slate-600 hover:!text-[#b93815]"
                >
                    Đánh dấu tất cả đã đọc
                </Button>
                <div className="flex items-center gap-2">
                    <Button onClick={handleDismiss}>Để sau</Button>
                    {items.length === 1 ? (
                        <Button
                            type="primary"
                            loading={busyId === (items[0].userNotificationId || items[0].uuid)}
                            onClick={() => void handleOpenRequest(items[0])}
                            className="!border-[#c81e1e] !bg-[#c81e1e] font-semibold hover:!bg-[#a61818]"
                        >
                            Mở hồ sơ ngay
                        </Button>
                    ) : (
                        <Button
                            type="primary"
                            onClick={() => {
                                handleDismiss();
                                router.push("/an-sinh/tiep-nhan");
                            }}
                            className="!border-[#c81e1e] !bg-[#c81e1e] font-semibold hover:!bg-[#a61818]"
                        >
                            Mở danh sách yêu cầu
                        </Button>
                    )}
                </div>
            </div>
        </Modal>
    );
}
