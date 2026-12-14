"use client";

import { api } from "@/lib/api";
import { endpoints } from "@/lib/endpoints";
import { getSocialAssistanceCategoryLabel, getSocialAssistanceRequestStatusLabel } from "@/lib/social-assistance-utils";
import { DEFAULT_CANTHO_PROVINCE_CODE } from "@/components/poverty/poverty-location-utils";
import type { WardOption } from "@/types/poverty";
import { SocialAssistancePage, SocialAssistanceToolbar } from "./SocialAssistanceLayout";
import { LinkedReceivedPledgesList, LinkedReceivedPledgesSummaryCell } from "./LinkedReceivedPledgesPanel";
import type {
    PotentialSocialAssistanceDuplicate,
    SocialAssistanceRequest,
    SocialAssistanceRequestList,
    SocialAssistanceRequestStatus
} from "@/types/social-assistance";
import {
    Alert,
    App,
    Button,
    Drawer,
    Empty,
    Form,
    Input,
    InputNumber,
    Modal,
    Radio,
    Select,
    Space,
    Spin,
    Table,
    Tag,
    Tooltip,
    Typography
} from "antd";
import type { TableColumnsType } from "antd";
import dayjs from "dayjs";
import {
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Eye,
    HandHeart,
    Inbox,
    MapPin,
    Phone,
    RotateCw,
    Send,
    ShieldCheck,
    X
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

const STATUS_OPTIONS: Array<{ value: SocialAssistanceRequestStatus | ""; label: string }> = [
    { value: "", label: "Tất cả trạng thái" },
    { value: "RECEIVED", label: "Mới tiếp nhận" },
    { value: "IN_REVIEW", label: "Đang xác minh" },
    { value: "SUPPORTED", label: "Đã hỗ trợ" },
    { value: "VERIFIED", label: "Đã xác minh" },
    { value: "NEEDS_INFORMATION", label: "Cần bổ sung" },
    { value: "REJECTED", label: "Từ chối" }
];

const STATUS_COLORS: Record<SocialAssistanceRequestStatus, string> = {
    RECEIVED: "gold",
    IN_REVIEW: "processing",
    NEEDS_INFORMATION: "orange",
    VERIFIED: "cyan",
    SUPPORTED: "green",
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

const shortReceiptCode = (code: string) =>
    code.length > 14 ? `${code.slice(0, 11)}…` : code;

const isVisibleOnPublicMap = (status: SocialAssistanceRequestStatus) =>
    status === "IN_REVIEW" || status === "VERIFIED" || status === "SUPPORTED";

export default function RequestQueuePage() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const deepLinkedRequestId = searchParams.get("requestId")?.trim() || null;
    const lastOpenedDeepLinkRef = useRef<string | null>(null);
    const { message } = App.useApp();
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
    const [nextStatus, setNextStatus] = useState<SocialAssistanceRequestStatus>("IN_REVIEW");
    const [statusNote, setStatusNote] = useState("");
    const [supportDetails, setSupportDetails] = useState("");
    const [supportAmount, setSupportAmount] = useState<number | null>(null);
    const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const loadRequests = useCallback(async (nextPage: number, nextStatusFilter: SocialAssistanceRequestStatus | "") => {
        setLoading(true);
        setError(null);
        const params = new URLSearchParams({ page: String(nextPage), limit: String(PAGE_SIZE) });
        if (nextStatusFilter) params.set("status", nextStatusFilter);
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

    const openRequest = useCallback(async (requestId: string) => {
        setDetailLoading(true);
        setPotentialDuplicates([]);
        try {
            const result = await api.get<{ item: SocialAssistanceRequest; potentialDuplicates?: PotentialSocialAssistanceDuplicate[] }>(
                endpoints.socialAssistance.request(requestId)
            );
            const item = result.item;
            setSelected(item);
            setPotentialDuplicates(result.potentialDuplicates ?? []);
            setNextStatus(
                item.status === "SUPPORTED"
                    ? "SUPPORTED"
                    : item.status === "VERIFIED"
                        ? "VERIFIED"
                        : "IN_REVIEW"
            );
            setStatusNote(item.internalReason ?? "");
            setSupportDetails(item.supportDetails ?? "");
            setSupportAmount(item.supportAmount ?? null);
        } catch (loadError) {
            message.error(loadError instanceof Error ? loadError.message : "Không thể tải hồ sơ.");
        } finally {
            setDetailLoading(false);
        }
    }, [message]);

    useEffect(() => {
        if (!deepLinkedRequestId) {
            lastOpenedDeepLinkRef.current = null;
            return;
        }
        if (lastOpenedDeepLinkRef.current === deepLinkedRequestId) return;
        lastOpenedDeepLinkRef.current = deepLinkedRequestId;
        void openRequest(deepLinkedRequestId);
    }, [deepLinkedRequestId, openRequest]);

    const closeDetailDrawer = () => {
        setSelected(null);
        if (deepLinkedRequestId) {
            lastOpenedDeepLinkRef.current = null;
            router.replace("/an-sinh/tiep-nhan", { scroll: false });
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
                setSelected((prev) => ({
                    ...result.item,
                    evidencePhotos: result.item.evidencePhotos ?? prev?.evidencePhotos,
                    linkedPledges: result.item.linkedPledges ?? prev?.linkedPledges
                }));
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

    const submitStatusUpdate = async (targetStatus: SocialAssistanceRequestStatus) => {
        if (!selected) return;
        if (targetStatus === "REJECTED" && !statusNote.trim()) {
            message.warning("Vui lòng nhập lý do từ chối.");
            return;
        }
        if (targetStatus === "SUPPORTED" && !supportDetails.trim()) {
            message.warning("Vui lòng nhập chi tiết nội dung đã hỗ trợ.");
            return;
        }

        setSavingStatus(true);
        try {
            const result = await api.patch<{ item: SocialAssistanceRequest }>(
                endpoints.socialAssistance.requestStatus(selected.id),
                {
                    status: targetStatus,
                    internalReason: statusNote.trim() || undefined,
                    supportDetails: targetStatus === "SUPPORTED" ? supportDetails.trim() : undefined,
                    supportAmount: targetStatus === "SUPPORTED" ? (supportAmount ?? null) : undefined
                }
            );
            setSelected((prev) => ({
                ...result.item,
                evidencePhotos: result.item.evidencePhotos ?? prev?.evidencePhotos,
                linkedPledges: result.item.linkedPledges ?? prev?.linkedPledges
            }));
            setNextStatus(result.item.status);
            message.success(
                targetStatus === "SUPPORTED"
                    ? "Đã cập nhật trạng thái Đã hỗ trợ và công khai kết quả lên bản đồ."
                    : targetStatus === "VERIFIED"
                        ? "Đã xác minh hồ sơ — nút Chung tay hỗ trợ đã được mở trên Bản đồ số & Trang chủ."
                        : targetStatus === "IN_REVIEW"
                            ? "Đã chuyển sang Đang xác minh và hiển thị lên Bản đồ số công khai."
                            : "Đã cập nhật trạng thái yêu cầu."
            );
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
            title: "Người yêu cầu / Thời gian",
            key: "contact",
            width: "19%",
            render: (_, row) => (
                <div className="min-w-0 space-y-1">
                    <button
                        type="button"
                        className="block truncate text-left text-sm font-semibold text-[#0f5c6e] hover:underline"
                        onClick={() => void openRequest(row.id)}
                    >
                        {row.contactName}
                    </button>
                    <div className="flex items-center gap-1 text-xs font-mono text-slate-600">
                        <Phone size={11} className="shrink-0 text-slate-400" />
                        <span>{row.phone}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-400">
                        <Tooltip title={row.receiptCode}>
                            <span className="font-mono">{shortReceiptCode(row.receiptCode)}</span>
                        </Tooltip>
                        <span>·</span>
                        <span>{formatDateTime(row.createdAt)}</span>
                    </div>
                </div>
            )
        },
        {
            title: "Địa bàn & Phân công",
            key: "location",
            width: "20%",
            render: (_, row) => {
                const assignedWard = resolveWardLabel(row.assignedWardCode || row.wardCode, row.assignedWardName || row.wardName);
                return (
                    <div className="min-w-0 space-y-1.5">
                        <div className="space-y-0.5">
                            <div className="flex items-start gap-1.5">
                                <MapPin size={13} className="mt-0.5 shrink-0 text-slate-400" />
                                <span className="text-[13px] font-semibold leading-snug text-slate-800">
                                    {assignedWard}
                                </span>
                            </div>
                            <div className="line-clamp-1 pl-[19px] text-xs text-slate-500">
                                {row.address || "—"}
                            </div>
                        </div>
                        <div className="pl-[19px]">
                            <Tag color={row.assignmentType === "SUPPORT" ? "green" : "geekblue"} className="!m-0 !text-[11px]">
                                {ASSIGNMENT_TYPE_LABELS[row.assignmentType ?? "SURVEY"] ?? "Khảo sát xác minh"}
                            </Tag>
                        </div>
                    </div>
                );
            }
        },
        {
            title: "Nhu cầu & Kết quả",
            key: "need",
            width: "23%",
            render: (_, row) => (
                <div className="min-w-0 space-y-1.5">
                    <div>
                        <Tag color="blue" className="!m-0">{getSocialAssistanceCategoryLabel(row.needCategory)}</Tag>
                    </div>
                    <p className="!m-0 line-clamp-2 text-[13px] leading-5 text-slate-700">
                        {row.needDescription}
                    </p>
                    {row.status === "SUPPORTED" && row.supportDetails ? (
                        <div className="flex items-start gap-1.5 rounded-lg border border-emerald-200/80 bg-emerald-50/75 px-2 py-1 text-[11px] text-emerald-800">
                            <CheckCircle2 size={12} className="mt-0.5 shrink-0 text-emerald-600" />
                            <span className="line-clamp-2 font-medium leading-4">
                                Đã hỗ trợ: {row.supportDetails}
                                {row.supportAmount && row.supportAmount > 0
                                    ? ` (${row.supportAmount.toLocaleString("vi-VN")} đ)`
                                    : ""}
                            </span>
                        </div>
                    ) : null}
                </div>
            )
        },
        {
            title: "Ủng hộ đã tiếp nhận",
            key: "linkedPledges",
            width: "14%",
            render: (_, row) => (
                <LinkedReceivedPledgesSummaryCell
                    pledges={row.linkedPledges}
                    onOpen={() => void openRequest(row.id)}
                />
            )
        },
        {
            title: "Trạng thái",
            dataIndex: "status",
            key: "status",
            width: "12%",
            render: (status: SocialAssistanceRequestStatus) => (
                <div className="flex flex-col items-start gap-1.5">
                    <Tag color={STATUS_COLORS[status]} className="!m-0">
                        {getSocialAssistanceRequestStatusLabel(status)}
                    </Tag>
                    {isVisibleOnPublicMap(status) ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-teal-50/90 px-2 py-0.5 text-[11px] font-medium text-[#0f766e] ring-1 ring-teal-200/70">
                            <MapPin size={11} className="shrink-0" />
                            <span>Hiện bản đồ</span>
                        </span>
                    ) : null}
                </div>
            )
        },
        {
            title: "Thao tác",
            key: "actions",
            width: "12%",
            align: "right",
            render: (_, row) => (
                <Space size={6} wrap={false}>
                    <Button
                        size="small"
                        type="primary"
                        icon={<Eye size={13} />}
                        onClick={() => void openRequest(row.id)}
                    >
                        Xử lý
                    </Button>
                    <Tooltip title="Điều chỉnh phân công xã/phường">
                        <Button
                            size="small"
                            aria-label="Điều chỉnh phân công"
                            icon={<Send size={13} />}
                            onClick={() => openAssignModal(row)}
                        />
                    </Tooltip>
                </Space>
            )
        }
    ];

    return (
        <SocialAssistancePage
            title="Yêu cầu hỗ trợ"
            icon={Inbox}
            actions={
                <Button icon={<RotateCw size={15} />} onClick={() => void loadRequests(page, statusFilter)} loading={loading}>
                    Làm mới
                </Button>
            }
        >
            {error ? <Alert type="error" showIcon message={error} /> : null}

            <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                <SocialAssistanceToolbar>
                    <Select
                        aria-label="Trạng thái hồ sơ"
                        value={statusFilter}
                        options={STATUS_OPTIONS}
                        className="min-w-[180px]"
                        onChange={(value) => {
                            setStatusFilter(value);
                            setPage(1);
                            void loadRequests(1, value);
                        }}
                    />
                    <span className="self-center text-sm text-gray-500">
                        {items.length} hồ sơ trên trang {page} · Tự động phân công theo xã/phường đăng ký
                    </span>
                </SocialAssistanceToolbar>
                <Spin spinning={loading}>
                    <Table
                        rowKey="id"
                        columns={columns}
                        dataSource={items}
                        pagination={false}
                        size="middle"
                        tableLayout="fixed"
                        className="[&_.ant-table-tbody>tr>td]:!align-top"
                        scroll={{ x: 980 }}
                        locale={{ emptyText: <Empty description="Chưa có hồ sơ trong phạm vi này" /> }}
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
                title={
                    selected ? (
                        <div className="flex flex-wrap items-center gap-2 pr-2">
                            <span className="text-base font-bold text-slate-900">{selected.contactName}</span>
                            <Tag color={STATUS_COLORS[selected.status]} className="!m-0">
                                {getSocialAssistanceRequestStatusLabel(selected.status)}
                            </Tag>
                        </div>
                    ) : (
                        "Chi tiết yêu cầu hỗ trợ"
                    )
                }
                open={Boolean(selected) || detailLoading}
                onClose={closeDetailDrawer}
                zIndex={1050}
                size="min(620px, calc(100vw - 24px))"
                loading={detailLoading}
                extra={
                    selected ? (
                        <Button size="small" icon={<Send size={13} />} onClick={() => openAssignModal(selected)}>
                            Đổi phân công
                        </Button>
                    ) : null
                }
                footer={
                    selected ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 py-1">
                            <Button
                                danger
                                icon={<X size={14} />}
                                loading={savingStatus}
                                onClick={() => void submitStatusUpdate("REJECTED")}
                            >
                                Từ chối hồ sơ
                            </Button>
                            <div className="flex flex-wrap gap-2">
                                <Button onClick={closeDetailDrawer}>Đóng</Button>
                                <Button
                                    type="primary"
                                    icon={nextStatus === "SUPPORTED" ? <CheckCircle2 size={15} /> : <ShieldCheck size={15} />}
                                    loading={savingStatus}
                                    onClick={() => void submitStatusUpdate(nextStatus)}
                                >
                                    {nextStatus === "SUPPORTED"
                                        ? "Lưu & Xác nhận Đã hỗ trợ"
                                        : nextStatus === "VERIFIED"
                                            ? "Lưu & Đánh dấu Đã xác minh"
                                            : "Lưu & Chuyển Đang xác minh"}
                                </Button>
                            </div>
                        </div>
                    ) : null
                }
            >
                {selected ? (
                    <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                            <span className="font-mono">{selected.receiptCode}</span>
                            <span>
                                Nguồn: {SOURCE_LABELS[selected.source] ?? selected.source} · {formatDateTime(selected.createdAt)}
                            </span>
                        </div>

                        {/* Contact & Location Box */}
                        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm">
                            <dl className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <dt className="flex items-center gap-1 text-xs text-slate-500"><Phone size={12} /> Điện thoại</dt>
                                    <dd className="mt-1 font-mono font-semibold text-slate-900">
                                        <Typography.Text copyable>{selected.phone}</Typography.Text>
                                    </dd>
                                </div>
                                <div>
                                    <dt className="flex items-center gap-1 text-xs text-slate-500"><MapPin size={12} /> Xã / Phường</dt>
                                    <dd className="mt-1 font-semibold text-slate-900">{resolveWardLabel(selected.wardCode, selected.wardName)}</dd>
                                </div>
                                <div className="sm:col-span-2">
                                    <dt className="text-xs text-slate-500">Địa chỉ chi tiết</dt>
                                    <dd className="mt-0.5 text-slate-800">{selected.address}</dd>
                                </div>
                            </dl>

                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2.5 text-xs">
                                <span className="text-slate-600">
                                    Phân công xử lý:{" "}
                                    <strong className="text-[#0f5c6e]">
                                        {resolveWardLabel(selected.assignedWardCode || selected.wardCode, selected.assignedWardName || selected.wardName)}
                                    </strong>{" "}
                                    ({ASSIGNMENT_TYPE_LABELS[selected.assignmentType ?? "SURVEY"] ?? "Khảo sát xác minh"})
                                </span>
                                {isVisibleOnPublicMap(selected.status) ? (
                                    <Tag color="cyan" className="!m-0">Đang hiển thị (ẩn danh) trên Bản đồ số</Tag>
                                ) : null}
                            </div>
                        </div>

                        {/* Need Description & Evidence Photos */}
                        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
                            <div>
                                <div className="mb-1.5 flex items-center gap-2">
                                    <span className="text-xs font-bold uppercase tracking-wide text-slate-500">Nhu cầu cần hỗ trợ</span>
                                    <Tag color="blue" className="!m-0">{getSocialAssistanceCategoryLabel(selected.needCategory)}</Tag>
                                </div>
                                <p className="!m-0 whitespace-pre-wrap text-sm leading-6 text-slate-700">{selected.needDescription}</p>
                            </div>

                            {selected.evidencePhotos && selected.evidencePhotos.length > 0 ? (
                                <div className="border-t border-slate-100 pt-3">
                                    <p className="!mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                                        Hình ảnh minh chứng đính kèm ({selected.evidencePhotos.length})
                                    </p>
                                    <div className="grid grid-cols-3 gap-2">
                                        {selected.evidencePhotos.map((photo) =>
                                            photo.previewUrl ? (
                                                <button
                                                    key={photo.uuid}
                                                    type="button"
                                                    onClick={() => setPreviewPhotoUrl(photo.previewUrl ?? null)}
                                                    className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50 transition hover:border-[#0f5c6e]"
                                                >
                                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                                    <img
                                                        src={photo.previewUrl}
                                                        alt={photo.fileName}
                                                        className="h-24 w-full object-cover"
                                                    />
                                                </button>
                                            ) : null
                                        )}
                                    </div>
                                </div>
                            ) : null}
                        </div>

                        {/* Linked Received Pledges */}
                        {(selected.linkedPledges && selected.linkedPledges.length > 0)
                            || selected.status === "VERIFIED"
                            || selected.status === "SUPPORTED" ? (
                                <div className="space-y-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/30 p-4">
                                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-emerald-800">
                                        <HandHeart size={14} className="text-emerald-600" />
                                        <span>
                                            Ủng hộ đã tiếp nhận liên kết ({selected.linkedPledges?.length ?? 0})
                                        </span>
                                    </div>
                                    <LinkedReceivedPledgesList
                                        pledges={selected.linkedPledges}
                                        emptyText="Chưa có lượt ủng hộ nào được xác nhận tiếp nhận cho hồ sơ này."
                                        compact
                                    />
                                </div>
                            ) : null}

                        {potentialDuplicates.length > 0 ? (
                            <Alert
                                type="warning"
                                showIcon
                                message={`Có ${potentialDuplicates.length} hồ sơ cùng số điện thoại cần đối chiếu`}
                                description={
                                    <div className="mt-1.5 space-y-1.5">
                                        {potentialDuplicates.map((candidate) => (
                                            <div key={candidate.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200 pt-1.5 text-xs">
                                                <span className="font-mono">{shortReceiptCode(candidate.receiptCode)}</span>
                                                <Tag color={STATUS_COLORS[candidate.status]}>{getSocialAssistanceRequestStatusLabel(candidate.status)}</Tag>
                                                <span>{getSocialAssistanceCategoryLabel(candidate.needCategory)}</span>
                                            </div>
                                        ))}
                                    </div>
                                }
                            />
                        ) : null}

                        {/* Status Update & Support Details Form */}
                        <div className="space-y-3.5 rounded-xl border border-teal-200/80 bg-teal-50/35 p-4">
                            <div>
                                <p className="!mb-2 text-xs font-bold uppercase tracking-wide text-[#0f5c6e]">
                                    Cập nhật trạng thái xử lý
                                </p>
                                <Radio.Group
                                    value={nextStatus}
                                    onChange={(e) => setNextStatus(e.target.value)}
                                    optionType="button"
                                    buttonStyle="solid"
                                    options={[
                                        { label: "Đang xác minh", value: "IN_REVIEW" },
                                        { label: "Đã xác minh", value: "VERIFIED" },
                                        { label: "Đã hỗ trợ", value: "SUPPORTED" }
                                    ]}
                                />
                                <p className="!mb-0 !mt-1.5 text-xs text-slate-500">
                                    {nextStatus === "SUPPORTED"
                                        ? "Hiển thị trạng thái Đã hỗ trợ kèm chi tiết nội dung đã hỗ trợ (ẩn SĐT & số nhà) trên Bản đồ số công khai."
                                        : nextStatus === "VERIFIED"
                                            ? "Xác nhận đúng hoàn cảnh cần trợ giúp — tự động bật nút Chung tay hỗ trợ trên Bản đồ số & Trang chủ để nhà hảo tâm đăng ký ủng hộ trực tiếp trường hợp này."
                                            : "Hiển thị điểm nhu cầu (ẩn danh) ở trạng thái Đang xác minh trên Bản đồ số, chưa mở nút Chung tay hỗ trợ."}
                                </p>
                            </div>

                            {nextStatus === "SUPPORTED" ? (
                                <div className="space-y-3 rounded-xl border border-emerald-200 bg-white p-3.5">
                                    <div>
                                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                                            Chi tiết nội dung đã hỗ trợ <span className="text-red-500">*</span>
                                        </label>
                                        <Input.TextArea
                                            value={supportDetails}
                                            onChange={(e) => setSupportDetails(e.target.value)}
                                            maxLength={4000}
                                            autoSize={{ minRows: 2, maxRows: 5 }}
                                            placeholder="VD: Ủy ban MTTQ phường đã trao 5.000.000 đ tiền mặt và 2 phần quà nhu yếu phẩm ngày 13/12/2026..."
                                        />
                                    </div>
                                    <div>
                                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                                            Kinh phí hỗ trợ (VNĐ — không bắt buộc)
                                        </label>
                                        <InputNumber<number>
                                            className="!w-full font-mono"
                                            style={{ width: "100%" }}
                                            min={0}
                                            step={100000}
                                            value={supportAmount ?? undefined}
                                            onChange={(val) => setSupportAmount(typeof val === "number" ? val : null)}
                                            formatter={(value) => (value == null ? "" : `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ","))}
                                            parser={(value) => Number((value ?? "").replace(/[^\d]/g, "")) || 0}
                                            suffix="đ"
                                            placeholder="VD: 5,000,000"
                                        />
                                    </div>
                                </div>
                            ) : null}

                            <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-700">
                                    Ghi chú nội bộ / Lý do từ chối (nếu từ chối)
                                </label>
                                <Input.TextArea
                                    value={statusNote}
                                    onChange={(event) => setStatusNote(event.target.value)}
                                    maxLength={2000}
                                    autoSize={{ minRows: 2, maxRows: 4 }}
                                    placeholder="Ghi chú xác minh thực tế hoặc lý do từ chối..."
                                />
                            </div>
                        </div>
                    </div>
                ) : null}
            </Drawer>

            <Modal
                title={`Điều chỉnh phân công xử lý`}
                open={Boolean(assignTarget)}
                onCancel={() => setAssignTarget(null)}
                onOk={() => void submitAssignment()}
                confirmLoading={assigning}
                okText="Xác nhận phân công"
                cancelText="Hủy"
                zIndex={1060}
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

            {previewPhotoUrl ? (
                <div
                    role="dialog"
                    aria-modal="true"
                    onClick={() => setPreviewPhotoUrl(null)}
                    className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/80 p-4"
                >
                    <div onClick={(e) => e.stopPropagation()} className="relative max-w-4xl">
                        <button
                            type="button"
                            aria-label="Đóng ảnh"
                            onClick={() => setPreviewPhotoUrl(null)}
                            className="absolute -top-10 right-0 rounded-full bg-white/20 p-2 text-white hover:bg-white/30"
                        >
                            <X size={18} />
                        </button>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src={previewPhotoUrl}
                            alt="Hình ảnh minh chứng"
                            className="max-h-[82vh] max-w-[90vw] rounded-2xl object-contain shadow-2xl"
                        />
                    </div>
                </div>
            ) : null}
        </SocialAssistancePage>
    );
}
