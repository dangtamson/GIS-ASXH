"use client";

import { api } from "@/lib/api";
import { endpoints } from "@/lib/endpoints";
import { getSocialAssistanceCategoryLabel, getSocialAssistanceRequestStatusLabel } from "@/lib/social-assistance-utils";
import { DEFAULT_CANTHO_PROVINCE_CODE } from "@/components/poverty/poverty-location-utils";
import type { WardOption } from "@/types/poverty";
import { SocialAssistancePage, SocialAssistanceToolbar } from "./SocialAssistanceLayout";
import type {
    PotentialSocialAssistanceDuplicate,
    SocialAssistanceRequest,
    SocialAssistanceRequestList,
    SocialAssistanceRequestStatus
} from "@/types/social-assistance";
import { Alert, Button, Drawer, Empty, Form, Input, Modal, Radio, Select, Space, Spin, Table, Tag, Tooltip, Typography, message } from "antd";
import type { TableColumnsType } from "antd";
import dayjs from "dayjs";
import { Check, ChevronLeft, ChevronRight, Eye, Inbox, RotateCw, Send, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

const STATUS_OPTIONS: Array<{ value: SocialAssistanceRequestStatus | ""; label: string }> = [
    { value: "", label: "Tất cả trạng thái" },
    { value: "RECEIVED", label: "Mới tiếp nhận" },
    { value: "IN_REVIEW", label: "Đang rà soát" },
    { value: "NEEDS_INFORMATION", label: "Cần bổ sung thông tin" },
    { value: "VERIFIED", label: "Đã xác minh" },
    { value: "REJECTED", label: "Từ chối" }
];

const STATUS_COLORS: Record<SocialAssistanceRequestStatus, string> = {
    RECEIVED: "gold",
    IN_REVIEW: "blue",
    NEEDS_INFORMATION: "orange",
    VERIFIED: "green",
    REJECTED: "red"
};

const SOURCE_LABELS: Record<string, string> = {
    MAP: "Bản đồ số",
    WEBSITE: "Website",
    FACEBOOK: "Facebook",
    ZALO_OA: "Zalo OA",
    STAFF: "Cán bộ nhập",
    OTHER: "Khác"
};

const ASSIGNMENT_TYPE_LABELS: Record<string, string> = {
    SURVEY: "Khảo sát xác minh",
    SUPPORT: "Trực tiếp hỗ trợ"
};

const PAGE_SIZE = 25;

type AssignFormValues = {
    assignedWardCode: string;
    assignmentType: "SURVEY" | "SUPPORT";
    assignmentNote?: string;
};

const formatDateTime = (value?: string | null) => {
    if (!value) return "—";
    const parsed = dayjs(value);
    return parsed.isValid() ? parsed.format("DD/MM/YYYY HH:mm") : value;
};

export default function RequestQueuePage() {
    const [assignForm] = Form.useForm<AssignFormValues>();
    const [items, setItems] = useState<SocialAssistanceRequest[]>([]);
    const [wardOptions, setWardOptions] = useState<WardOption[]>([]);
    const [selected, setSelected] = useState<SocialAssistanceRequest | null>(null);
    const [assignTarget, setAssignTarget] = useState<SocialAssistanceRequest | null>(null);
    const [potentialDuplicates, setPotentialDuplicates] = useState<PotentialSocialAssistanceDuplicate[]>([]);
    const [statusFilter, setStatusFilter] = useState<SocialAssistanceRequestStatus | "">("");
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(false);
    const [loading, setLoading] = useState(true);
    const [detailLoading, setDetailLoading] = useState(false);
    const [savingStatus, setSavingStatus] = useState(false);
    const [assigning, setAssigning] = useState(false);
    const [statusNote, setStatusNote] = useState("");
    const [error, setError] = useState<string | null>(null);

    const loadRequests = useCallback(async (nextPage: number, nextStatus: SocialAssistanceRequestStatus | "") => {
        setLoading(true);
        setError(null);
        const params = new URLSearchParams({ page: String(nextPage), limit: String(PAGE_SIZE) });
        if (nextStatus) params.set("status", nextStatus);
        try {
            const result = await api.get<SocialAssistanceRequestList>(
                `${endpoints.socialAssistance.requests}?${params.toString()}`
            );
            setItems(result.items ?? []);
            setHasMore(result.hasMore ?? false);
            setPage(result.page ?? nextPage);
        } catch (loadError) {
            setItems([]);
            setError(loadError instanceof Error ? loadError.message : "Không thể tải danh sách hồ sơ.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadRequests(1, "");
    }, [loadRequests]);

    useEffect(() => {
        const loadWards = async () => {
            try {
                const response = await api.get<{ items?: WardOption[] }>(
                    endpoints.poverty.locationWards(DEFAULT_CANTHO_PROVINCE_CODE)
                );
                setWardOptions(response.items ?? []);
            } catch {
                // Ignore silently if ward catalog unavailable.
            }
        };
        void loadWards();
    }, []);

    const openRequest = async (requestId: string) => {
        setDetailLoading(true);
        setStatusNote("");
        setPotentialDuplicates([]);
        try {
            const result = await api.get<{ item: SocialAssistanceRequest; potentialDuplicates?: PotentialSocialAssistanceDuplicate[] }>(
                endpoints.socialAssistance.request(requestId)
            );
            setSelected(result.item);
            setPotentialDuplicates(result.potentialDuplicates ?? []);
        } catch (loadError) {
            message.error(loadError instanceof Error ? loadError.message : "Không thể tải hồ sơ.");
        } finally {
            setDetailLoading(false);
        }
    };

    const openAssignModal = (request: SocialAssistanceRequest) => {
        setAssignTarget(request);
        assignForm.setFieldsValue({
            assignedWardCode: request.assignedWardCode || request.wardCode,
            assignmentType: request.assignmentType || "SURVEY",
            assignmentNote: request.assignmentNote || ""
        });
    };

    const submitAssignment = async () => {
        if (!assignTarget) return;
        try {
            const values = await assignForm.validateFields();
            setAssigning(true);
            const result = await api.post<{ item: SocialAssistanceRequest }>(
                endpoints.socialAssistance.requestAssign(assignTarget.id),
                {
                    assignedWardCode: values.assignedWardCode,
                    assignmentType: values.assignmentType,
                    assignmentNote: values.assignmentNote?.trim() || undefined
                }
            );
            if (selected && selected.id === result.item.id) {
                setSelected(result.item);
            }
            setAssignTarget(null);
            message.success("Đã phân công về xã/phường và gửi thông báo.");
            await loadRequests(page, statusFilter);
        } catch (assignError) {
            if (assignError instanceof Error && "errorFields" in assignError) return;
            message.error(assignError instanceof Error ? assignError.message : "Không thể phân công yêu cầu.");
        } finally {
            setAssigning(false);
        }
    };

    const changeStatus = async (status: SocialAssistanceRequestStatus) => {
        if (!selected) return;
        if (status === "REJECTED" && !statusNote.trim()) {
            message.warning("Vui lòng ghi lý do từ chối.");
            return;
        }

        setSavingStatus(true);
        try {
            if (selected.status === "RECEIVED" && (status === "VERIFIED" || status === "REJECTED")) {
                await api.patch<{ item: SocialAssistanceRequest }>(
                    endpoints.socialAssistance.requestStatus(selected.id),
                    { status: "IN_REVIEW" }
                );
            }
            const result = await api.patch<{ item: SocialAssistanceRequest }>(
                endpoints.socialAssistance.requestStatus(selected.id),
                { status, internalReason: statusNote.trim() || undefined }
            );
            setSelected({ ...selected, ...result.item });
            message.success("Đã cập nhật trạng thái yêu cầu.");
            await loadRequests(page, statusFilter);
        } catch (saveError) {
            message.error(saveError instanceof Error ? saveError.message : "Không thể cập nhật yêu cầu.");
        } finally {
            setSavingStatus(false);
        }
    };

    const resolveWardLabel = (wardCode?: string | null, wardName?: string | null) => {
        if (wardName) return wardName;
        if (!wardCode) return "—";
        const matched = wardOptions.find((w) => w.code === wardCode);
        return matched ? (matched.fullName || matched.name) : wardCode;
    };

    const columns: TableColumnsType<SocialAssistanceRequest> = [
        {
            title: "Mã hồ sơ / Thời gian tạo",
            dataIndex: "receiptCode",
            key: "receiptCode",
            width: 190,
            render: (value: string, row) => (
                <div>
                    <span className="font-mono text-xs font-medium text-slate-800">{value}</span>
                    <span className="mt-1 block text-xs text-slate-500">{formatDateTime(row.createdAt)}</span>
                </div>
            )
        },
        {
            title: "Người liên hệ / SĐT",
            dataIndex: "contactName",
            key: "contactName",
            width: 185,
            render: (value: string, row) => (
                <button className="text-left font-medium text-blue-700 hover:underline" onClick={() => void openRequest(row.id)}>
                    {value}
                    <span className="mt-1 block text-xs font-normal text-slate-600">{row.phone}</span>
                </button>
            )
        },
        {
            title: "Địa bàn / Địa chỉ",
            key: "location",
            width: 240,
            render: (_, row) => (
                <div>
                    <div className="font-medium text-slate-800">{resolveWardLabel(row.wardCode, row.wardName)}</div>
                    <div className="mt-0.5 line-clamp-2 text-xs text-slate-500">{row.address || "—"}</div>
                </div>
            )
        },
        {
            title: "Nhu cầu hỗ trợ",
            key: "need",
            width: 250,
            render: (_, row) => (
                <div>
                    <Tag color="blue">{getSocialAssistanceCategoryLabel(row.needCategory)}</Tag>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600">{row.needDescription}</p>
                </div>
            )
        },
        {
            title: "Phân công xử lý",
            key: "assignment",
            width: 190,
            render: (_, row) => (
                row.assignedWardCode ? (
                    <div className="space-y-1">
                        <Tag color={row.assignmentType === "SUPPORT" ? "green" : "purple"}>
                            {ASSIGNMENT_TYPE_LABELS[row.assignmentType ?? ""] ?? "Đã phân công"}
                        </Tag>
                        <div className="text-xs font-medium text-slate-700">
                            {resolveWardLabel(row.assignedWardCode, row.assignedWardName)}
                        </div>
                    </div>
                ) : (
                    <span className="text-xs text-slate-400">Chưa phân công</span>
                )
            )
        },
        {
            title: "Trạng thái",
            dataIndex: "status",
            key: "status",
            width: 140,
            render: (status: SocialAssistanceRequestStatus) => (
                <Tag color={STATUS_COLORS[status]}>{getSocialAssistanceRequestStatusLabel(status)}</Tag>
            )
        },
        {
            title: "Thao tác",
            key: "action",
            width: 150,
            fixed: "right",
            render: (_, row) => (
                <Space size={6}>
                    <Tooltip title="Xem hồ sơ">
                        <Button aria-label="Xem hồ sơ" icon={<Eye size={15} />} onClick={() => void openRequest(row.id)} />
                    </Tooltip>
                    <Tooltip title="Phân công khảo sát / hỗ trợ">
                        <Button
                            type="primary"
                            ghost
                            icon={<Send size={14} />}
                            onClick={() => openAssignModal(row)}
                        >
                            Phân công
                        </Button>
                    </Tooltip>
                </Space>
            )
        }
    ];

    return (
        <SocialAssistancePage title="Yêu cầu hỗ trợ" icon={Inbox} actions={
            <Button icon={<RotateCw size={15} />} onClick={() => void loadRequests(page, statusFilter)} loading={loading}>
                Làm mới
            </Button>
        }>

            {error ? <Alert type="error" showIcon message={error} /> : null}

            <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                <SocialAssistanceToolbar>
                    <Select aria-label="Trạng thái hồ sơ" value={statusFilter} options={STATUS_OPTIONS} onChange={(value) => { setStatusFilter(value); setPage(1); void loadRequests(1, value); }} />
                    <span className="self-center text-sm text-gray-500">{items.length} hồ sơ trên trang {page}</span>
                </SocialAssistanceToolbar>
                <Spin spinning={loading}>
                    <Table
                        rowKey="id"
                        columns={columns}
                        dataSource={items}
                        pagination={false}
                        size="middle"
                        locale={{ emptyText: <Empty description="Chưa có hồ sơ trong phạm vi này" /> }}
                        scroll={{ x: 1280 }}
                    />
                </Spin>
                <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3">
                    <Typography.Text type="secondary">Trang {page} · {PAGE_SIZE} hồ sơ/trang</Typography.Text>
                    <Space>
                        <Button
                            aria-label="Trang trước"
                            icon={<ChevronLeft size={15} />}
                            disabled={page <= 1 || loading}
                            onClick={() => void loadRequests(page - 1, statusFilter)}
                        />
                        <Button
                            aria-label="Trang sau"
                            icon={<ChevronRight size={15} />}
                            disabled={!hasMore || loading}
                            onClick={() => void loadRequests(page + 1, statusFilter)}
                        />
                    </Space>
                </div>
            </section>

            <Drawer
                title={selected?.receiptCode ?? "Chi tiết hồ sơ"}
                open={Boolean(selected) || detailLoading}
                onClose={() => setSelected(null)}
                zIndex={1050}
                width="min(640px, calc(100vw - 24px))"
                loading={detailLoading}
                extra={selected ? (
                    <Button type="primary" ghost icon={<Send size={14} />} onClick={() => openAssignModal(selected)}>
                        Phân công
                    </Button>
                ) : null}
            >
                {selected ? (
                    <div className="space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <Tag color={STATUS_COLORS[selected.status]}>{getSocialAssistanceRequestStatusLabel(selected.status)}</Tag>
                            <span className="text-xs text-slate-500">
                                Nguồn: {SOURCE_LABELS[selected.source] ?? selected.source} · Tạo lúc {formatDateTime(selected.createdAt)}
                            </span>
                        </div>
                        <dl className="grid gap-3 sm:grid-cols-2">
                            <div><dt className="text-xs text-slate-500">Người liên hệ</dt><dd className="mt-1 font-medium">{selected.contactName}</dd></div>
                            <div><dt className="text-xs text-slate-500">Điện thoại</dt><dd className="mt-1 font-medium">{selected.phone}</dd></div>
                            <div><dt className="text-xs text-slate-500">Xã / Phường</dt><dd className="mt-1 font-medium">{resolveWardLabel(selected.wardCode, selected.wardName)}</dd></div>
                            <div><dt className="text-xs text-slate-500">Địa chỉ chi tiết</dt><dd className="mt-1 font-medium">{selected.address}</dd></div>
                        </dl>
                        {selected.assignedWardCode ? (
                            <div className="rounded-lg border border-blue-100 bg-blue-50/60 p-3 text-sm">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-semibold text-blue-900">
                                        Đã phân công: {ASSIGNMENT_TYPE_LABELS[selected.assignmentType ?? ""] ?? "Xử lý"}
                                    </span>
                                    <span className="text-xs text-blue-700">{formatDateTime(selected.assignedAt)}</span>
                                </div>
                                <p className="mt-1 text-slate-700">
                                    Đơn vị tiếp nhận: <strong>{resolveWardLabel(selected.assignedWardCode, selected.assignedWardName)}</strong>
                                </p>
                                {selected.assignmentNote ? (
                                    <p className="mt-1 text-xs text-slate-600">Ghi chú: {selected.assignmentNote}</p>
                                ) : null}
                            </div>
                        ) : null}
                        <div>
                            <p className="text-xs text-slate-500">Nhu cầu</p>
                            <p className="mt-1 font-medium">{getSocialAssistanceCategoryLabel(selected.needCategory)}</p>
                            <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-700">{selected.needDescription}</p>
                        </div>
                        {potentialDuplicates.length > 0 ? (
                            <Alert
                                type="warning"
                                showIcon
                                message={`Có ${potentialDuplicates.length} hồ sơ cần đối chiếu`}
                                description={(
                                    <div className="mt-2 space-y-2">
                                        {potentialDuplicates.map((candidate) => (
                                            <div key={candidate.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200 pt-2">
                                                <span className="font-mono text-xs">{candidate.receiptCode}</span>
                                                <Tag color={STATUS_COLORS[candidate.status]}>{getSocialAssistanceRequestStatusLabel(candidate.status)}</Tag>
                                                <span className="text-xs">{getSocialAssistanceCategoryLabel(candidate.needCategory)}</span>
                                            </div>
                                        ))}
                                        <p className="text-xs">Đây chỉ là gợi ý; cán bộ tự xác minh, hệ thống không tự gộp hồ sơ.</p>
                                    </div>
                                )}
                            />
                        ) : null}
                        {selected.internalReason ? (
                            <div className="rounded-md bg-slate-50 p-3">
                                <p className="text-xs text-slate-500">Ghi chú nội bộ</p>
                                <p className="mt-1 whitespace-pre-wrap text-sm">{selected.internalReason}</p>
                            </div>
                        ) : null}

                        {!(["VERIFIED", "REJECTED"] as SocialAssistanceRequestStatus[]).includes(selected.status) ? (
                            <div className="space-y-3 border-t border-slate-200 pt-4">
                                <Input.TextArea
                                    value={statusNote}
                                    onChange={(event) => setStatusNote(event.target.value)}
                                    maxLength={2000}
                                    showCount
                                    autoSize={{ minRows: 2, maxRows: 5 }}
                                    placeholder="Ghi chú nội bộ hoặc nội dung cần bổ sung"
                                />
                                <Space wrap>
                                    {selected.status === "RECEIVED" ? (
                                        <>
                                            <Button type="primary" icon={<Check size={15} />} loading={savingStatus} onClick={() => void changeStatus("VERIFIED")}>
                                                Xác nhận hỗ trợ
                                            </Button>
                                            <Button loading={savingStatus} onClick={() => void changeStatus("IN_REVIEW")}>
                                                Đang rà soát
                                            </Button>
                                            <Button danger icon={<X size={15} />} loading={savingStatus} onClick={() => void changeStatus("REJECTED")}>
                                                Từ chối
                                            </Button>
                                        </>
                                    ) : null}
                                    {selected.status === "IN_REVIEW" ? (
                                        <>
                                            <Button type="primary" icon={<Check size={15} />} loading={savingStatus} onClick={() => void changeStatus("VERIFIED")}>
                                                Xác nhận hỗ trợ
                                            </Button>
                                            <Button loading={savingStatus} onClick={() => void changeStatus("NEEDS_INFORMATION")}>
                                                Yêu cầu bổ sung
                                            </Button>
                                            <Button danger icon={<X size={15} />} loading={savingStatus} onClick={() => void changeStatus("REJECTED")}>
                                                Từ chối
                                            </Button>
                                        </>
                                    ) : null}
                                    {selected.status === "NEEDS_INFORMATION" ? (
                                        <Button loading={savingStatus} onClick={() => void changeStatus("IN_REVIEW")}>
                                            Tiếp tục rà soát
                                        </Button>
                                    ) : null}
                                </Space>
                            </div>
                        ) : null}
                    </div>
                ) : null}
            </Drawer>

            <Modal
                title={`Phân công xử lý hồ sơ ${assignTarget?.receiptCode ?? ""}`}
                open={Boolean(assignTarget)}
                onCancel={() => setAssignTarget(null)}
                onOk={() => void submitAssignment()}
                confirmLoading={assigning}
                okText="Xác nhận phân công"
                cancelText="Hủy"
                destroyOnHidden
            >
                <Form form={assignForm} layout="vertical">
                    <Form.Item
                        label="Loại phân công"
                        name="assignmentType"
                        rules={[{ required: true, message: "Vui lòng chọn loại phân công" }]}
                    >
                        <Radio.Group
                            options={[
                                { label: "Khảo sát xác minh thực tế", value: "SURVEY" },
                                { label: "Trực tiếp triển khai hỗ trợ", value: "SUPPORT" }
                            ]}
                        />
                    </Form.Item>
                    <Form.Item
                        label="Phân công về Xã/Phường"
                        name="assignedWardCode"
                        rules={[{ required: true, message: "Vui lòng chọn xã/phường" }]}
                    >
                        <Select
                            showSearch
                            optionFilterProp="label"
                            placeholder="Chọn xã/phường tiếp nhận"
                            options={wardOptions.map((item) => ({
                                value: item.code,
                                label: item.fullName || item.name
                            }))}
                        />
                    </Form.Item>
                    <Form.Item label="Ghi chú / chỉ đạo phân công" name="assignmentNote">
                        <Input.TextArea
                            rows={3}
                            maxLength={2000}
                            placeholder="Nhập yêu cầu khảo sát, thời hạn phản hồi hoặc nội dung hỗ trợ..."
                        />
                    </Form.Item>
                </Form>
            </Modal>
        </SocialAssistancePage>
    );
}
