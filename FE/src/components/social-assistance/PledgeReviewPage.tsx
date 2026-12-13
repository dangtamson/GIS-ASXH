"use client";

import { api } from "@/lib/api";
import { endpoints } from "@/lib/endpoints";
import { SocialAssistancePage, SocialAssistanceToolbar } from "./SocialAssistanceLayout";
import type { SocialAssistancePledge, SocialAssistancePledgeStatus } from "@/types/social-assistance";
import { Alert, App, Button, Drawer, Empty, Input, InputNumber, Select, Space, Spin, Table, Tag, Typography } from "antd";
import type { TableColumnsType } from "antd";
import { Check, HandHeart, RotateCw, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

const STATUS_OPTIONS: Array<{ value: SocialAssistancePledgeStatus | ""; label: string }> = [
    { value: "", label: "Tất cả trạng thái" },
    { value: "PENDING_REVIEW", label: "Chờ xác nhận" },
    { value: "REVIEWED", label: "Đã liên hệ" },
    { value: "RECEIVED", label: "Đã tiếp nhận" },
    { value: "RECONCILED", label: "Đã hoàn tất" },
    { value: "REJECTED", label: "Từ chối" }
];

const STATUS_COLORS: Record<SocialAssistancePledgeStatus, string> = {
    PENDING_REVIEW: "gold",
    REVIEWED: "blue",
    RECEIVED: "green",
    RECONCILED: "cyan",
    REJECTED: "red"
};
const STATUS_LABELS: Record<SocialAssistancePledgeStatus, string> = {
    PENDING_REVIEW: "Chờ xác nhận",
    REVIEWED: "Đã liên hệ",
    RECEIVED: "Đã tiếp nhận",
    RECONCILED: "Đã hoàn tất",
    REJECTED: "Từ chối"
};
const formatCurrency = (amount: number | null) => amount == null ? "—" : `${amount.toLocaleString("vi-VN")} đ`;

type ResponseData = { items: SocialAssistancePledge[] };

export default function PledgeReviewPage() {
    const { message } = App.useApp();
    const [items, setItems] = useState<SocialAssistancePledge[]>([]);
    const [selected, setSelected] = useState<SocialAssistancePledge | null>(null);
    const [statusFilter, setStatusFilter] = useState<SocialAssistancePledgeStatus | "">("");
    const [receivedAmount, setReceivedAmount] = useState<number | null>(null);
    const [receivedDescription, setReceivedDescription] = useState("");
    const [internalNote, setInternalNote] = useState("");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [search, setSearch] = useState("");

    const visibleItems = items.filter((item) =>
        `${item.donorName} ${item.donorAddress ?? ""} ${item.programTitle ?? ""} ${item.contactPhone} ${item.itemDescription ?? ""}`
            .toLocaleLowerCase("vi")
            .includes(search.trim().toLocaleLowerCase("vi"))
    );

    const loadPledges = useCallback(async (nextStatus: SocialAssistancePledgeStatus | "") => {
        setLoading(true);
        setError(null);
        const params = new URLSearchParams();
        if (nextStatus) params.set("status", nextStatus);
        try {
            const suffix = params.size ? `?${params.toString()}` : "";
            const response = await api.get<ResponseData>(`${endpoints.socialAssistance.pledges}${suffix}`);
            setItems(response.items ?? []);
        } catch (loadError) {
            setError(loadError instanceof Error ? loadError.message : "Không thể tải danh sách đăng ký ủng hộ.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { void loadPledges(""); }, [loadPledges]);

    const openPledge = (pledge: SocialAssistancePledge) => {
        setSelected(pledge);
        setReceivedAmount(pledge.receivedAmount ?? pledge.pledgedAmount ?? null);
        setReceivedDescription(pledge.receivedDescription ?? pledge.itemDescription ?? "");
        setInternalNote(pledge.internalNote ?? "");
    };

    const updateStatus = async (status: SocialAssistancePledgeStatus) => {
        if (!selected) return;
        const payload = {
            status,
            receivedAmount: selected.pledgeType === "CASH" ? receivedAmount ?? undefined : undefined,
            receivedDescription: selected.pledgeType === "IN_KIND" ? receivedDescription.trim() || undefined : undefined,
            internalNote: internalNote.trim() || undefined
        };
        setSaving(true);
        try {
            const response = await api.patch<{ item: SocialAssistancePledge }>(
                endpoints.socialAssistance.pledgeReconcile(selected.id),
                payload
            );
            setSelected(response.item);
            message.success("Đã cập nhật đăng ký ủng hộ.");
            await loadPledges(statusFilter);
        } catch (saveError) {
            message.error(saveError instanceof Error ? saveError.message : "Không thể cập nhật đăng ký ủng hộ.");
        } finally {
            setSaving(false);
        }
    };

    const columns: TableColumnsType<SocialAssistancePledge> = [
        {
            title: "Tên nhà tài trợ",
            dataIndex: "donorName",
            key: "donorName",
            width: 220,
            render: (name: string, row) => (
                <button className="text-left font-medium text-blue-700 hover:underline" onClick={() => openPledge(row)}>
                    {name}
                    <span className="mt-0.5 block text-xs font-normal text-slate-500">
                        {row.donorType === "ORGANIZATION" ? "Tổ chức / Doanh nghiệp" : "Cá nhân"}
                    </span>
                </button>
            )
        },
        {
            title: "Địa chỉ",
            dataIndex: "donorAddress",
            key: "donorAddress",
            width: 220,
            render: (address?: string | null) => address || "—"
        },
        {
            title: "SĐT",
            dataIndex: "contactPhone",
            key: "contactPhone",
            width: 130
        },
        {
            title: "Nội dung đăng ký hỗ trợ",
            key: "content",
            width: 260,
            render: (_, row) => (
                <div>
                    <div className="font-medium text-slate-800">{row.programTitle || "Chương trình ASXH"}</div>
                    <div className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                        {row.pledgeType === "CASH"
                            ? "Ủng hộ bằng tiền mặt"
                            : (row.itemDescription || "Ủng hộ bằng hiện vật")}
                    </div>
                </div>
            )
        },
        {
            title: "Số tiền hỗ trợ",
            dataIndex: "pledgedAmount",
            key: "pledgedAmount",
            width: 150,
            align: "right",
            render: (_value: number | null, row) => (
                row.pledgeType === "CASH"
                    ? <span className="font-semibold text-emerald-700">{formatCurrency(row.pledgedAmount)}</span>
                    : <Tag>Hiện vật</Tag>
            )
        },
        {
            title: "Trạng thái",
            dataIndex: "status",
            key: "status",
            width: 155,
            render: (status: SocialAssistancePledgeStatus) => (
                <Tag color={STATUS_COLORS[status]}>{STATUS_LABELS[status]}</Tag>
            )
        }
    ];

    return (
        <SocialAssistancePage title="Đăng ký ủng hộ" icon={HandHeart} actions={
            <Button icon={<RotateCw size={15} />} loading={loading} onClick={() => void loadPledges(statusFilter)}>Làm mới</Button>
        }>
            {error ? <Alert type="error" showIcon message={error} /> : null}
            <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                <SocialAssistanceToolbar>
                    <Input aria-label="Tìm đăng ký ủng hộ" prefix={<Search size={16} className="text-gray-400" />} allowClear placeholder="Nhà tài trợ, địa chỉ, SĐT, chương trình" value={search} onChange={(event) => setSearch(event.target.value)} />
                    <Select aria-label="Trạng thái đăng ký ủng hộ" value={statusFilter} options={STATUS_OPTIONS} onChange={(value) => { setStatusFilter(value); void loadPledges(value); }} />
                    <span className="self-center text-sm text-gray-500">{visibleItems.length} đăng ký ủng hộ</span>
                </SocialAssistanceToolbar>
                <Spin spinning={loading}>
                    <Table rowKey="id" columns={columns} dataSource={visibleItems} pagination={{ pageSize: 25, hideOnSinglePage: true }} scroll={{ x: 1120 }} locale={{ emptyText: <Empty description="Không có đăng ký ủng hộ phù hợp" /> }} />
                </Spin>
            </section>
            <Drawer title={selected?.donorName ?? "Chi tiết đăng ký ủng hộ"} open={Boolean(selected)} onClose={() => setSelected(null)} zIndex={1050} width="min(560px, calc(100vw - 24px))">
                {selected ? (
                    <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <Tag color={STATUS_COLORS[selected.status]}>{STATUS_LABELS[selected.status]}</Tag>
                            <Typography.Text type="secondary">{selected.programTitle}</Typography.Text>
                        </div>
                        <dl className="grid gap-4 break-words rounded-lg bg-gray-50 p-4 text-sm sm:grid-cols-2">
                            <div><dt className="text-xs text-slate-500">Số điện thoại</dt><dd className="mt-1 font-medium">{selected.contactPhone}</dd></div>
                            <div><dt className="text-xs text-slate-500">Email</dt><dd className="mt-1">{selected.contactEmail || "—"}</dd></div>
                            <div className="sm:col-span-2"><dt className="text-xs text-slate-500">Địa chỉ</dt><dd className="mt-1">{selected.donorAddress || "—"}</dd></div>
                            <div className="sm:col-span-2"><dt className="text-xs text-slate-500">Nội dung đăng ký hỗ trợ</dt><dd className="mt-1 font-medium">{selected.pledgeType === "CASH" ? formatCurrency(selected.pledgedAmount) : selected.itemDescription}</dd></div>
                        </dl>
                        {(selected.status === "PENDING_REVIEW" || selected.status === "REVIEWED") && selected.pledgeType === "CASH" ? (
                            <InputNumber
                                className="!w-full"
                                style={{ width: "100%" }}
                                min={1}
                                step={100000}
                                value={receivedAmount ?? undefined}
                                onChange={(value) => setReceivedAmount(typeof value === "number" ? value : null)}
                                formatter={(value) => (value == null ? "" : `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ","))}
                                parser={(value) => Number((value ?? "").replace(/[^\d]/g, "")) || 0}
                                addonAfter="đ"
                                placeholder="Số tiền thực nhận (VD: 5,000,000)"
                            />
                        ) : null}
                        {(selected.status === "PENDING_REVIEW" || selected.status === "REVIEWED") && selected.pledgeType === "IN_KIND" ? (
                            <Input.TextArea value={receivedDescription} onChange={(event) => setReceivedDescription(event.target.value)} placeholder="Hiện vật thực nhận" autoSize={{ minRows: 2, maxRows: 4 }} />
                        ) : null}
                        {selected.status !== "RECONCILED" && selected.status !== "REJECTED" ? (
                            <Input.TextArea value={internalNote} onChange={(event) => setInternalNote(event.target.value)} placeholder="Ghi chú nội bộ (không bắt buộc)" autoSize={{ minRows: 2, maxRows: 4 }} />
                        ) : null}
                        <Space wrap>
                            {selected.status === "PENDING_REVIEW" || selected.status === "REVIEWED" ? (
                                <>
                                    <Button type="primary" icon={<Check size={15} />} loading={saving} onClick={() => void updateStatus("RECEIVED")}>
                                        Xác nhận đã tiếp nhận
                                    </Button>
                                    {selected.status === "PENDING_REVIEW" ? (
                                        <Button loading={saving} onClick={() => void updateStatus("REVIEWED")}>
                                            Đánh dấu đã liên hệ
                                        </Button>
                                    ) : null}
                                    <Button danger loading={saving} onClick={() => void updateStatus("REJECTED")}>
                                        Từ chối
                                    </Button>
                                </>
                            ) : null}
                            {selected.status === "RECEIVED" ? (
                                <Button type="primary" icon={<Check size={15} />} loading={saving} onClick={() => void updateStatus("RECONCILED")}>
                                    Hoàn tất đối soát
                                </Button>
                            ) : null}
                        </Space>
                    </div>
                ) : null}
            </Drawer>
        </SocialAssistancePage>
    );
}
