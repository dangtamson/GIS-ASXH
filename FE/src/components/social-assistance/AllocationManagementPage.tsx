"use client";

import { UploadAttachmentsField } from "@/components/controller";
import type { AttachmentType } from "@/components/controller/input/UploadAttachmentField";
import { api } from "@/lib/api";
import { endpoints } from "@/lib/endpoints";
import type {
    SocialAssistanceDispatch,
    SocialAssistanceDispatchStatus,
    SocialAssistanceProgram,
    SocialAssistanceProgramDocument
} from "@/types/social-assistance";
import {
    Alert,
    App,
    Button,
    DatePicker,
    Drawer,
    Empty,
    Form,
    Input,
    Modal,
    Popconfirm,
    Select,
    Space,
    Switch,
    Table,
    Tag,
    Tooltip,
    Typography
} from "antd";
import type { TableColumnsType } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import {
    Download,
    Eye,
    FileText,
    Globe,
    Paperclip,
    Pencil,
    Plus,
    RotateCw,
    Search,
    Trash2
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { SocialAssistancePage, SocialAssistanceToolbar } from "./SocialAssistanceLayout";

const DISPATCH_FILE_ENTITY_TYPE = "social_assistance_dispatch";
const DISPATCH_FILE_BUCKET = "social_assistance_dispatch";
const DISPATCH_FILE_EXTENSIONS = ["pdf", "doc", "docx", "xls", "xlsx", "jpg", "jpeg", "png", "webp"];

const toSafeFileName = (fileName: string): string =>
    fileName.trim().replace(/[^\w.\-]+/g, "_").replace(/^_+|_+$/g, "") || "cong-van";

const STATUS_LABELS: Record<SocialAssistanceDispatchStatus, string> = {
    PUBLISHED: "Đang công khai",
    DRAFT: "Bản nháp"
};

const STATUS_COLORS: Record<SocialAssistanceDispatchStatus, string> = {
    PUBLISHED: "green",
    DRAFT: "default"
};

type DispatchFormValues = {
    documentNumber: string;
    documentDate: Dayjs;
    title: string;
    content: string;
    programId?: string | null;
    published: boolean;
};

export default function AllocationManagementPage() {
    const [form] = Form.useForm<DispatchFormValues>();
    const { message } = App.useApp();

    const [dispatches, setDispatches] = useState<SocialAssistanceDispatch[]>([]);
    const [programs, setPrograms] = useState<SocialAssistanceProgram[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState<SocialAssistanceDispatchStatus>();
    const [programFilter, setProgramFilter] = useState<string>();

    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<SocialAssistanceDispatch | null>(null);
    const [viewing, setViewing] = useState<SocialAssistanceDispatch | null>(null);
    const [newAttachments, setNewAttachments] = useState<AttachmentType[]>([]);
    const [existingFiles, setExistingFiles] = useState<SocialAssistanceProgramDocument[]>([]);

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [dispatchRes, programRes] = await Promise.all([
                api.get<{ items: SocialAssistanceDispatch[] }>(endpoints.socialAssistance.dispatches()),
                api.get<{ items: SocialAssistanceProgram[] }>(endpoints.socialAssistance.programs)
            ]);
            setDispatches(dispatchRes.items ?? []);
            setPrograms(programRes.items ?? []);
        } catch (loadError) {
            setError(loadError instanceof Error ? loadError.message : "Không thể tải danh sách công văn.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadData();
    }, [loadData]);

    const visibleDispatches = useMemo(() => {
        const keyword = search.trim().toLocaleLowerCase("vi");
        return dispatches.filter((item) => {
            if (statusFilter && item.status !== statusFilter) return false;
            if (programFilter && item.programId !== programFilter) return false;
            if (!keyword) return true;
            return `${item.documentNumber} ${item.title} ${item.content} ${item.programTitle ?? ""}`
                .toLocaleLowerCase("vi")
                .includes(keyword);
        });
    }, [dispatches, programFilter, search, statusFilter]);

    const openCreate = () => {
        setEditing(null);
        setNewAttachments([]);
        setExistingFiles([]);
        form.resetFields();
        form.setFieldsValue({
            documentDate: dayjs(),
            published: true
        });
        setModalOpen(true);
    };

    const openEdit = (dispatch: SocialAssistanceDispatch) => {
        setEditing(dispatch);
        setNewAttachments([]);
        setExistingFiles(dispatch.files ?? []);
        form.setFieldsValue({
            documentNumber: dispatch.documentNumber,
            documentDate: dayjs(dispatch.documentDate),
            title: dispatch.title,
            content: dispatch.content,
            programId: dispatch.programId ?? undefined,
            published: dispatch.status === "PUBLISHED"
        });
        setModalOpen(true);
    };

    const openFile = async (file: SocialAssistanceProgramDocument) => {
        try {
            const response = await api.get<{ downloadUrl?: string }>(endpoints.admin.fileDownload(file.uuid));
            if (response.downloadUrl) {
                window.open(response.downloadUrl, "_blank", "noopener,noreferrer");
            }
        } catch (downloadError) {
            message.error(downloadError instanceof Error ? downloadError.message : "Không thể mở tệp đính kèm.");
        }
    };

    const deleteExistingFile = async (file: SocialAssistanceProgramDocument) => {
        try {
            await api.delete(`${endpoints.admin.files}/${file.uuid}`);
            setExistingFiles((prev) => prev.filter((item) => item.uuid !== file.uuid));
            setDispatches((prev) =>
                prev.map((d) => ({
                    ...d,
                    files: (d.files ?? []).filter((f) => f.uuid !== file.uuid)
                }))
            );
            setViewing((prev) =>
                prev ? { ...prev, files: (prev.files ?? []).filter((f) => f.uuid !== file.uuid) } : null
            );
            message.success("Đã xóa tệp đính kèm.");
        } catch (deleteError) {
            message.error(deleteError instanceof Error ? deleteError.message : "Không thể xóa tệp đính kèm.");
        }
    };

    const saveDispatch = async () => {
        try {
            const values = await form.validateFields();
            setSaving(true);
            const payload = {
                documentNumber: values.documentNumber.trim(),
                documentDate: values.documentDate.format("YYYY-MM-DD"),
                title: values.title.trim(),
                content: values.content.trim(),
                programId: values.programId || null,
                status: values.published ? ("PUBLISHED" as const) : ("DRAFT" as const)
            };

            let savedId = editing?.id;
            if (editing) {
                await api.patch(endpoints.socialAssistance.dispatch(editing.id), payload);
            } else {
                const created = await api.post<{ item: SocialAssistanceDispatch }>(
                    endpoints.socialAssistance.dispatches(),
                    payload
                );
                savedId = created.item?.id;
            }

            if (savedId && newAttachments.length > 0) {
                await Promise.all(
                    newAttachments.map((attachment, index) =>
                        api.post(endpoints.admin.files, {
                            fileName: attachment.fileName,
                            fileSize: attachment.fileSize,
                            mimeType: attachment.mimeType,
                            fileContentBase64: attachment.fileContentBase64,
                            storageBucket: DISPATCH_FILE_BUCKET,
                            storagePath: `dispatches/${savedId}/${Date.now()}-${index}-${toSafeFileName(attachment.fileName)}`,
                            entityType: DISPATCH_FILE_ENTITY_TYPE,
                            entityId: savedId
                        })
                    )
                );
            }

            message.success(editing ? "Đã cập nhật công văn." : "Đã đăng công văn hỗ trợ.");
            setModalOpen(false);
            setNewAttachments([]);
            await loadData();
        } catch (saveError) {
            if (saveError instanceof Error && "errorFields" in saveError) return;
            message.error(saveError instanceof Error ? saveError.message : "Không thể lưu công văn.");
        } finally {
            setSaving(false);
        }
    };

    const togglePublishStatus = async (dispatch: SocialAssistanceDispatch) => {
        const nextStatus: SocialAssistanceDispatchStatus = dispatch.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
        try {
            await api.patch(endpoints.socialAssistance.dispatch(dispatch.id), { status: nextStatus });
            message.success(nextStatus === "PUBLISHED" ? "Đã công khai công văn." : "Đã chuyển về bản nháp.");
            await loadData();
        } catch (toggleError) {
            message.error(toggleError instanceof Error ? toggleError.message : "Không thể đổi trạng thái công văn.");
        }
    };

    const removeDispatch = async (dispatch: SocialAssistanceDispatch) => {
        try {
            await api.delete(endpoints.socialAssistance.dispatch(dispatch.id));
            message.success("Đã xóa công văn.");
            if (viewing?.id === dispatch.id) setViewing(null);
            await loadData();
        } catch (removeError) {
            message.error(removeError instanceof Error ? removeError.message : "Không thể xóa công văn.");
        }
    };

    const columns: TableColumnsType<SocialAssistanceDispatch> = [
        {
            title: "Số công văn",
            dataIndex: "documentNumber",
            key: "documentNumber",
            width: 170,
            render: (value: string, row) => (
                <button
                    type="button"
                    onClick={() => setViewing(row)}
                    className="text-left hover:underline"
                >
                    <span className="block font-semibold text-red-700">{value}</span>
                    <span className="mt-0.5 block text-xs text-slate-500">
                        {dayjs(row.documentDate).format("DD/MM/YYYY")}
                    </span>
                </button>
            )
        },
        {
            title: "Tiêu đề & Nội dung",
            dataIndex: "title",
            key: "title",
            width: 340,
            render: (value: string, row) => (
                <div>
                    <button
                        type="button"
                        onClick={() => setViewing(row)}
                        className="text-left font-medium text-slate-900 hover:text-red-700"
                    >
                        {value}
                    </button>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500">{row.content}</p>
                </div>
            )
        },
        {
            title: "Chương trình liên quan",
            dataIndex: "programTitle",
            key: "programTitle",
            width: 200,
            render: (value: string | null) => value ? <Tag color="blue">{value}</Tag> : <span className="text-xs text-slate-400">Công văn chung</span>
        },
        {
            title: "Tệp đính kèm",
            key: "files",
            width: 220,
            render: (_, row) => (
                row.files?.length ? (
                    <div className="flex flex-wrap gap-1.5">
                        {row.files.map((file) => (
                            <Button
                                key={file.uuid}
                                size="small"
                                icon={<Paperclip size={13} />}
                                onClick={() => void openFile(file)}
                                className="max-w-[200px]"
                            >
                                <span className="truncate">{file.fileName}</span>
                            </Button>
                        ))}
                    </div>
                ) : (
                    <span className="text-xs text-slate-400">Chưa có tệp</span>
                )
            )
        },
        {
            title: "Trạng thái",
            dataIndex: "status",
            key: "status",
            width: 135,
            render: (status: SocialAssistanceDispatchStatus) => (
                <Tag color={STATUS_COLORS[status]}>{STATUS_LABELS[status]}</Tag>
            )
        },
        {
            title: "Thao tác",
            key: "actions",
            width: 175,
            fixed: "right",
            render: (_, row) => (
                <Space size={6}>
                    <Tooltip title="Xem nội dung & tệp">
                        <Button aria-label="Xem công văn" icon={<Eye size={15} />} onClick={() => setViewing(row)} />
                    </Tooltip>
                    <Tooltip title="Sửa công văn">
                        <Button aria-label="Sửa công văn" icon={<Pencil size={15} />} onClick={() => openEdit(row)} />
                    </Tooltip>
                    <Tooltip title={row.status === "PUBLISHED" ? "Ẩn về bản nháp" : "Công khai lên cổng"}>
                        <Button
                            aria-label="Đổi trạng thái công khai"
                            icon={<Globe size={15} />}
                            type={row.status === "PUBLISHED" ? "default" : "primary"}
                            ghost={row.status !== "PUBLISHED"}
                            onClick={() => void togglePublishStatus(row)}
                        />
                    </Tooltip>
                    <Popconfirm
                        title="Xóa công văn này?"
                        description="Tệp đính kèm của công văn cũng sẽ bị ẩn khỏi cổng công khai."
                        okText="Xóa"
                        cancelText="Hủy"
                        onConfirm={() => void removeDispatch(row)}
                    >
                        <Button aria-label="Xóa công văn" danger icon={<Trash2 size={15} />} />
                    </Popconfirm>
                </Space>
            )
        }
    ];

    return (
        <SocialAssistancePage
            title="Công văn hỗ trợ"
            icon={FileText}
            actions={
                <Space wrap>
                    <Button icon={<RotateCw size={15} />} loading={loading} onClick={() => void loadData()}>
                        Làm mới
                    </Button>
                    <Button type="primary" icon={<Plus size={16} />} onClick={openCreate}>
                        Đăng công văn mới
                    </Button>
                </Space>
            }
        >
            {error ? <Alert type="error" showIcon message={error} /> : null}

            <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                <SocialAssistanceToolbar title="Tìm kiếm & lọc công văn">
                    <Input
                        aria-label="Tìm công văn"
                        allowClear
                        prefix={<Search size={15} className="text-slate-400" />}
                        placeholder="Số công văn, tiêu đề, nội dung..."
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                    />
                    <Select
                        aria-label="Chương trình liên quan"
                        allowClear
                        showSearch
                        optionFilterProp="label"
                        placeholder="Tất cả chương trình"
                        value={programFilter}
                        options={programs.map((program) => ({ value: program.id, label: program.title }))}
                        onChange={setProgramFilter}
                    />
                    <Select
                        aria-label="Trạng thái công văn"
                        allowClear
                        placeholder="Tất cả trạng thái"
                        value={statusFilter}
                        options={[
                            { value: "PUBLISHED", label: "Đang công khai" },
                            { value: "DRAFT", label: "Bản nháp" }
                        ]}
                        onChange={setStatusFilter}
                    />
                    <span className="self-center text-sm text-slate-500">{visibleDispatches.length} công văn</span>
                </SocialAssistanceToolbar>

                <Table
                    rowKey="id"
                    columns={columns}
                    dataSource={visibleDispatches}
                    loading={loading}
                    pagination={{
                        defaultPageSize: 10,
                        showSizeChanger: true,
                        pageSizeOptions: ["5", "10", "20", "50"],
                        showTotal: (total, range) => `${range[0]}–${range[1]} / ${total} công văn`
                    }}
                    scroll={{ x: 1120 }}
                    locale={{ emptyText: <Empty description="Chưa có công văn hỗ trợ nào. Bấm 'Đăng công văn mới' để thêm." /> }}
                />
            </section>

            <Modal
                title={editing ? "Cập nhật công văn hỗ trợ" : "Đăng công văn hỗ trợ mới"}
                open={modalOpen}
                onCancel={() => setModalOpen(false)}
                onOk={() => void saveDispatch()}
                confirmLoading={saving}
                okText={editing ? "Lưu thay đổi" : "Đăng công văn"}
                cancelText="Hủy"
                width={680}
                destroyOnHidden
            >
                <Form form={form} layout="vertical" initialValues={{ documentDate: dayjs(), published: true }}>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <Form.Item
                            label="Số công văn"
                            name="documentNumber"
                            rules={[{ required: true, whitespace: true, message: "Vui lòng nhập số công văn" }]}
                        >
                            <Input maxLength={100} placeholder="VD: 125/CV-MTTQ-BTT" />
                        </Form.Item>
                        <Form.Item
                            label="Ngày ban hành"
                            name="documentDate"
                            rules={[{ required: true, message: "Vui lòng chọn ngày ban hành" }]}
                        >
                            <DatePicker className="w-full" format="DD/MM/YYYY" />
                        </Form.Item>
                    </div>

                    <Form.Item
                        label="Tiêu đề công văn"
                        name="title"
                        rules={[{ required: true, whitespace: true, message: "Vui lòng nhập tiêu đề công văn" }]}
                    >
                        <Input maxLength={255} placeholder="VD: V/v phân bổ quà Tết cho hộ nghèo, cận nghèo TP. Cần Thơ" />
                    </Form.Item>

                    <Form.Item label="Chương trình vận động liên quan (không bắt buộc)" name="programId">
                        <Select
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            placeholder="Chọn chương trình nếu công văn thuộc chương trình cụ thể"
                            options={programs.map((program) => ({ value: program.id, label: program.title }))}
                        />
                    </Form.Item>

                    <Form.Item
                        label="Nội dung công văn"
                        name="content"
                        rules={[{ required: true, whitespace: true, message: "Vui lòng nhập nội dung tóm tắt hoặc chi tiết công văn" }]}
                    >
                        <Input.TextArea
                            autoSize={{ minRows: 4, maxRows: 8 }}
                            maxLength={10000}
                            showCount
                            placeholder="Nhập tóm tắt hoặc nội dung chính của công văn để người dân, doanh nghiệp dễ theo dõi..."
                        />
                    </Form.Item>

                    <Form.Item
                        label="Công khai trên cổng thông tin"
                        name="published"
                        valuePropName="checked"
                    >
                        <Switch checkedChildren="Công khai ngay" unCheckedChildren="Lưu nháp" />
                    </Form.Item>
                </Form>

                <div className="mt-4 border-t border-slate-200 pt-4">
                    <div className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-slate-800">
                        <Paperclip size={16} className="text-red-700" />
                        <span>Tệp công văn đính kèm (PDF, Word, Excel, Ảnh scan)</span>
                    </div>
                    <p className="mb-3 text-xs text-slate-500">
                        Người dân và doanh nghiệp có thể bấm xem hoặc tải trực tiếp tệp công văn trên cổng công khai.
                    </p>

                    {editing && existingFiles.length > 0 ? (
                        <div className="mb-3 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                            <div className="text-xs font-medium text-slate-600">
                                Tệp đã tải lên ({existingFiles.length})
                            </div>
                            {existingFiles.map((file) => (
                                <div key={file.uuid} className="flex items-center justify-between gap-2 rounded bg-white px-3 py-2 text-sm shadow-xs">
                                    <span className="truncate font-medium text-slate-800">{file.fileName}</span>
                                    <Space size={4}>
                                        <Button size="small" icon={<Download size={14} />} onClick={() => void openFile(file)}>
                                            Xem / Tải
                                        </Button>
                                        <Popconfirm title="Xóa tệp này?" okText="Xóa" cancelText="Hủy" onConfirm={() => void deleteExistingFile(file)}>
                                            <Button size="small" danger icon={<Trash2 size={14} />} />
                                        </Popconfirm>
                                    </Space>
                                </div>
                            ))}
                        </div>
                    ) : null}

                    <UploadAttachmentsField
                        value={newAttachments}
                        onChange={(next) => setNewAttachments(next.slice(0, 5))}
                        visibleExtensions={DISPATCH_FILE_EXTENSIONS}
                        readOnly={saving}
                        multiple
                    />
                </div>
            </Modal>

            <Drawer
                title={viewing ? `Công văn số ${viewing.documentNumber}` : "Chi tiết công văn"}
                open={Boolean(viewing)}
                onClose={() => setViewing(null)}
                zIndex={1050}
                size="min(600px, calc(100vw - 24px))"
                extra={viewing ? (
                    <Button icon={<Pencil size={14} />} onClick={() => { const current = viewing; setViewing(null); openEdit(current); }}>
                        Chỉnh sửa
                    </Button>
                ) : null}
            >
                {viewing ? (
                    <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <Tag color={STATUS_COLORS[viewing.status]}>{STATUS_LABELS[viewing.status]}</Tag>
                            <Typography.Text type="secondary">
                                Ngày ban hành: {dayjs(viewing.documentDate).format("DD/MM/YYYY")}
                            </Typography.Text>
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-slate-900">{viewing.title}</h2>
                            {viewing.programTitle ? (
                                <div className="mt-2">
                                    <Tag color="blue">Chương trình: {viewing.programTitle}</Tag>
                                </div>
                            ) : null}
                        </div>
                        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Nội dung</p>
                            <p className="whitespace-pre-wrap text-sm leading-6 text-slate-800">{viewing.content}</p>
                        </div>
                        <div className="space-y-2">
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                Tệp đính kèm ({viewing.files?.length ?? 0})
                            </p>
                            {viewing.files?.length ? (
                                viewing.files.map((file) => (
                                    <div key={file.uuid} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5">
                                        <div className="flex min-w-0 items-center gap-2">
                                            <FileText size={16} className="shrink-0 text-red-700" />
                                            <span className="truncate text-sm font-medium text-slate-800">{file.fileName}</span>
                                        </div>
                                        <Button type="primary" ghost size="small" icon={<Download size={14} />} onClick={() => void openFile(file)}>
                                            Xem / Tải
                                        </Button>
                                    </div>
                                ))
                            ) : (
                                <p className="text-sm text-slate-500">Công văn này chưa đính kèm tệp.</p>
                            )}
                        </div>
                    </div>
                ) : null}
            </Drawer>
        </SocialAssistancePage>
    );
}
