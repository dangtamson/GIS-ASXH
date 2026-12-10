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
    SocialAssistanceProgramStatus
} from "@/types/social-assistance";
import { Alert, App, Button, DatePicker, Form, Input, Modal, Popconfirm, Select, Space, Table, Tag, Tooltip } from "antd";
import type { TableColumnsType } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { Download, FileText, FolderHeart, Pencil, Plus, Radio, Search, Trash2, X } from "lucide-react";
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
    PUBLISHED: "Đang triển khai",
    CLOSED: "Đã đóng"
};

const PROGRAM_DOC_ENTITY_TYPE = "social_assistance_program";
const PROGRAM_DOC_BUCKET = "social_assistance_program";
const PROGRAM_DOC_EXTENSIONS = ["pdf", "doc", "docx", "xls", "xlsx", "jpg", "jpeg", "png", "webp"];
const toSafeFileName = (fileName: string): string =>
    fileName.trim().replace(/[^\w.\-]+/g, "_").replace(/^_+|_+$/g, "") || "program-document";

type ProgramResponse = { items: SocialAssistanceProgram[] };
type ProgramItemResponse = { item: SocialAssistanceProgram };
type ProgramFormValues = Omit<SocialAssistanceProgram, "id" | "startDate" | "endDate" | "status"> & {
    startDate: Dayjs;
    endDate: Dayjs;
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

    const visibleItems = items.filter((item) => (!statusFilter || item.status === statusFilter)
        && `${item.title} ${getSocialAssistanceCategoryLabel(item.category)}`.toLocaleLowerCase("vi").includes(search.trim().toLocaleLowerCase("vi")));

    const loadPrograms = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await api.get<ProgramResponse>(endpoints.socialAssistance.programs);
            setItems(response.items ?? []);
        } catch (loadError) {
            setError(loadError instanceof Error ? loadError.message : "Không thể tải chương trình.");
        } finally {
            setLoading(false);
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
    }, [loadPrograms]);

    const openCreate = () => {
        setEditing(null);
        setDocAttachments([]);
        setExistingDocs([]);
        form.resetFields();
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
            endDate: dayjs(program.endDate)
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
            const payload = {
                ...values,
                startDate: values.startDate.format("YYYY-MM-DD"),
                endDate: values.endDate.format("YYYY-MM-DD")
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

            message.success(editing ? "Đã cập nhật chương trình." : "Đã tạo chương trình ở trạng thái bản nháp.");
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
            message.success(status === "PUBLISHED" ? "Đã công khai chương trình." : "Đã đóng chương trình.");
        } catch (statusError) {
            message.error(statusError instanceof Error ? statusError.message : "Không thể đổi trạng thái.");
        }
    };

    const columns: TableColumnsType<SocialAssistanceProgram> = [
        { title: "Chương trình", dataIndex: "title", key: "title", width: 240 },
        { title: "Nhóm hỗ trợ", dataIndex: "category", key: "category", width: 160, render: getSocialAssistanceCategoryLabel },
        { title: "Thời gian", key: "dates", render: (_, row) => `${dayjs(row.startDate).format("DD/MM/YYYY")} – ${dayjs(row.endDate).format("DD/MM/YYYY")}` },
        {
            title: "Trạng thái",
            dataIndex: "status",
            key: "status",
            render: (status: SocialAssistanceProgramStatus) => <Tag color={STATUS_COLORS[status]}>{STATUS_LABELS[status]}</Tag>
        },
        {
            title: "Thao tác",
            key: "actions",
            width: 210,
            render: (_, row) => (
                <Space wrap>
                    <Tooltip title="Sửa chương trình & văn bản"><Button aria-label="Sửa chương trình" icon={<Pencil size={15} />} onClick={() => openEdit(row)} /></Tooltip>
                    {row.status === "DRAFT" ? (
                        <Button icon={<Radio size={15} />} onClick={() => void setProgramStatus(row, "PUBLISHED")}>Công khai</Button>
                    ) : null}
                    {row.status === "PUBLISHED" ? (
                        <Popconfirm title="Đóng chương trình này?" okText="Đóng chương trình" cancelText="Hủy" onConfirm={() => void setProgramStatus(row, "CLOSED")}><Button danger icon={<X size={15} />}>Đóng</Button></Popconfirm>
                    ) : null}
                </Space>
            )
        }
    ];

    return (
        <SocialAssistancePage title="Chương trình an sinh" icon={FolderHeart} actions={<Button type="primary" icon={<Plus size={16} />} onClick={openCreate}>Tạo chương trình</Button>}>
            {error ? <Alert type="error" showIcon message={error} /> : null}
            <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                <SocialAssistanceToolbar>
                    <Input aria-label="Tìm chương trình" prefix={<Search size={16} className="text-gray-400" />} allowClear placeholder="Tên chương trình, nhóm hỗ trợ" value={search} onChange={(event) => setSearch(event.target.value)} />
                    <Select aria-label="Trạng thái chương trình" allowClear placeholder="Tất cả trạng thái" value={statusFilter} options={Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }))} onChange={setStatusFilter} />
                    <span className="self-center text-sm text-gray-500">{visibleItems.length} chương trình</span>
                </SocialAssistanceToolbar>
                <Table rowKey="id" columns={columns} dataSource={visibleItems} loading={loading} pagination={{ pageSize: 20, hideOnSinglePage: true }} scroll={{ x: 800 }} locale={{ emptyText: "Không có chương trình phù hợp" }} />
            </section>

            <Modal
                title={editing ? "Cập nhật chương trình" : "Tạo chương trình an sinh"}
                open={modalOpen}
                onCancel={() => setModalOpen(false)}
                onOk={() => void saveProgram()}
                confirmLoading={saving}
                width={720}
                okText="Lưu"
                cancelText="Hủy"
                destroyOnHidden
            >
                <Form form={form} layout="vertical">
                    <Form.Item label="Tên chương trình" name="title" rules={[{ required: true, whitespace: true }]}>
                        <Input maxLength={255} />
                    </Form.Item>
                    <Form.Item label="Nhóm hỗ trợ" name="category" rules={[{ required: true }]}>
                        <Select options={CATEGORY_OPTIONS} />
                    </Form.Item>
                    <Form.Item label="Mô tả công khai" name="publicDescription" rules={[{ required: true, whitespace: true }]}>
                        <Input.TextArea autoSize={{ minRows: 3, maxRows: 6 }} maxLength={5000} showCount />
                    </Form.Item>
                    <Form.Item label="Điều kiện tham gia" name="eligibilitySummary" rules={[{ required: true, whitespace: true }]}>
                        <Input.TextArea autoSize={{ minRows: 2, maxRows: 4 }} maxLength={2000} />
                    </Form.Item>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <Form.Item label="Ngày bắt đầu" name="startDate" rules={[{ required: true }]}>
                            <DatePicker className="w-full" format="DD/MM/YYYY" />
                        </Form.Item>
                        <Form.Item label="Ngày kết thúc" name="endDate" rules={[{ required: true }]}>
                            <DatePicker className="w-full" format="DD/MM/YYYY" />
                        </Form.Item>
                    </div>
                </Form>

                <div className="mt-4 border-t border-slate-200 pt-4">
                    <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800">
                        <FileText size={16} className="text-red-600" />
                        <span>Văn bản chính thức đính kèm (Kế hoạch / Công văn / Quyết định)</span>
                    </div>
                    <p className="mb-3 text-xs text-slate-500">
                        Hỗ trợ tải lên file PDF, Word, Excel hoặc ảnh scan để người dân và đơn vị tra cứu công khai.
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
                                            Tải về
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
        </SocialAssistancePage>
    );
}
