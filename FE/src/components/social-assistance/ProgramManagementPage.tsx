"use client";

import { api } from "@/lib/api";
import { endpoints } from "@/lib/endpoints";
import { getSocialAssistanceCategoryLabel } from "@/lib/social-assistance-utils";
import { UploadAttachmentsField } from "@/components/controller";
import type { AttachmentType } from "@/components/controller/input/UploadAttachmentField";
import { SocialAssistancePage, SocialAssistanceToolbar } from "./SocialAssistanceLayout";
import type {
    SocialAssistanceProgram,
    SocialAssistanceProgramDocument,
    SocialAssistanceProgramStatus,
    SocialAssistancePublicPortal
} from "@/types/social-assistance";
import {
    Alert,
    App,
    Button,
    DatePicker,
    Drawer,
    Form,
    Input,
    Modal,
    Popconfirm,
    Select,
    Space,
    Spin,
    Switch,
    Table,
    Tag,
    Tooltip,
    Typography
} from "antd";
import type { TableColumnsType } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import {
    Copy,
    Download,
    ExternalLink,
    FileText,
    FolderHeart,
    Globe,
    Pencil,
    Plus,
    Radio,
    Search,
    Trash2,
    X
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

const CATEGORY_OPTIONS = [
    { value: "FOOD", label: "Lương thực, thực phẩm" },
    { value: "HEALTHCARE", label: "Y tế" },
    { value: "HOUSING", label: "Nhà ở" },
    { value: "EDUCATION", label: "Giáo dục" },
    { value: "LIVELIHOOD", label: "Sinh kế" },
    { value: "CASH", label: "Tiền mặt" },
    { value: "OTHER", label: "Khác" }
];

const STATUS_COLORS: Record<SocialAssistanceProgramStatus, string> = {
    DRAFT: "default",
    PUBLISHED: "green",
    CLOSED: "red"
};
const STATUS_LABELS: Record<SocialAssistanceProgramStatus, string> = {
    DRAFT: "Bản nháp",
    PUBLISHED: "Đang vận động",
    CLOSED: "Đã kết thúc"
};

const PROGRAM_DOC_ENTITY_TYPE = "social_assistance_program";
const PROGRAM_DOC_BUCKET = "social_assistance_program";
const PROGRAM_DOC_EXTENSIONS = ["pdf", "doc", "docx", "xls", "xlsx", "jpg", "jpeg", "png", "webp"];
const toSafeFileName = (fileName: string): string =>
    fileName.trim().replace(/[^\w.\-]+/g, "_").replace(/^_+|_+$/g, "") || "program-document";

type ProgramResponse = { items: SocialAssistanceProgram[] };
type ProgramItemResponse = { item: SocialAssistanceProgram };
type PortalResponse = { portal: SocialAssistancePublicPortal };
type ProgramFormValues = Omit<SocialAssistanceProgram, "id" | "startDate" | "endDate" | "status"> & {
    startDate: Dayjs;
    endDate: Dayjs;
    publishNow?: boolean;
};

export default function ProgramManagementPage() {
    const [form] = Form.useForm<ProgramFormValues>();
    const { message } = App.useApp();
    const [items, setItems] = useState<SocialAssistanceProgram[]>([]);
    const [editing, setEditing] = useState<SocialAssistanceProgram | null>(null);
    const [modalOpen, setModalOpen] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState<SocialAssistanceProgramStatus>();
    const [docAttachments, setDocAttachments] = useState<AttachmentType[]>([]);
    const [existingDocs, setExistingDocs] = useState<SocialAssistanceProgramDocument[]>([]);
    const [loadingDocs, setLoadingDocs] = useState(false);

    // Public portal settings drawer (replaces standalone /an-sinh/cong-khai menu)
    const [portalDrawerOpen, setPortalDrawerOpen] = useState(false);
    const [portal, setPortal] = useState<SocialAssistancePublicPortal | null>(null);
    const [portalLoading, setPortalLoading] = useState(false);
    const [portalSaving, setPortalSaving] = useState(false);

    const visibleItems = items.filter((item) => (!statusFilter || item.status === statusFilter)
        && `${item.title} ${getSocialAssistanceCategoryLabel(item.category)}`.toLocaleLowerCase("vi").includes(search.trim().toLocaleLowerCase("vi")));

    const loadPrograms = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await api.get<ProgramResponse>(endpoints.socialAssistance.programs);
            setItems(response.items ?? []);
        } catch (loadError) {
            setError(loadError instanceof Error ? loadError.message : "Không thể tải chương trình vận động.");
        } finally {
            setLoading(false);
        }
    }, []);

    const loadPortal = useCallback(async () => {
        setPortalLoading(true);
        try {
            const response = await api.get<PortalResponse>(endpoints.socialAssistance.publicPortal);
            setPortal(response.portal);
        } catch {
            setPortal(null);
        } finally {
            setPortalLoading(false);
        }
    }, []);

    const loadProgramDocs = useCallback(async (programId: string) => {
        setLoadingDocs(true);
        try {
            const response = await api.get<{ items?: SocialAssistanceProgramDocument[] }>(
                `${endpoints.admin.files}?entityType=${PROGRAM_DOC_ENTITY_TYPE}&entityId=${encodeURIComponent(programId)}&limit=50`
            );
            setExistingDocs(response.items ?? []);
        } catch {
            setExistingDocs([]);
        } finally {
            setLoadingDocs(false);
        }
    }, []);

    useEffect(() => {
        void loadPrograms();
        void loadPortal();
    }, [loadPrograms, loadPortal]);

    const openCreate = () => {
        setEditing(null);
        setDocAttachments([]);
        setExistingDocs([]);
        form.resetFields();
        form.setFieldsValue({
            publishNow: true,
            startDate: dayjs(),
            endDate: dayjs().add(3, "month")
        });
        setModalOpen(true);
    };

    const openEdit = (program: SocialAssistanceProgram) => {
        setEditing(program);
        setDocAttachments([]);
        form.setFieldsValue({
            title: program.title,
            publicDescription: program.publicDescription,
            category: program.category,
            eligibilitySummary: program.eligibilitySummary,
            startDate: dayjs(program.startDate),
            endDate: dayjs(program.endDate),
            publishNow: program.status === "PUBLISHED"
        });
        setModalOpen(true);
        void loadProgramDocs(program.id);
    };

    const downloadDoc = async (doc: SocialAssistanceProgramDocument) => {
        try {
            const response = await api.get<{ downloadUrl?: string }>(endpoints.admin.fileDownload(doc.uuid));
            if (response.downloadUrl) {
                window.open(response.downloadUrl, "_blank", "noopener,noreferrer");
            }
        } catch (downloadError) {
            message.error(downloadError instanceof Error ? downloadError.message : "Không thể tải văn bản.");
        }
    };

    const deleteDoc = async (doc: SocialAssistanceProgramDocument) => {
        try {
            await api.delete(`${endpoints.admin.files}/${doc.uuid}`);
            setExistingDocs((current) => current.filter((item) => item.uuid !== doc.uuid));
            message.success("Đã xóa văn bản đính kèm.");
        } catch (deleteError) {
            message.error(deleteError instanceof Error ? deleteError.message : "Không thể xóa văn bản.");
        }
    };

    const saveProgram = async () => {
        try {
            const values = await form.validateFields();
            setSaving(true);
            const { publishNow, startDate, endDate, ...rest } = values;
            const payload = {
                ...rest,
                startDate: startDate.format("YYYY-MM-DD"),
                endDate: endDate.format("YYYY-MM-DD"),
                ...(editing
                    ? {}
                    : { status: publishNow ? ("PUBLISHED" as const) : ("DRAFT" as const) })
            };
            let savedProgramId = editing?.id;
            if (editing) {
                const response = await api.patch<ProgramItemResponse>(endpoints.socialAssistance.program(editing.id), payload);
                savedProgramId = response.item.id;
                setItems((current) => current.map((item) => item.id === response.item.id ? response.item : item));
            } else {
                const response = await api.post<ProgramItemResponse>(endpoints.socialAssistance.programs, payload);
                savedProgramId = response.item?.id;
                await loadPrograms();
            }

            if (savedProgramId && docAttachments.length > 0) {
                await Promise.all(
                    docAttachments.map((attachment, index) =>
                        api.post(endpoints.admin.files, {
                            fileName: attachment.fileName,
                            fileSize: attachment.fileSize,
                            mimeType: attachment.mimeType,
                            fileContentBase64: attachment.fileContentBase64,
                            storageBucket: PROGRAM_DOC_BUCKET,
                            storagePath: `documents/${savedProgramId}/${Date.now()}-${index}-${toSafeFileName(attachment.fileName)}`,
                            entityType: PROGRAM_DOC_ENTITY_TYPE,
                            entityId: savedProgramId
                        })
                    )
                );
            }

            message.success(
                editing
                    ? "Đã cập nhật chương trình vận động."
                    : publishNow
                        ? "Đã đăng và công khai chương trình vận động."
                        : "Đã lưu chương trình ở trạng thái bản nháp."
            );
            setDocAttachments([]);
            setModalOpen(false);
        } catch (saveError) {
            if (saveError instanceof Error && "errorFields" in saveError) return;
            message.error(saveError instanceof Error ? saveError.message : "Không thể lưu chương trình.");
        } finally {
            setSaving(false);
        }
    };

    const setProgramStatus = async (program: SocialAssistanceProgram, status: SocialAssistanceProgramStatus) => {
        try {
            const response = await api.patch<ProgramItemResponse>(endpoints.socialAssistance.program(program.id), { status });
            setItems((current) => current.map((item) => item.id === response.item.id ? response.item : item));
            message.success(status === "PUBLISHED" ? "Đã công khai chương trình vận động." : "Đã kết thúc chương trình.");
        } catch (statusError) {
            message.error(statusError instanceof Error ? statusError.message : "Không thể đổi trạng thái.");
        }
    };

    const updatePortalFlag = async (
        field: "intakeEnabled" | "programsEnabled" | "resultsEnabled" | "allocationsEnabled",
        checked: boolean
    ) => {
        if (!portal) return;
        setPortalSaving(true);
        try {
            const response = await api.put<PortalResponse>(endpoints.socialAssistance.publicPortal, {
                intakeEnabled: field === "intakeEnabled" ? checked : portal.intakeEnabled,
                programsEnabled: field === "programsEnabled" ? checked : portal.programsEnabled,
                resultsEnabled: field === "resultsEnabled" ? checked : portal.resultsEnabled,
                allocationsEnabled: field === "allocationsEnabled" ? checked : portal.allocationsEnabled
            });
            setPortal(response.portal);
            message.success("Đã cập nhật cấu hình cổng công khai.");
        } catch (updateError) {
            message.error(updateError instanceof Error ? updateError.message : "Không thể cập nhật cổng công khai.");
        } finally {
            setPortalSaving(false);
        }
    };

    const portalPath = portal ? `/an-sinh/${portal.publicAlias || portal.publicSlug}` : "";
    const publicPortalFullUrl = typeof window !== "undefined" && portalPath ? `${window.location.origin}${portalPath}` : portalPath;

    const copyPublicUrl = async () => {
        if (!publicPortalFullUrl) return;
        try {
            await navigator.clipboard.writeText(publicPortalFullUrl);
            message.success("Đã sao chép đường dẫn cổng công khai.");
        } catch {
            message.info(publicPortalFullUrl);
        }
    };

    const columns: TableColumnsType<SocialAssistanceProgram> = [
        {
            title: "Chương trình vận động",
            dataIndex: "title",
            key: "title",
            width: 280,
            render: (value: string, row) => (
                <div>
                    <div className="font-medium text-slate-900">{value}</div>
                    <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{row.publicDescription}</p>
                </div>
            )
        },
        { title: "Nhóm hỗ trợ", dataIndex: "category", key: "category", width: 160, render: getSocialAssistanceCategoryLabel },
        { title: "Thời gian", key: "dates", width: 190, render: (_, row) => `${dayjs(row.startDate).format("DD/MM/YYYY")} – ${dayjs(row.endDate).format("DD/MM/YYYY")}` },
        {
            title: "Trạng thái",
            dataIndex: "status",
            key: "status",
            width: 140,
            render: (status: SocialAssistanceProgramStatus) => <Tag color={STATUS_COLORS[status]}>{STATUS_LABELS[status]}</Tag>
        },
        {
            title: "Thao tác",
            key: "actions",
            width: 220,
            render: (_, row) => (
                <Space wrap>
                    <Tooltip title="Sửa chương trình & văn bản"><Button aria-label="Sửa chương trình" icon={<Pencil size={15} />} onClick={() => openEdit(row)} /></Tooltip>
                    {row.status !== "PUBLISHED" ? (
                        <Button type="primary" ghost icon={<Radio size={15} />} onClick={() => void setProgramStatus(row, "PUBLISHED")}>
                            Công khai
                        </Button>
                    ) : null}
                    {row.status === "PUBLISHED" ? (
                        <Popconfirm title="Kết thúc chương trình này?" okText="Kết thúc" cancelText="Hủy" onConfirm={() => void setProgramStatus(row, "CLOSED")}>
                            <Button danger icon={<X size={15} />}>Kết thúc</Button>
                        </Popconfirm>
                    ) : null}
                </Space>
            )
        }
    ];

    return (
        <SocialAssistancePage
            title="Chương trình vận động"
            icon={FolderHeart}
            actions={
                <Space wrap>
                    {portalPath ? (
                        <Button icon={<Globe size={15} />} onClick={() => setPortalDrawerOpen(true)}>
                            Cổng công khai
                        </Button>
                    ) : null}
                    <Button type="primary" icon={<Plus size={16} />} onClick={openCreate}>
                        Đăng chương trình mới
                    </Button>
                </Space>
            }
        >
            {error ? <Alert type="error" showIcon message={error} /> : null}
            <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                <SocialAssistanceToolbar title="Tìm kiếm chương trình vận động">
                    <Input aria-label="Tìm chương trình" prefix={<Search size={16} className="text-gray-400" />} allowClear placeholder="Tên chương trình, nhóm hỗ trợ" value={search} onChange={(event) => setSearch(event.target.value)} />
                    <Select aria-label="Trạng thái chương trình" allowClear placeholder="Tất cả trạng thái" value={statusFilter} options={Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }))} onChange={setStatusFilter} />
                    <span className="self-center text-sm text-gray-500">{visibleItems.length} chương trình</span>
                </SocialAssistanceToolbar>
                <Table rowKey="id" columns={columns} dataSource={visibleItems} loading={loading} pagination={{ pageSize: 20, hideOnSinglePage: true }} scroll={{ x: 880 }} locale={{ emptyText: "Chưa có chương trình vận động nào" }} />
            </section>

            <Modal
                title={editing ? "Cập nhật chương trình vận động" : "Đăng nhu cầu / Chương trình vận động mới"}
                open={modalOpen}
                onCancel={() => setModalOpen(false)}
                onOk={() => void saveProgram()}
                confirmLoading={saving}
                width={720}
                okText={editing ? "Lưu thay đổi" : "Đăng chương trình"}
                cancelText="Hủy"
                destroyOnHidden
            >
                <Form form={form} layout="vertical">
                    <Form.Item label="Tên chương trình / Nhu cầu vận động" name="title" rules={[{ required: true, whitespace: true, message: "Vui lòng nhập tên chương trình" }]}>
                        <Input maxLength={255} placeholder="VD: Vận động xây dựng 50 căn nhà Đại đoàn kết năm 2026" />
                    </Form.Item>
                    <Form.Item label="Nhóm hỗ trợ" name="category" rules={[{ required: true, message: "Vui lòng chọn nhóm hỗ trợ" }]}>
                        <Select options={CATEGORY_OPTIONS} placeholder="Chọn nhóm hỗ trợ" />
                    </Form.Item>
                    <Form.Item label="Nội dung & Mục tiêu vận động (hiển thị công khai)" name="publicDescription" rules={[{ required: true, whitespace: true, message: "Vui lòng nhập mô tả công khai" }]}>
                        <Input.TextArea autoSize={{ minRows: 3, maxRows: 6 }} maxLength={5000} showCount placeholder="Mô tả rõ mục đích, nhu cầu cần hỗ trợ để người dân, doanh nghiệp dễ nắm bắt..." />
                    </Form.Item>
                    <Form.Item label="Đối tượng thụ hưởng / Điều kiện tham gia" name="eligibilitySummary" rules={[{ required: true, whitespace: true, message: "Vui lòng nhập đối tượng thụ hưởng" }]}>
                        <Input.TextArea autoSize={{ minRows: 2, maxRows: 4 }} maxLength={2000} placeholder="VD: Hộ nghèo, cận nghèo, hộ có hoàn cảnh đặc biệt khó khăn trên địa bàn TP. Cần Thơ" />
                    </Form.Item>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <Form.Item label="Ngày bắt đầu" name="startDate" rules={[{ required: true, message: "Vui lòng chọn ngày bắt đầu" }]}>
                            <DatePicker className="w-full" format="DD/MM/YYYY" />
                        </Form.Item>
                        <Form.Item label="Ngày kết thúc" name="endDate" rules={[{ required: true, message: "Vui lòng chọn ngày kết thúc" }]}>
                            <DatePicker className="w-full" format="DD/MM/YYYY" />
                        </Form.Item>
                    </div>
                    {!editing ? (
                        <Form.Item label="Công khai ngay trên cổng thông tin" name="publishNow" valuePropName="checked">
                            <Switch checkedChildren="Công khai ngay" unCheckedChildren="Lưu nháp" />
                        </Form.Item>
                    ) : null}
                </Form>

                <div className="mt-4 border-t border-slate-200 pt-4">
                    <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800">
                        <FileText size={16} className="text-red-700" />
                        <span>Văn bản đính kèm (Thư ngỏ / Kế hoạch / Công văn vận động)</span>
                    </div>
                    <p className="mb-3 text-xs text-slate-500">
                        Hỗ trợ tải lên file PDF, Word, Excel hoặc ảnh scan để người dân và doanh nghiệp xem trực tiếp.
                    </p>
                    {editing && (loadingDocs || existingDocs.length > 0) ? (
                        <div className="mb-3 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                            <div className="text-xs font-medium text-slate-600">
                                {loadingDocs ? "Đang tải danh sách văn bản..." : `Đã đính kèm (${existingDocs.length})`}
                            </div>
                            {existingDocs.map((doc) => (
                                <div key={doc.uuid} className="flex items-center justify-between gap-2 rounded bg-white px-3 py-2 text-sm shadow-xs">
                                    <span className="truncate font-medium text-slate-800">{doc.fileName}</span>
                                    <Space size={4}>
                                        <Button size="small" icon={<Download size={14} />} onClick={() => void downloadDoc(doc)}>
                                            Xem / Tải
                                        </Button>
                                        <Popconfirm title="Xóa văn bản này?" okText="Xóa" cancelText="Hủy" onConfirm={() => void deleteDoc(doc)}>
                                            <Button size="small" danger icon={<Trash2 size={14} />} />
                                        </Popconfirm>
                                    </Space>
                                </div>
                            ))}
                        </div>
                    ) : null}
                    <UploadAttachmentsField
                        value={docAttachments}
                        onChange={(next) => setDocAttachments(next.slice(0, 5))}
                        visibleExtensions={PROGRAM_DOC_EXTENSIONS}
                        readOnly={saving}
                        multiple
                    />
                </div>
            </Modal>

            <Drawer
                title="Cấu hình cổng thông tin công khai"
                open={portalDrawerOpen}
                onClose={() => setPortalDrawerOpen(false)}
                width="min(520px, calc(100vw - 24px))"
            >
                <Spin spinning={portalLoading}>
                    {portal ? (
                        <div className="space-y-5">
                            <div className="rounded-xl border border-red-100 bg-red-50/50 p-4">
                                <p className="text-xs font-semibold uppercase tracking-wide text-red-700">
                                    Đường dẫn trang chủ công khai
                                </p>
                                <Typography.Paragraph className="!mb-3 !mt-1 font-mono text-xs text-slate-800 break-all">
                                    {publicPortalFullUrl}
                                </Typography.Paragraph>
                                <Space wrap>
                                    <Button icon={<Copy size={14} />} onClick={() => void copyPublicUrl()}>
                                        Sao chép đường dẫn
                                    </Button>
                                    <Button
                                        type="primary"
                                        icon={<ExternalLink size={14} />}
                                        href={portalPath}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        Mở cổng công khai
                                    </Button>
                                </Space>
                            </div>

                            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
                                <div className="flex items-center justify-between gap-4 p-4">
                                    <div>
                                        <p className="text-sm font-semibold text-slate-900">Công khai chương trình vận động &amp; ủng hộ</p>
                                        <p className="text-xs text-slate-500">Hiển thị các chương trình đang vận động và biểu mẫu đăng ký ủng hộ.</p>
                                    </div>
                                    <Switch
                                        checked={portal.programsEnabled}
                                        loading={portalSaving}
                                        onChange={(checked) => void updatePortalFlag("programsEnabled", checked)}
                                    />
                                </div>
                                <div className="flex items-center justify-between gap-4 p-4">
                                    <div>
                                        <p className="text-sm font-semibold text-slate-900">Tiếp nhận yêu cầu hỗ trợ trực tuyến</p>
                                        <p className="text-xs text-slate-500">Cho phép người dân gửi đề nghị hỗ trợ khó khăn trực tiếp trên cổng.</p>
                                    </div>
                                    <Switch
                                        checked={portal.intakeEnabled}
                                        loading={portalSaving}
                                        onChange={(checked) => void updatePortalFlag("intakeEnabled", checked)}
                                    />
                                </div>
                                <div className="flex items-center justify-between gap-4 p-4">
                                    <div>
                                        <p className="text-sm font-semibold text-slate-900">Công khai công văn hỗ trợ</p>
                                        <p className="text-xs text-slate-500">Hiển thị danh sách công văn và tệp đính kèm trên cổng thông tin.</p>
                                    </div>
                                    <Switch
                                        checked={portal.allocationsEnabled}
                                        loading={portalSaving}
                                        onChange={(checked) => void updatePortalFlag("allocationsEnabled", checked)}
                                    />
                                </div>
                                <div className="flex items-center justify-between gap-4 p-4">
                                    <div>
                                        <p className="text-sm font-semibold text-slate-900">Công khai bản đồ &amp; thống kê hỗ trợ</p>
                                        <p className="text-xs text-slate-500">Hiển thị bản đồ 2D và số liệu tổng hợp công khai theo xã/phường.</p>
                                    </div>
                                    <Switch
                                        checked={portal.resultsEnabled}
                                        loading={portalSaving}
                                        onChange={(checked) => void updatePortalFlag("resultsEnabled", checked)}
                                    />
                                </div>
                            </div>
                        </div>
                    ) : (
                        <Alert type="warning" showIcon message="Không tải được cấu hình cổng công khai." />
                    )}
                </Spin>
            </Drawer>
        </SocialAssistancePage>
    );
}
