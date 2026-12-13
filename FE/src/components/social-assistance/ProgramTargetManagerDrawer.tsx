"use client";

import canThoBoundaryGeoJson from "@/components/poverty/command-dashboard/data/cantho.json";
import { UploadAttachmentsField } from "@/components/controller";
import type { AttachmentType } from "@/components/controller/input/UploadAttachmentField";
import { api } from "@/lib/api";
import { endpoints } from "@/lib/endpoints";
import {
    downloadProgramTargetTemplateExcel,
    normalizeVietnameseLookupKey,
    parseProgramTargetImportRows,
    TARGET_STATUS_COLORS,
    TARGET_STATUS_LABELS
} from "@/lib/social-assistance-target-import";
import type {
    SocialAssistanceProgram,
    SocialAssistanceProgramTarget,
    SocialAssistanceProgramTargetInput,
    SocialAssistanceTargetPhoto,
    SocialAssistanceTargetStatus
} from "@/types/social-assistance";
import {
    Alert,
    App,
    AutoComplete,
    Button,
    Drawer,
    Empty,
    Form,
    Input,
    InputNumber,
    Modal,
    Popconfirm,
    Select,
    Space,
    Table,
    Tag,
    Tooltip,
    Upload
} from "antd";
import type { TableColumnsType } from "antd";
import type { FeatureCollection, Geometry } from "geojson";
import {
    Download,
    FileSpreadsheet,
    ImageIcon,
    MapPin,
    Pencil,
    Plus,
    Trash2,
    Upload as UploadIcon
} from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";

const PovertyCoordinatePicker = dynamic(() => import("@/components/poverty/PovertyCoordinatePicker"), {
    ssr: false,
    loading: () => (
        <div className="flex h-[240px] items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-500">
            Đang tải bản đồ chọn tọa độ...
        </div>
    )
});

const TARGET_PHOTO_ENTITY_TYPE = "social_assistance_program_target";
const TARGET_PHOTO_BUCKET = "social_assistance_program_target";
const TARGET_PHOTO_EXTENSIONS = ["jpg", "jpeg", "png", "webp"];
const toSafeFileName = (fileName: string): string =>
    fileName.trim().replace(/[^\w.\-]+/g, "_").replace(/^_+|_+$/g, "") || "target-photo";

type BoundaryProperties = { adcode?: number; name?: string };
const WARD_BOUNDARIES = canThoBoundaryGeoJson as FeatureCollection<Geometry, BoundaryProperties>;
const CANTHO_WARDS = WARD_BOUNDARIES.features
    .map((f) => ({
        code: String(f.properties?.adcode ?? ""),
        name: String(f.properties?.name ?? "")
    }))
    .filter((w) => w.code && w.name)
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));

const WARD_LOOKUP_BY_NAME = new Map(
    CANTHO_WARDS.map((w) => [normalizeVietnameseLookupKey(w.name), w])
);

type TargetFormValues = {
    name: string;
    targetType: string;
    wardCode?: string;
    address?: string;
    latitude?: number | null;
    longitude?: number | null;
    quantityLabel?: string;
    estimatedBudget?: number | null;
    raisedAmount?: number | null;
    status: SocialAssistanceTargetStatus;
    description?: string;
    imageUrl?: string;
    customFieldRows?: Array<{ key?: string; value?: string }>;
};

type Props = {
    program: SocialAssistanceProgram | null;
    open: boolean;
    onClose: () => void;
    onChanged?: () => void | Promise<void>;
    initialEditTarget?: SocialAssistanceProgramTarget | null;
};

export default function ProgramTargetManagerDrawer({
    program,
    open,
    onClose,
    onChanged,
    initialEditTarget
}: Props) {
    const [form] = Form.useForm<TargetFormValues>();
    const { message } = App.useApp();

    const [targets, setTargets] = useState<SocialAssistanceProgramTarget[]>([]);
    const [targetTypes, setTargetTypes] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    const [editorOpen, setEditorOpen] = useState(false);
    const [editingTarget, setEditingTarget] = useState<SocialAssistanceProgramTarget | null>(null);
    const [newPhotos, setNewPhotos] = useState<AttachmentType[]>([]);
    const [existingPhotos, setExistingPhotos] = useState<SocialAssistanceTargetPhoto[]>([]);

    // Excel import modal state
    const [importOpen, setImportOpen] = useState(false);
    const [importPreview, setImportPreview] = useState<SocialAssistanceProgramTargetInput[]>([]);
    const [importErrors, setImportErrors] = useState<Array<{ rowNumber: number; message: string }>>([]);
    const [importDefaultType, setImportDefaultType] = useState("Cầu dân sinh");
    const [importing, setImporting] = useState(false);

    const watchedLat = Form.useWatch("latitude", form);
    const watchedLng = Form.useWatch("longitude", form);

    const loadTargets = useCallback(async () => {
        if (!program) return;
        setLoading(true);
        try {
            const [targetsRes, typesRes] = await Promise.all([
                api.get<{ items: SocialAssistanceProgramTarget[] }>(
                    endpoints.socialAssistance.programTargets({ programId: program.id })
                ),
                api.get<{ items: string[] }>(endpoints.socialAssistance.programTargetTypes)
            ]);
            setTargets(targetsRes.items ?? []);
            setTargetTypes(typesRes.items ?? []);
        } catch (err) {
            message.error(err instanceof Error ? err.message : "Không thể tải danh sách đối tượng.");
        } finally {
            setLoading(false);
        }
    }, [message, program]);

    useEffect(() => {
        if (open && program) {
            void loadTargets();
        }
    }, [loadTargets, open, program]);

    const openEdit = useCallback((target: SocialAssistanceProgramTarget) => {
        setEditingTarget(target);
        setNewPhotos([]);
        setExistingPhotos(target.photos ?? []);
        const customFieldRows = Object.entries(target.customFields ?? {}).map(([key, value]) => ({ key, value }));
        form.setFieldsValue({
            name: target.name,
            targetType: target.targetType,
            wardCode: target.wardCode ?? undefined,
            address: target.address ?? "",
            latitude: target.latitude ?? null,
            longitude: target.longitude ?? null,
            quantityLabel: target.quantityLabel ?? "",
            estimatedBudget: target.estimatedBudget ?? null,
            raisedAmount: target.raisedAmount ?? 0,
            status: target.status,
            description: target.description ?? "",
            imageUrl: target.imageUrl ?? "",
            customFieldRows
        });
        setEditorOpen(true);
    }, [form]);

    useEffect(() => {
        if (open && initialEditTarget) {
            openEdit(initialEditTarget);
        }
    }, [initialEditTarget, open, openEdit]);

    const openCreate = () => {
        setEditingTarget(null);
        setNewPhotos([]);
        setExistingPhotos([]);
        form.resetFields();
        form.setFieldsValue({
            targetType: targets[0]?.targetType || targetTypes[0] || "Cầu dân sinh",
            status: "NEEDING_SUPPORT",
            raisedAmount: 0,
            customFieldRows: []
        });
        setEditorOpen(true);
    };

    const deleteExistingPhoto = async (photo: SocialAssistanceTargetPhoto) => {
        try {
            await api.delete(`${endpoints.admin.files}/${photo.uuid}`);
            setExistingPhotos((prev) => prev.filter((item) => item.uuid !== photo.uuid));
            message.success("Đã xóa hình ảnh.");
            await loadTargets();
            await onChanged?.();
        } catch (err) {
            message.error(err instanceof Error ? err.message : "Không thể xóa hình ảnh.");
        }
    };

    const saveTarget = async () => {
        if (!program) return;
        try {
            const values = await form.validateFields();
            setSaving(true);

            const matchedWard = values.wardCode ? CANTHO_WARDS.find((w) => w.code === values.wardCode) : null;
            const customFields: Record<string, string> = {};
            for (const row of values.customFieldRows ?? []) {
                const k = row?.key?.trim();
                const v = row?.value?.trim();
                if (k && v) customFields[k] = v;
            }

            const basePayload = {
                name: values.name.trim(),
                targetType: values.targetType.trim(),
                wardCode: matchedWard?.code ?? null,
                wardName: matchedWard?.name ?? null,
                address: values.address?.trim() || null,
                latitude: typeof values.latitude === "number" ? values.latitude : null,
                longitude: typeof values.longitude === "number" ? values.longitude : null,
                quantityLabel: values.quantityLabel?.trim() || null,
                estimatedBudget: typeof values.estimatedBudget === "number" ? values.estimatedBudget : null,
                raisedAmount: typeof values.raisedAmount === "number" ? values.raisedAmount : 0,
                status: values.status,
                description: values.description?.trim() || null,
                imageUrl: values.imageUrl?.trim() || null,
                customFields
            };

            let targetId = editingTarget?.id;
            if (editingTarget) {
                await api.patch(endpoints.socialAssistance.programTarget(editingTarget.id), basePayload);
            } else {
                const created = await api.post<{ item: { id: string } }>(
                    endpoints.socialAssistance.programTargets(),
                    { programId: program.id, ...basePayload }
                );
                targetId = created.item?.id;
            }

            if (targetId && newPhotos.length > 0) {
                await Promise.all(
                    newPhotos.map((attachment, index) =>
                        api.post(endpoints.admin.files, {
                            fileName: attachment.fileName,
                            fileSize: attachment.fileSize,
                            mimeType: attachment.mimeType,
                            fileContentBase64: attachment.fileContentBase64,
                            storageBucket: TARGET_PHOTO_BUCKET,
                            storagePath: `targets/${targetId}/${Date.now()}-${index}-${toSafeFileName(attachment.fileName)}`,
                            entityType: TARGET_PHOTO_ENTITY_TYPE,
                            entityId: targetId
                        })
                    )
                );
            }

            message.success(editingTarget ? "Đã cập nhật đối tượng cần hỗ trợ." : "Đã thêm đối tượng cần hỗ trợ.");
            setEditorOpen(false);
            setNewPhotos([]);
            await loadTargets();
            await onChanged?.();
        } catch (err) {
            if (err instanceof Error && "errorFields" in err) return;
            message.error(err instanceof Error ? err.message : "Không thể lưu đối tượng.");
        } finally {
            setSaving(false);
        }
    };

    const removeTarget = async (target: SocialAssistanceProgramTarget) => {
        try {
            await api.delete(endpoints.socialAssistance.programTarget(target.id));
            message.success("Đã xóa đối tượng.");
            await loadTargets();
            await onChanged?.();
        } catch (err) {
            message.error(err instanceof Error ? err.message : "Không thể xóa đối tượng.");
        }
    };

    const handleExcelFile = async (file: File) => {
        try {
            const XLSX = await import("xlsx-js-style");
            const buffer = await file.arrayBuffer();
            const workbook = XLSX.read(buffer, { type: "array" });
            const firstSheet = workbook.SheetNames[0];
            if (!firstSheet) {
                message.error("File không có sheet dữ liệu.");
                return false;
            }
            const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[firstSheet], {
                defval: ""
            });
            const parsed = parseProgramTargetImportRows(rawRows, WARD_LOOKUP_BY_NAME, importDefaultType);
            setImportPreview(parsed.validItems);
            setImportErrors(parsed.errors);
            if (parsed.validItems.length === 0) {
                message.warning("Không tìm thấy dòng hợp lệ nào. Hãy kiểm tra lại tiêu đề cột theo file mẫu.");
            }
        } catch {
            message.error("Không thể đọc file Excel/CSV. Vui lòng dùng định dạng .xlsx, .xls hoặc .csv.");
        }
        return false;
    };

    const commitImport = async () => {
        if (!program || importPreview.length === 0) return;
        setImporting(true);
        try {
            const response = await api.post<{ importedCount: number }>(
                endpoints.socialAssistance.programTargetsImport,
                { programId: program.id, items: importPreview }
            );
            message.success(`Đã import thành công ${response.importedCount} đối tượng cần hỗ trợ.`);
            setImportOpen(false);
            setImportPreview([]);
            setImportErrors([]);
            await loadTargets();
            await onChanged?.();
        } catch (err) {
            message.error(err instanceof Error ? err.message : "Không thể import danh sách đối tượng.");
        } finally {
            setImporting(false);
        }
    };

    const typeAutoCompleteOptions = useMemo(
        () => targetTypes.map((value) => ({ value })),
        [targetTypes]
    );

    const columns: TableColumnsType<SocialAssistanceProgramTarget> = [
        {
            title: "Đối tượng cần hỗ trợ",
            key: "name",
            width: 270,
            render: (_, row) => (
                <div className="flex items-start gap-2.5">
                    {row.coverImageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                            src={row.coverImageUrl}
                            alt={row.name}
                            className="h-12 w-14 shrink-0 rounded-lg border border-slate-200 object-cover"
                        />
                    ) : (
                        <span className="grid h-12 w-14 shrink-0 place-items-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-slate-400">
                            <ImageIcon size={16} />
                        </span>
                    )}
                    <div className="min-w-0">
                        <div className="font-semibold text-slate-900">{row.name}</div>
                        <div className="mt-1 flex flex-wrap gap-1">
                            <Tag color="cyan" className="!m-0 text-[11px]">{row.targetType}</Tag>
                            {row.quantityLabel ? <span className="text-xs text-slate-500">{row.quantityLabel}</span> : null}
                        </div>
                    </div>
                </div>
            )
        },
        {
            title: "Địa điểm & Tọa độ",
            key: "location",
            width: 220,
            render: (_, row) => (
                <div className="text-xs">
                    <div className="font-medium text-slate-800">{row.wardName || "Chưa chọn xã/phường"}</div>
                    {row.address ? <div className="line-clamp-2 text-slate-500">{row.address}</div> : null}
                    <div className="mt-1">
                        {row.latitude != null && row.longitude != null ? (
                            <Tag color="green" className="!m-0 text-[11px]">
                                <span className="inline-flex items-center gap-1">
                                    <MapPin size={11} />
                                    {row.latitude.toFixed(4)}, {row.longitude.toFixed(4)}
                                </span>
                            </Tag>
                        ) : (
                            <Tag color="default" className="!m-0 text-[11px]">Chưa có tọa độ</Tag>
                        )}
                    </div>
                </div>
            )
        },
        {
            title: "Kinh phí dự kiến",
            dataIndex: "estimatedBudget",
            key: "estimatedBudget",
            width: 145,
            align: "right",
            render: (val: number | null) =>
                val != null ? <span className="font-semibold text-red-700">{val.toLocaleString("vi-VN")} đ</span> : "—"
        },
        {
            title: "Trạng thái",
            dataIndex: "status",
            key: "status",
            width: 125,
            render: (status: SocialAssistanceTargetStatus) => (
                <Tag color={TARGET_STATUS_COLORS[status]}>{TARGET_STATUS_LABELS[status]}</Tag>
            )
        },
        {
            title: "Thao tác",
            key: "actions",
            width: 105,
            render: (_, row) => (
                <Space size={4}>
                    <Tooltip title="Sửa đối tượng / ảnh / tọa độ">
                        <Button size="small" icon={<Pencil size={14} />} onClick={() => openEdit(row)} />
                    </Tooltip>
                    <Popconfirm title="Xóa đối tượng này?" okText="Xóa" cancelText="Hủy" onConfirm={() => void removeTarget(row)}>
                        <Button size="small" danger icon={<Trash2 size={14} />} />
                    </Popconfirm>
                </Space>
            )
        }
    ];

    return (
        <>
            <Drawer
                title={
                    program
                        ? `Đối tượng cần hỗ trợ · ${program.title}`
                        : "Danh sách đối tượng cần hỗ trợ"
                }
                open={open}
                onClose={onClose}
                zIndex={1050}
                width="min(980px, calc(100vw - 24px))"
                extra={
                    <Space wrap>
                        <Button
                            icon={<FileSpreadsheet size={15} />}
                            onClick={() => {
                                setImportPreview([]);
                                setImportErrors([]);
                                setImportDefaultType(targets[0]?.targetType || "Cầu dân sinh");
                                setImportOpen(true);
                            }}
                        >
                            Import Excel
                        </Button>
                        <Button type="primary" icon={<Plus size={15} />} onClick={openCreate}>
                            Thêm đối tượng
                        </Button>
                    </Space>
                }
            >
                <div className="space-y-4">
                    <Alert
                        type="info"
                        showIcon
                        message="Quản lý động mọi loại đối tượng cần hỗ trợ (Cầu dân sinh, Nhà Đại đoàn kết, Điểm trường, Hộ khó khăn...)"
                        description="Các đối tượng có tọa độ sẽ tự động hiển thị trực quan kèm hình ảnh lên Bản đồ công khai và Bản đồ quản trị."
                    />

                    <Table
                        rowKey="id"
                        columns={columns}
                        dataSource={targets}
                        loading={loading}
                        pagination={{ pageSize: 15, hideOnSinglePage: true }}
                        scroll={{ x: 860 }}
                        locale={{
                            emptyText: (
                                <Empty description="Chưa có đối tượng nào trong chương trình này. Bấm 'Thêm đối tượng' hoặc 'Import Excel'." />
                            )
                        }}
                    />
                </div>
            </Drawer>

            {/* Add / Edit Target Modal */}
            <Modal
                title={editingTarget ? "Cập nhật đối tượng cần hỗ trợ" : "Thêm đối tượng cần hỗ trợ"}
                open={editorOpen}
                onCancel={() => setEditorOpen(false)}
                onOk={() => void saveTarget()}
                confirmLoading={saving}
                zIndex={1060}
                width={820}
                okText={editingTarget ? "Lưu thay đổi" : "Thêm đối tượng"}
                cancelText="Hủy"
                destroyOnHidden
            >
                <Form form={form} layout="vertical">
                    <div className="grid gap-3 sm:grid-cols-2">
                        <Form.Item
                            label="Tên đối tượng cần hỗ trợ"
                            name="name"
                            rules={[{ required: true, whitespace: true, message: "Vui lòng nhập tên đối tượng" }]}
                        >
                            <Input maxLength={255} placeholder="VD: Cầu Kênh Rạch Gòi / Nhà hộ Nguyễn Văn A" />
                        </Form.Item>
                        <Form.Item
                            label="Loại đối tượng (chọn hoặc tự nhập loại mới)"
                            name="targetType"
                            rules={[{ required: true, whitespace: true, message: "Vui lòng chọn hoặc nhập loại đối tượng" }]}
                        >
                            <AutoComplete
                                options={typeAutoCompleteOptions}
                                placeholder="VD: Cầu dân sinh, Nhà Đại đoàn kết, Điểm trường..."
                                filterOption={(inputValue, option) =>
                                    String(option?.value ?? "")
                                        .toLocaleLowerCase("vi")
                                        .includes(inputValue.toLocaleLowerCase("vi"))
                                }
                            />
                        </Form.Item>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                        <Form.Item label="Xã / Phường (TP. Cần Thơ)" name="wardCode">
                            <Select
                                allowClear
                                showSearch
                                optionFilterProp="label"
                                placeholder="Chọn xã / phường"
                                options={CANTHO_WARDS.map((w) => ({ value: w.code, label: w.name }))}
                            />
                        </Form.Item>
                        <Form.Item label="Trạng thái kêu gọi" name="status" rules={[{ required: true }]}>
                            <Select
                                options={[
                                    { value: "NEEDING_SUPPORT", label: "Đang kêu gọi" },
                                    { value: "IN_PROGRESS", label: "Đang triển khai" },
                                    { value: "COMPLETED", label: "Đã hoàn thành" }
                                ]}
                            />
                        </Form.Item>
                    </div>

                    <Form.Item label="Địa chỉ / Địa điểm chi tiết" name="address">
                        <Input maxLength={500} placeholder="VD: Khu vực 3, gần chợ Rạch Gòi, phường Hưng Phú" />
                    </Form.Item>

                    {/* Map Coordinate Picker */}
                    <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                                <MapPin size={14} className="text-red-600" />
                                Vị trí trên bản đồ (bấm trực tiếp lên bản đồ để lấy tọa độ)
                            </span>
                            <span className="text-xs text-slate-500">
                                {typeof watchedLat === "number" && typeof watchedLng === "number"
                                    ? `${watchedLat.toFixed(6)}, ${watchedLng.toFixed(6)}`
                                    : "Chưa ghim tọa độ"}
                            </span>
                        </div>
                        <div className="h-[230px] overflow-hidden rounded-lg border border-slate-200">
                            <PovertyCoordinatePicker
                                latitude={typeof watchedLat === "number" ? watchedLat : null}
                                longitude={typeof watchedLng === "number" ? watchedLng : null}
                                onChange={(lat, lng) => form.setFieldsValue({ latitude: lat, longitude: lng })}
                            />
                        </div>
                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                            <Form.Item label="Vĩ độ (Latitude)" name="latitude" className="!mb-0">
                                <InputNumber
                                    className="!w-full font-mono"
                                    style={{ width: "100%" }}
                                    step={0.00001}
                                    precision={6}
                                    min={-90}
                                    max={90}
                                    placeholder="VD: 10.045162"
                                />
                            </Form.Item>
                            <Form.Item label="Kinh độ (Longitude)" name="longitude" className="!mb-0">
                                <InputNumber
                                    className="!w-full font-mono"
                                    style={{ width: "100%" }}
                                    step={0.00001}
                                    precision={6}
                                    min={-180}
                                    max={180}
                                    placeholder="VD: 105.746854"
                                />
                            </Form.Item>
                        </div>
                    </div>

                    <Form.Item label="Quy mô / Thông số ngắn" name="quantityLabel">
                        <Input maxLength={150} placeholder="VD: Dài 24m × Rộng 3,2m hoặc Nhà cấp 4 diện tích 48m²" />
                    </Form.Item>

                    <div className="grid gap-3 sm:grid-cols-2">
                        <Form.Item label="Kinh phí dự kiến (VNĐ)" name="estimatedBudget">
                            <InputNumber<number>
                                className="!w-full"
                                style={{ width: "100%" }}
                                min={0}
                                step={1000000}
                                formatter={(value) => (value == null ? "" : `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ","))}
                                parser={(value) => Number((value ?? "").replace(/[^\d]/g, "")) || 0}
                                addonAfter="đ"
                                placeholder="VD: 350,000,000"
                            />
                        </Form.Item>
                        <Form.Item label="Đã vận động (VNĐ)" name="raisedAmount">
                            <InputNumber<number>
                                className="!w-full"
                                style={{ width: "100%" }}
                                min={0}
                                step={1000000}
                                formatter={(value) => (value == null ? "" : `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ","))}
                                parser={(value) => Number((value ?? "").replace(/[^\d]/g, "")) || 0}
                                addonAfter="đ"
                                placeholder="0"
                            />
                        </Form.Item>
                    </div>

                    <Form.Item label="Mô tả hiện trạng & nhu cầu hỗ trợ" name="description">
                        <Input.TextArea
                            autoSize={{ minRows: 2, maxRows: 5 }}
                            maxLength={5000}
                            placeholder="Mô tả rõ tình trạng hiện tại, số hộ dân hưởng lợi, nhu cầu đóng góp..."
                        />
                    </Form.Item>

                    {/* Dynamic Custom Attributes */}
                    <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                        <p className="mb-2 text-xs font-semibold text-slate-700">
                            Thuộc tính động mở rộng (tùy biến theo loại đối tượng — VD: Chiều dài, Chiều rộng, Số hộ hưởng lợi...)
                        </p>
                        <Form.List name="customFieldRows">
                            {(fields, { add, remove }) => (
                                <div className="space-y-2">
                                    {fields.map(({ key, name, ...restField }) => (
                                        <div key={key} className="grid grid-cols-[1fr_1.4fr_auto] gap-2">
                                            <Form.Item {...restField} name={[name, "key"]} className="!mb-0">
                                                <Input placeholder="Tên thông số (VD: Chiều dài)" maxLength={100} />
                                            </Form.Item>
                                            <Form.Item {...restField} name={[name, "value"]} className="!mb-0">
                                                <Input placeholder="Giá trị (VD: 24m)" maxLength={500} />
                                            </Form.Item>
                                            <Button danger icon={<Trash2 size={14} />} onClick={() => remove(name)} />
                                        </div>
                                    ))}
                                    <Button type="dashed" size="small" icon={<Plus size={14} />} onClick={() => add({ key: "", value: "" })}>
                                        Thêm thuộc tính động
                                    </Button>
                                </div>
                            )}
                        </Form.List>
                    </div>

                    <Form.Item label="Link ảnh đại diện (tùy chọn — ngoài ảnh tải lên bên dưới)" name="imageUrl">
                        <Input maxLength={2000} placeholder="https://..." />
                    </Form.Item>
                </Form>

                {/* Photo Upload Section */}
                <div className="mt-3 border-t border-slate-200 pt-3">
                    <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800">
                        <ImageIcon size={16} className="text-red-700" />
                        <span>Hình ảnh hiện trạng thực tế (hiển thị trực tiếp trên bản đồ)</span>
                    </div>
                    {editingTarget && existingPhotos.length > 0 ? (
                        <div className="mb-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                            {existingPhotos.map((photo) => (
                                <div key={photo.uuid} className="group relative overflow-hidden rounded-lg border border-slate-200 bg-white">
                                    {photo.previewUrl ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img src={photo.previewUrl} alt={photo.fileName} className="h-24 w-full object-cover" />
                                    ) : (
                                        <div className="grid h-24 place-items-center text-xs text-slate-400">{photo.fileName}</div>
                                    )}
                                    <Popconfirm title="Xóa ảnh này?" okText="Xóa" cancelText="Hủy" onConfirm={() => void deleteExistingPhoto(photo)}>
                                        <button
                                            type="button"
                                            className="absolute right-1.5 top-1.5 rounded-md bg-black/65 p-1 text-white hover:bg-red-600"
                                            aria-label="Xóa ảnh"
                                        >
                                            <Trash2 size={12} />
                                        </button>
                                    </Popconfirm>
                                </div>
                            ))}
                        </div>
                    ) : null}
                    <UploadAttachmentsField
                        value={newPhotos}
                        onChange={(next) => setNewPhotos(next.slice(0, 6))}
                        visibleExtensions={TARGET_PHOTO_EXTENSIONS}
                        readOnly={saving}
                        multiple
                    />
                </div>
            </Modal>

            {/* Excel Import Modal */}
            <Modal
                title={`Import danh sách đối tượng cần hỗ trợ · ${program?.title ?? ""}`}
                open={importOpen}
                onCancel={() => setImportOpen(false)}
                onOk={() => void commitImport()}
                confirmLoading={importing}
                okButtonProps={{ disabled: importPreview.length === 0 }}
                okText={`Nhập ${importPreview.length} đối tượng`}
                cancelText="Đóng"
                zIndex={1060}
                width={860}
                destroyOnHidden
            >
                <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50/50 p-4">
                        <div className="space-y-1">
                            <p className="text-sm font-semibold text-slate-900">Bước 1: Tải file mẫu Excel (.xlsx)</p>
                            <p className="text-xs text-slate-600">
                                Hỗ trợ sẵn các cột Tên, Loại đối tượng, Xã/Phường, Địa chỉ, Vĩ độ, Kinh độ, Kinh phí, Link ảnh — và <strong>mọi cột bổ sung khác tự động trở thành thuộc tính động</strong>!
                            </p>
                        </div>
                        <Button
                            icon={<Download size={15} />}
                            onClick={() => void downloadProgramTargetTemplateExcel(program?.title)}
                        >
                            Tải file mẫu Excel
                        </Button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">
                                Loại đối tượng mặc định (nếu file bỏ trống cột Loại)
                            </label>
                            <AutoComplete
                                className="w-full"
                                value={importDefaultType}
                                onChange={setImportDefaultType}
                                options={typeAutoCompleteOptions}
                                placeholder="VD: Cầu dân sinh, Nhà Đại đoàn kết..."
                            />
                        </div>
                        <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">
                                Bước 2: Chọn file Excel / CSV (.xlsx, .xls, .csv)
                            </label>
                            <Upload
                                accept=".xlsx,.xls,.csv"
                                maxCount={1}
                                showUploadList={false}
                                beforeUpload={(file) => {
                                    void handleExcelFile(file);
                                    return false;
                                }}
                            >
                                <Button icon={<UploadIcon size={15} />} className="w-full">
                                    Chọn file danh sách để xem trước
                                </Button>
                            </Upload>
                        </div>
                    </div>

                    {importErrors.length > 0 ? (
                        <Alert
                            type="warning"
                            showIcon
                            message={`Có ${importErrors.length} dòng bị bỏ qua do thiếu thông tin / sai định dạng`}
                            description={
                                <ul className="mt-1 list-disc pl-4 text-xs">
                                    {importErrors.slice(0, 6).map((err) => (
                                        <li key={`${err.rowNumber}-${err.message}`}>
                                            Dòng {err.rowNumber}: {err.message}
                                        </li>
                                    ))}
                                </ul>
                            }
                        />
                    ) : null}

                    {importPreview.length > 0 ? (
                        <div className="space-y-2">
                            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                                <span>Xem trước {importPreview.length} đối tượng hợp lệ</span>
                                <span className="text-teal-700">
                                    {importPreview.filter((i) => i.latitude != null && i.longitude != null).length} dòng có tọa độ bản đồ
                                </span>
                            </div>
                            <Table
                                rowKey={(_, idx) => String(idx)}
                                size="small"
                                pagination={{ pageSize: 6, hideOnSinglePage: true }}
                                dataSource={importPreview}
                                scroll={{ x: 760 }}
                                columns={[
                                    { title: "Tên đối tượng", dataIndex: "name", key: "name", width: 200 },
                                    { title: "Loại", dataIndex: "targetType", key: "targetType", width: 130, render: (v: string) => <Tag color="cyan">{v}</Tag> },
                                    { title: "Xã/Phường", dataIndex: "wardName", key: "wardName", width: 140, render: (v?: string) => v || "—" },
                                    {
                                        title: "Tọa độ",
                                        key: "coords",
                                        width: 140,
                                        render: (_, r) =>
                                            r.latitude != null && r.longitude != null
                                                ? `${r.latitude.toFixed(4)}, ${r.longitude.toFixed(4)}`
                                                : "—"
                                    },
                                    {
                                        title: "Kinh phí dự kiến",
                                        dataIndex: "estimatedBudget",
                                        key: "estimatedBudget",
                                        align: "right",
                                        render: (v?: number | null) => (v ? `${v.toLocaleString("vi-VN")} đ` : "—")
                                    },
                                    {
                                        title: "Thuộc tính động",
                                        key: "customFields",
                                        render: (_, r) => {
                                            const count = Object.keys(r.customFields ?? {}).length;
                                            return count > 0 ? <Tag>{count} thông số</Tag> : "—";
                                        }
                                    }
                                ]}
                            />
                        </div>
                    ) : null}
                </div>
            </Modal>
        </>
    );
}
