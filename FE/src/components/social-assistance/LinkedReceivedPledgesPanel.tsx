"use client";

import type { LinkedReceivedPledge, SocialAssistancePledgeStatus } from "@/types/social-assistance";
import { Empty, Tag, Typography } from "antd";
import dayjs from "dayjs";
import { Building2, HandHeart, MessageSquareText, Phone, UserRound } from "lucide-react";

const PLEDGE_STATUS_LABELS: Record<SocialAssistancePledgeStatus, string> = {
    PENDING_REVIEW: "Chờ xác nhận",
    REVIEWED: "Đã liên hệ",
    RECEIVED: "Đã tiếp nhận",
    RECONCILED: "Đã đối soát",
    REJECTED: "Từ chối"
};

const PLEDGE_STATUS_COLORS: Record<SocialAssistancePledgeStatus, string> = {
    PENDING_REVIEW: "gold",
    REVIEWED: "blue",
    RECEIVED: "green",
    RECONCILED: "cyan",
    REJECTED: "red"
};

const formatDateTime = (value?: string | null) => {
    if (!value) return "—";
    const parsed = dayjs(value);
    return parsed.isValid() ? parsed.format("DD/MM/YYYY HH:mm") : value;
};

export function summarizeLinkedPledges(pledges: LinkedReceivedPledge[] | undefined) {
    const list = pledges ?? [];
    let cashAmount = 0;
    let inKindCount = 0;
    for (const item of list) {
        if (item.pledgeType === "CASH" && item.amount != null && item.amount > 0) {
            cashAmount += item.amount;
        } else if (item.pledgeType === "IN_KIND") {
            inKindCount += 1;
        }
    }
    return {
        count: list.length,
        cashAmount,
        inKindCount
    };
}

type SummaryCellProps = {
    pledges?: LinkedReceivedPledge[];
    totalCount?: number;
    totalCashAmount?: number;
    onOpen?: () => void;
};

export function LinkedReceivedPledgesSummaryCell({
    pledges,
    totalCount,
    totalCashAmount,
    onOpen
}: SummaryCellProps) {
    const summary = summarizeLinkedPledges(pledges);
    const count = totalCount ?? summary.count;
    const cashAmount = totalCashAmount ?? summary.cashAmount;
    const inKindCount = summary.inKindCount;

    if (count <= 0) {
        return (
            <span className="inline-flex items-center rounded-md bg-slate-50 px-2 py-0.5 text-xs text-slate-400 ring-1 ring-slate-200/70">
                Chưa có
            </span>
        );
    }

    const content = (
        <div className="inline-flex max-w-full flex-col items-start rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-1.5 text-left transition hover:border-emerald-400 hover:bg-emerald-50">
            <div className="flex items-center gap-1 text-xs font-semibold text-emerald-800">
                <HandHeart size={13} className="shrink-0 text-emerald-600" />
                <span>{count} lượt tiếp nhận</span>
            </div>
            {cashAmount > 0 ? (
                <div className="mt-0.5 text-xs font-bold tabular-nums text-emerald-700">
                    {cashAmount.toLocaleString("vi-VN")} đ
                    {inKindCount > 0 ? ` + ${inKindCount} hiện vật` : ""}
                </div>
            ) : (
                <div className="mt-0.5 text-[11px] font-medium text-emerald-700">
                    {inKindCount > 0 ? `${inKindCount} lượt hiện vật` : "Xem chi tiết"}
                </div>
            )}
        </div>
    );

    if (!onOpen) return content;

    return (
        <button type="button" onClick={onOpen} className="max-w-full cursor-pointer text-left">
            {content}
        </button>
    );
}

type ListProps = {
    pledges?: LinkedReceivedPledge[];
    emptyText?: string;
    compact?: boolean;
};

export function LinkedReceivedPledgesList({
    pledges,
    emptyText = "Chưa có lượt ủng hộ nào được xác nhận tiếp nhận.",
    compact = false
}: ListProps) {
    const list = pledges ?? [];
    const summary = summarizeLinkedPledges(list);

    if (list.length === 0) {
        return compact ? (
            <p className="!m-0 text-xs text-slate-500">{emptyText}</p>
        ) : (
            <Empty description={emptyText} className="my-6" />
        );
    }

    return (
        <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-3 py-2 text-xs">
                <span className="font-semibold text-emerald-900">
                    Tổng cộng: {summary.count} lượt ủng hộ đã tiếp nhận
                </span>
                <span className="font-bold tabular-nums text-emerald-700">
                    {summary.cashAmount > 0 ? `${summary.cashAmount.toLocaleString("vi-VN")} đ` : ""}
                    {summary.cashAmount > 0 && summary.inKindCount > 0 ? " · " : ""}
                    {summary.inKindCount > 0 ? `${summary.inKindCount} lượt hiện vật` : ""}
                </span>
            </div>

            <div className="space-y-2">
                {list.map((pledge) => (
                    <div
                        key={pledge.id}
                        className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-2xs"
                    >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-sm font-semibold text-slate-900">{pledge.donorName}</span>
                                    <Tag
                                        color={pledge.donorType === "ORGANIZATION" ? "purple" : "blue"}
                                        className="!m-0 !inline-flex !items-center !gap-1 !text-[11px]"
                                    >
                                        {pledge.donorType === "ORGANIZATION" ? <Building2 size={11} /> : <UserRound size={11} />}
                                        {pledge.donorType === "ORGANIZATION" ? "Tổ chức" : "Cá nhân"}
                                    </Tag>
                                    <Tag color={PLEDGE_STATUS_COLORS[pledge.status]} className="!m-0 !text-[11px]">
                                        {PLEDGE_STATUS_LABELS[pledge.status]}
                                    </Tag>
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-slate-500">
                                    {pledge.contactPhone ? (
                                        <span className="inline-flex items-center gap-1 font-mono text-slate-600">
                                            <Phone size={11} />
                                            <Typography.Text copyable className="!text-xs">
                                                {pledge.contactPhone}
                                            </Typography.Text>
                                        </span>
                                    ) : null}
                                    <span>Tiếp nhận: {formatDateTime(pledge.receivedAt)}</span>
                                </div>
                            </div>
                            <div className="shrink-0 text-right">
                                {pledge.pledgeType === "CASH" && pledge.amount != null ? (
                                    <div className="text-sm font-bold tabular-nums text-emerald-700">
                                        {pledge.amount.toLocaleString("vi-VN")} đ
                                    </div>
                                ) : (
                                    <Tag color="teal" className="!m-0">Hiện vật</Tag>
                                )}
                            </div>
                        </div>

                        {pledge.pledgeType === "IN_KIND" && pledge.itemDescription ? (
                            <p className="!mb-0 !mt-1.5 rounded-md bg-slate-50 px-2.5 py-1.5 text-slate-700">
                                {pledge.itemDescription}
                            </p>
                        ) : null}

                        {pledge.donorNote ? (
                            <div className="mt-2 flex items-start gap-1.5 rounded-md border border-amber-200/80 bg-amber-50/70 px-2.5 py-1.5 text-amber-950">
                                <MessageSquareText size={13} className="mt-0.5 shrink-0 text-amber-600" />
                                <span className="whitespace-pre-wrap leading-5">{pledge.donorNote}</span>
                            </div>
                        ) : null}
                    </div>
                ))}
            </div>
        </div>
    );
}
