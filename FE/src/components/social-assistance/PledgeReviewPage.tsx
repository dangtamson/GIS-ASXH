"use client";

import { api } from "@/lib/api";
import { endpoints } from "@/lib/endpoints";
import { getSocialAssistanceCategoryLabel } from "@/lib/social-assistance-utils";
import { SocialAssistancePage, SocialAssistanceToolbar } from "./SocialAssistanceLayout";
import type { SocialAssistancePledge, SocialAssistancePledgeStatus } from "@/types/social-assistance";
import { Alert, App, Button, Drawer, Empty, Input, InputNumber, Select, Spin, Table, Tag, Typography } from "antd";
import type { TableColumnsType } from "antd";
import dayjs from "dayjs";
import { Building2, Calendar, Check, FolderHeart, HandHeart, Mail, MapPin, Phone, RotateCw, Search, User } from "lucide-react";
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
        `${item.donorName} ${item.donorAddress ?? ""} ${item.programTitle ?? ""} ${item.requestContactName ?? ""} ${item.requestReceiptCode ?? ""} ${item.contactPhone} ${item.itemDescription ?? ""}`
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
            setSelected((prev) => ({
                ...response.item,
                programTitle: response.item.programTitle ?? prev?.programTitle,
                requestReceiptCode: response.item.requestReceiptCode ?? prev?.requestReceiptCode,
                requestContactName: response.item.requestContactName ?? prev?.requestContactName,
                requestNeedCategory: response.item.requestNeedCategory ?? prev?.requestNeedCategory,
                requestWardName: response.item.requestWardName ?? prev?.requestWardName
            }));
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
            title: "Chương trình / Trường hợp ủng hộ",
            key: "content",
            width: 280,
            render: (_, row) => (
                <div>
                    {row.requestId ? (
                        <div className="space-y-0.5">
                            <Tag color="volcano" className="!m-0 !text-[11px]">Trường hợp đã xác minh</Tag>
                            <div className="font-semibold text-[#b91c1c]">
                                {row.requestContactName
                                    ? `${row.requestContactName}${row.requestWardName ? ` · ${row.requestWardName}` : ""}`
                                    : (row.requestReceiptCode || "Yêu cầu hỗ trợ")}
                            </div>
                        </div>
                    ) : (
                        <div className="font-semibold text-[#0f5c6e]">{row.programTitle || "Chưa gắn chương trình"}</div>
                    )}
                    <div className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                        {row.pledgeType === "CASH"
                            ? "Ủng hộ tiền mặt / chuyển khoản"
                            : (row.itemDescription || "Ủng hộ hiện vật")}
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
            <Drawer
                title={
                    selected ? (
                        <div className="flex flex-wrap items-center gap-2 pr-2">
                            <span className="text-base font-bold text-slate-900">{selected.donorName}</span>
                            <Tag color={STATUS_COLORS[selected.status]} className="!m-0">
                                {STATUS_LABELS[selected.status]}
                            </Tag>
                        </div>
                    ) : (
                        "Chi tiết đăng ký ủng hộ"
                    )
                }
                open={Boolean(selected)}
                onClose={() => setSelected(null)}
                zIndex={1050}
                width="min(580px, calc(100vw - 24px))"
                footer={
                    selected && selected.status !== "RECONCILED" && selected.status !== "REJECTED" ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 py-1">
                            <div>
                                {selected.status === "PENDING_REVIEW" || selected.status === "REVIEWED" ? (
                                    <Button danger loading={saving} onClick={() => void updateStatus("REJECTED")}>
                                        Từ chối
                                    </Button>
                                ) : null}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                {selected.status === "PENDING_REVIEW" ? (
                                    <Button loading={saving} onClick={() => void updateStatus("REVIEWED")}>
                                        Đánh dấu đã liên hệ
                                    </Button>
                                ) : null}
                                {selected.status === "PENDING_REVIEW" || selected.status === "REVIEWED" ? (
                                    <Button type="primary" icon={<Check size={15} />} loading={saving} onClick={() => void updateStatus("RECEIVED")}>
                                        Xác nhận đã tiếp nhận
                                    </Button>
                                ) : null}
                                {selected.status === "RECEIVED" ? (
                                    <Button type="primary" icon={<Check size={15} />} loading={saving} onClick={() => void updateStatus("RECONCILED")}>
                                        Hoàn tất đối soát
                                    </Button>
                                ) : null}
                            </div>
                        </div>
                    ) : null
                }
            >
                {selected ? (
                    <div className="space-y-4">
                        {/* Section 1: Program & Pledge Summary */}
                        <div className="rounded-xl border border-teal-200/80 bg-gradient-to-br from-teal-50/60 via-white to-slate-50/70 p-4">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="min-w-0 flex-1">
                                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#0f5c6e]">
                                        <FolderHeart size={13} />
                                        {selected.requestId ? "Trường hợp yêu cầu hỗ trợ đã xác minh" : "Chương trình vận động"}
                                    </span>
                                    {selected.requestId ? (
                                        <div className="mt-1 space-y-0.5">
                                            <p className="!m-0 text-sm font-bold leading-snug text-[#b91c1c]">
                                                {selected.requestContactName || "Hồ sơ yêu cầu hỗ trợ"}
                                                {selected.requestWardName ? ` · ${selected.requestWardName}` : ""}
                                            </p>
                                            <p className="!m-0 text-xs text-slate-500">
                                                {selected.requestNeedCategory ? getSocialAssistanceCategoryLabel(selected.requestNeedCategory) : ""}
                                                {selected.requestReceiptCode ? ` · Mã ${selected.requestReceiptCode}` : ""}
                                            </p>
                                        </div>
                                    ) : (
                                        <p className="!mb-0 !mt-1 text-sm font-bold leading-snug text-slate-900">
                                            {selected.programTitle || "Chương trình An sinh xã hội"}
                                        </p>
                                    )}
                                </div>
                                <Tag color={selected.donorType === "ORGANIZATION" ? "geekblue" : "purple"} className="!m-0 inline-flex items-center gap-1">
                                    {selected.donorType === "ORGANIZATION" ? <Building2 size={12} /> : <User size={12} />}
                                    <span>{selected.donorType === "ORGANIZATION" ? "Tổ chức / DN" : "Cá nhân"}</span>
                                </Tag>
                            </div>

                            <div className="mt-3 flex flex-wrap items-end justify-between gap-3 border-t border-teal-100 pt-3">
                                <div>
                                    <span className="block text-xs text-slate-500">
                                        {selected.pledgeType === "CASH" ? "Số tiền đăng ký ủng hộ" : "Hiện vật đăng ký ủng hộ"}
                                    </span>
                                    {selected.pledgeType === "CASH" ? (
                                        <span className="mt-0.5 block font-mono text-xl font-extrabold text-emerald-700">
                                            {formatCurrency(selected.pledgedAmount)}
                                        </span>
                                    ) : (
                                        <p className="!mb-0 !mt-1 text-sm font-semibold text-slate-900">
                                            {selected.itemDescription || "—"}
                                        </p>
                                    )}
                                </div>
                                {selected.createdAt ? (
                                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                                        <Calendar size={13} />
                                        {dayjs(selected.createdAt).format("DD/MM/YYYY HH:mm")}
                                    </span>
                                ) : null}
                            </div>
                        </div>

                        {/* Section 2: Donor Contact Information */}
                        <div className="rounded-xl border border-slate-200 bg-white p-4">
                            <p className="!mb-3 text-xs font-bold uppercase tracking-wide text-slate-500">
                                Thông tin liên hệ nhà tài trợ
                            </p>
                            <dl className="grid gap-3.5 text-sm sm:grid-cols-2">
                                <div>
                                    <dt className="flex items-center gap-1.5 text-xs text-slate-500">
                                        <Phone size={12} />
                                        Số điện thoại
                                    </dt>
                                    <dd className="mt-1 font-medium text-slate-900">
                                        <Typography.Text copyable className="!font-mono !font-semibold !text-slate-900">
                                            {selected.contactPhone}
                                        </Typography.Text>
                                    </dd>
                                </div>
                                <div>
                                    <dt className="flex items-center gap-1.5 text-xs text-slate-500">
                                        <Mail size={12} />
                                        Email
                                    </dt>
                                    <dd className="mt-1 break-all text-slate-800">{selected.contactEmail || "Chưa cung cấp"}</dd>
                                </div>
                                <div className="sm:col-span-2">
                                    <dt className="flex items-center gap-1.5 text-xs text-slate-500">
                                        <MapPin size={12} />
                                        Địa chỉ
                                    </dt>
                                    <dd className="mt-1 text-slate-800">{selected.donorAddress || "Chưa cung cấp"}</dd>
                                </div>
                                {selected.donorNote ? (
                                    <div className="sm:col-span-2 rounded-lg border border-amber-200/80 bg-amber-50/50 px-3 py-2">
                                        <dt className="text-xs font-semibold text-amber-800">Ghi chú từ nhà tài trợ</dt>
                                        <dd className="mt-0.5 whitespace-pre-wrap text-slate-800">{selected.donorNote}</dd>
                                    </div>
                                ) : null}
                            </dl>
                        </div>

                        {/* Section 3: Processing & Receipt Confirmation */}
                        {selected.status !== "RECONCILED" && selected.status !== "REJECTED" ? (
                            <div className="space-y-3.5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                                <p className="!m-0 text-xs font-bold uppercase tracking-wide text-slate-600">
                                    Xác nhận tiếp nhận &amp; ghi chú xử lý
                                </p>

                                {(selected.status === "PENDING_REVIEW" || selected.status === "REVIEWED") && selected.pledgeType === "CASH" ? (
                                    <div>
                                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                                            Số tiền thực nhận (VNĐ) <span className="text-red-500">*</span>
                                        </label>
                                        <InputNumber<number>
                                            className="!w-full font-mono"
                                            style={{ width: "100%" }}
                                            size="large"
                                            min={1}
                                            step={100000}
                                            value={receivedAmount ?? undefined}
                                            onChange={(value) => setReceivedAmount(typeof value === "number" ? value : null)}
                                            formatter={(value) => (value == null ? "" : `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ","))}
                                            parser={(value) => Number((value ?? "").replace(/[^\d]/g, "")) || 0}
                                            suffix="đ"
                                            placeholder="Nhập số tiền thực nhận (VD: 50,000,000)"
                                        />
                                    </div>
                                ) : null}

                                {(selected.status === "PENDING_REVIEW" || selected.status === "REVIEWED") && selected.pledgeType === "IN_KIND" ? (
                                    <div>
                                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                                            Hiện vật thực nhận <span className="text-red-500">*</span>
                                        </label>
                                        <Input.TextArea
                                            value={receivedDescription}
                                            onChange={(event) => setReceivedDescription(event.target.value)}
                                            placeholder="Mô tả số lượng, tình trạng hiện vật đã tiếp nhận..."
                                            autoSize={{ minRows: 2, maxRows: 4 }}
                                        />
                                    </div>
                                ) : null}

                                {selected.status === "RECEIVED" ? (
                                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-sm">
                                        <span className="text-xs text-emerald-700">Đã xác nhận tiếp nhận: </span>
                                        <strong className="font-mono text-emerald-900">
                                            {selected.pledgeType === "CASH"
                                                ? formatCurrency(selected.receivedAmount ?? selected.pledgedAmount)
                                                : (selected.receivedDescription || selected.itemDescription)}
                                        </strong>
                                    </div>
                                ) : null}

                                <div>
                                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                                        Ghi chú nội bộ (không bắt buộc)
                                    </label>
                                    <Input.TextArea
                                        value={internalNote}
                                        onChange={(event) => setInternalNote(event.target.value)}
                                        placeholder="Ghi nhận số biên lai, mã giao dịch ngân hàng hoặc thông tin phối hợp..."
                                        autoSize={{ minRows: 3, maxRows: 5 }}
                                    />
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm">
                                <p className="!m-0 text-xs font-bold uppercase tracking-wide text-slate-500">
                                    Kết quả xử lý
                                </p>
                                {selected.status === "RECONCILED" ? (
                                    <div>
                                        <span className="text-xs text-slate-500">Thực nhận đã đối soát: </span>
                                        <strong className="font-mono text-emerald-700">
                                            {selected.pledgeType === "CASH"
                                                ? formatCurrency(selected.receivedAmount ?? selected.pledgedAmount)
                                                : (selected.receivedDescription || selected.itemDescription || "—")}
                                        </strong>
                                    </div>
                                ) : null}
                                {selected.internalNote ? (
                                    <div>
                                        <span className="text-xs text-slate-500">Ghi chú nội bộ: </span>
                                        <p className="!mb-0 !mt-0.5 whitespace-pre-wrap text-slate-700">{selected.internalNote}</p>
                                    </div>
                                ) : null}
                            </div>
                        )}
                    </div>
                ) : null}
            </Drawer>
        </SocialAssistancePage>
    );
}
