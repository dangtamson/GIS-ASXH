"use client";

import { UploadAttachmentsField } from "@/components/controller";
import type { AttachmentType } from "@/components/controller/input/UploadAttachmentField";
import { api } from "@/lib/api";
import { endpoints } from "@/lib/endpoints";
import type {
    SocialAssistanceProgram,
    SocialAssistanceProgramNews,
    SocialAssistanceProgramNewsPhoto,
    SocialAssistanceProgramNewsStatus
} from "@/types/social-assistance";
import {
    App,
    Button,
    DatePicker,
    Drawer,
    Empty,
    Form,
    Image,
    Input,
    Modal,
    Popconfirm,
    Select,
    Space,
    Spin,
    Switch,
    Tag,
    Tooltip
} from "antd";
import dayjs, { type Dayjs } from "dayjs";
import {
    CalendarDays,
    Camera,
    ImageIcon,
    MapPin,
    Newspaper,
    Pencil,
    Pin,
    Plus,
    Trash2
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

const NEWS_PHOTO_ENTITY_TYPE = "social_assistance_program_news";
const NEWS_PHOTO_BUCKET = "social_assistance_program_news";
const NEWS_PHOTO_EXTENSIONS = ["jpg", "jpeg", "png", "webp"];
const MAX_PHOTOS_PER_POST = 10;

const toSafeFileName = (fileName: string): string =>
    fileName.trim().replace(/[^\w.\-]+/g, "_").replace(/^_+|_+$/g, "") || "program-news-photo";

type NewsFormValues = {
    programId: string;
    title: string;
    publishedDate: Dayjs;
    locationText?: string;
    summary?: string;
    content: string;
    published: boolean;
    isPinned: boolean;
};

type ProgramNewsEditorModalProps = {
    open: boolean;
    programs: SocialAssistanceProgram[];
    fixedProgram?: SocialAssistanceProgram | null;
    editingNews: SocialAssistanceProgramNews | null;
    onClose: () => void;
    onSaved: () => void | Promise<void>;
};

export function ProgramNewsEditorModal({
    open,
    programs,
    fixedProgram,
    editingNews,
    onClose,
    onSaved
}: ProgramNewsEditorModalProps) {
    const [form] = Form.useForm<NewsFormValues>();
    const { message } = App.useApp();
    const [saving, setSaving] = useState(false);
    const [newPhotos, setNewPhotos] = useState<AttachmentType[]>([]);
    const [existingPhotos, setExistingPhotos] = useState<SocialAssistanceProgramNewsPhoto[]>([]);

    useEffect(() => {
        if (!open) return;
        setNewPhotos([]);
        if (editingNews) {
            setExistingPhotos(editingNews.photos ?? []);
            form.setFieldsValue({
                programId: editingNews.programId,
                title: editingNews.title,
                publishedDate: dayjs(editingNews.publishedDate),
                locationText: editingNews.locationText ?? "",
                summary: editingNews.summary ?? "",
                content: editingNews.content,
                published: editingNews.status === "PUBLISHED",
                isPinned: Boolean(editingNews.isPinned)
            });
        } else {
            setExistingPhotos([]);
            form.resetFields();
            form.setFieldsValue({
                programId: fixedProgram?.id ?? programs[0]?.id,
                publishedDate: dayjs(),
                published: true,
                isPinned: false
            });
        }
    }, [editingNews, fixedProgram, form, open, programs]);

    const deleteExistingPhoto = async (photo: SocialAssistanceProgramNewsPhoto) => {
        try {
            await api.delete(`${endpoints.admin.files}/${photo.uuid}`);
            setExistingPhotos((prev) => prev.filter((item) => item.uuid !== photo.uuid));
            message.success("Đã xóa hình ảnh.");
            await onSaved();
        } catch (err) {
            message.error(err instanceof Error ? err.message : "Không thể xóa hình ảnh.");
        }
    };

    const handleSave = async () => {
        try {
            const values = await form.validateFields();
            setSaving(true);

            const payload = {
                programId: fixedProgram?.id ?? values.programId,
                title: values.title.trim(),
                summary: values.summary?.trim() || null,
                content: values.content.trim(),
                publishedDate: values.publishedDate.format("YYYY-MM-DD"),
                locationText: values.locationText?.trim() || null,
                status: (values.published ? "PUBLISHED" : "DRAFT") as SocialAssistanceProgramNewsStatus,
                isPinned: Boolean(values.isPinned)
            };

            let newsId = editingNews?.id;
            if (editingNews) {
                const res = await api.patch<{ item: SocialAssistanceProgramNews }>(
                    endpoints.socialAssistance.programNewsItem(editingNews.id),
                    payload
                );
                newsId = res.item?.id ?? editingNews.id;
            } else {
                const res = await api.post<{ item: SocialAssistanceProgramNews }>(
                    endpoints.socialAssistance.programNews(),
                    payload
                );
                newsId = res.item?.id;
            }

            if (newsId && newPhotos.length > 0) {
                await Promise.all(
                    newPhotos.map((attachment, index) =>
                        api.post(endpoints.admin.files, {
                            fileName: attachment.fileName,
                            fileSize: attachment.fileSize,
                            mimeType: attachment.mimeType,
                            fileContentBase64: attachment.fileContentBase64,
                            storageBucket: NEWS_PHOTO_BUCKET,
                            storagePath: `news/${newsId}/${Date.now()}-${index}-${toSafeFileName(attachment.fileName)}`,
                            entityType: NEWS_PHOTO_ENTITY_TYPE,
                            entityId: newsId
                        })
                    )
                );
            }

            message.success(
                editingNews
                    ? "Đã cập nhật tin tức & hình ảnh triển khai."
                    : values.published
                        ? "Đã đăng và công khai tin tức triển khai."
                        : "Đã lưu tin tức ở trạng thái bản nháp."
            );
            setNewPhotos([]);
            await onSaved();
            onClose();
        } catch (err) {
            if (err instanceof Error && "errorFields" in err) return;
            message.error(err instanceof Error ? err.message : "Không thể lưu tin tức triển khai.");
        } finally {
            setSaving(false);
        }
    };

    const remainingPhotoSlots = Math.max(0, MAX_PHOTOS_PER_POST - existingPhotos.length);

    return (
        <Modal
            title={
                <span className="inline-flex items-center gap-2">
                    <Newspaper size={18} className="text-[#b93815]" />
                    <span>{editingNews ? "Cập nhật tin tức & hình ảnh triển khai" : "Đăng tin tức & hình ảnh triển khai"}</span>
                </span>
            }
            open={open}
            onCancel={onClose}
            onOk={() => void handleSave()}
            confirmLoading={saving}
            okText={editingNews ? "Lưu thay đổi" : "Đăng tin tức"}
            cancelText="Hủy"
            width={760}
            zIndex={1060}
            destroyOnHidden
        >
            <Form form={form} layout="vertical" className="pt-1">
                {!fixedProgram ? (
                    <Form.Item
                        label="Chương trình vận động"
                        name="programId"
                        rules={[{ required: true, message: "Vui lòng chọn chương trình vận động" }]}
                    >
                        <Select
                            showSearch
                            optionFilterProp="label"
                            placeholder="Chọn chương trình vận động"
                            options={programs.map((p) => ({ value: p.id, label: p.title }))}
                        />
                    </Form.Item>
                ) : (
                    <div className="mb-3 rounded-lg border border-orange-200/80 bg-orange-50/50 px-3 py-2 text-xs text-slate-700">
                        Chương trình: <strong className="text-[#9a2810]">{fixedProgram.title}</strong>
                    </div>
                )}

                <Form.Item
                    label="Tiêu đề bài tin / Hoạt động triển khai"
                    name="title"
                    rules={[{ required: true, whitespace: true, message: "Vui lòng nhập tiêu đề bài tin" }]}
                >
                    <Input
                        maxLength={255}
                        placeholder="VD: Khởi công xây dựng cầu dân sinh ấp Thới Bình — đợt 1 năm 2026"
                    />
                </Form.Item>

                <div className="grid gap-3 sm:grid-cols-2">
                    <Form.Item
                        label="Ngày diễn ra / Ngày đăng"
                        name="publishedDate"
                        rules={[{ required: true, message: "Vui lòng chọn ngày đăng" }]}
                    >
                        <DatePicker className="w-full" format="DD/MM/YYYY" />
                    </Form.Item>
                    <Form.Item label="Địa điểm triển khai (tùy chọn)" name="locationText">
                        <Input
                            maxLength={255}
                            placeholder="VD: Xã Trường Long Tây, TP. Cần Thơ"
                            prefix={<MapPin size={14} className="text-slate-400" />}
                        />
                    </Form.Item>
                </div>

                <Form.Item
                    label="Tóm tắt ngắn (tùy chọn)"
                    name="summary"
                >
                    <Input.TextArea
                        autoSize={{ minRows: 2, maxRows: 3 }}
                        maxLength={1000}
                        placeholder="Mô tả tóm tắt kết quả nổi bật để hiển thị trên thẻ tin tức ngoài trang chủ..."
                    />
                </Form.Item>

                <Form.Item
                    label="Nội dung chi tiết quá trình triển khai"
                    name="content"
                    rules={[{ required: true, whitespace: true, message: "Vui lòng nhập nội dung chi tiết" }]}
                >
                    <Input.TextArea
                        autoSize={{ minRows: 4, maxRows: 10 }}
                        maxLength={20000}
                        showCount
                        placeholder="Ghi nhận tiến độ thi công, lễ trao tặng, bàn giao công trình, danh sách đơn vị phối hợp và kết quả thực tế..."
                    />
                </Form.Item>

                <div className="grid gap-3 sm:grid-cols-2">
                    <Form.Item
                        label="Hiển thị công khai trên cổng thông tin"
                        name="published"
                        valuePropName="checked"
                    >
                        <Switch checkedChildren="Công khai" unCheckedChildren="Bản nháp" />
                    </Form.Item>
                    <Form.Item
                        label="Ghim tin nổi bật"
                        name="isPinned"
                        valuePropName="checked"
                        extra="Ưu tiên hiển thị đầu danh sách tin tức."
                    >
                        <Switch checkedChildren="Đã ghim" unCheckedChildren="Thường" />
                    </Form.Item>
                </div>
            </Form>

            <div className="mt-4 flex flex-col gap-3 border-t border-slate-200 pt-4">
                <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                        <Camera size={16} className="text-[#b93815]" />
                        <span>Hình ảnh đính kèm quá trình triển khai (tối đa {MAX_PHOTOS_PER_POST} ảnh)</span>
                    </div>
                    <p className="m-0 text-xs text-slate-500">
                        Hỗ trợ JPG, PNG, WebP. Ảnh đầu tiên sẽ được dùng làm ảnh đại diện cho bài tin ngoài cổng công khai.
                    </p>
                </div>

                {existingPhotos.length > 0 ? (
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                        <div className="mb-2 text-xs font-semibold text-slate-600">
                            Hình ảnh đã tải lên ({existingPhotos.length})
                        </div>
                        <Image.PreviewGroup>
                            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                                {existingPhotos.map((photo) => (
                                    <div
                                        key={photo.uuid}
                                        className="group relative overflow-hidden rounded-lg border border-slate-200 bg-white"
                                    >
                                        {photo.previewUrl ? (
                                            <Image
                                                src={photo.previewUrl}
                                                alt={photo.fileName}
                                                width="100%"
                                                height={84}
                                                className="!h-[84px] !w-full object-cover"
                                            />
                                        ) : (
                                            <div className="grid h-[84px] w-full place-items-center bg-slate-100 text-slate-400">
                                                <ImageIcon size={18} />
                                            </div>
                                        )}
                                        <Popconfirm
                                            title="Xóa hình ảnh này?"
                                            okText="Xóa"
                                            cancelText="Hủy"
                                            onConfirm={() => void deleteExistingPhoto(photo)}
                                        >
                                            <Button
                                                size="small"
                                                danger
                                                type="primary"
                                                icon={<Trash2 size={11} />}
                                                className="!absolute right-1 top-1 !h-6 !w-6 !min-w-0 !rounded-md !p-0 shadow-sm"
                                                title="Xóa ảnh"
                                            />
                                        </Popconfirm>
                                    </div>
                                ))}
                            </div>
                        </Image.PreviewGroup>
                    </div>
                ) : null}

                {remainingPhotoSlots > 0 ? (
                    <UploadAttachmentsField
                        value={newPhotos}
                        onChange={(next) => setNewPhotos(next.slice(0, remainingPhotoSlots))}
                        visibleExtensions={NEWS_PHOTO_EXTENSIONS}
                        readOnly={saving}
                        multiple
                    />
                ) : (
                    <p className="m-0 text-xs text-amber-700">
                        Đã đạt giới hạn {MAX_PHOTOS_PER_POST} ảnh cho bài tin này. Hãy xóa bớt ảnh cũ nếu muốn tải thêm.
                    </p>
                )}
            </div>
        </Modal>
    );
}

type ProgramNewsManagerDrawerProps = {
    program: SocialAssistanceProgram | null;
    open: boolean;
    onClose: () => void;
    onChanged?: () => void | Promise<void>;
};

export default function ProgramNewsManagerDrawer({
    program,
    open,
    onClose,
    onChanged
}: ProgramNewsManagerDrawerProps) {
    const { message } = App.useApp();
    const [items, setItems] = useState<SocialAssistanceProgramNews[]>([]);
    const [loading, setLoading] = useState(false);
    const [editorOpen, setEditorOpen] = useState(false);
    const [editingNews, setEditingNews] = useState<SocialAssistanceProgramNews | null>(null);

    const loadNews = useCallback(async () => {
        if (!program) return;
        setLoading(true);
        try {
            const res = await api.get<{ items: SocialAssistanceProgramNews[] }>(
                endpoints.socialAssistance.programNews({ programId: program.id })
            );
            setItems(res.items ?? []);
        } catch (err) {
            message.error(err instanceof Error ? err.message : "Không thể tải danh sách tin tức.");
        } finally {
            setLoading(false);
        }
    }, [message, program]);

    useEffect(() => {
        if (open && program) {
            void loadNews();
        }
    }, [loadNews, open, program]);

    const togglePin = async (news: SocialAssistanceProgramNews) => {
        try {
            await api.patch(endpoints.socialAssistance.programNewsItem(news.id), {
                isPinned: !news.isPinned
            });
            message.success(!news.isPinned ? "Đã ghim tin nổi bật." : "Đã bỏ ghim tin.");
            await loadNews();
            await onChanged?.();
        } catch (err) {
            message.error(err instanceof Error ? err.message : "Không thể cập nhật trạng thái ghim.");
        }
    };

    const removeNews = async (news: SocialAssistanceProgramNews) => {
        try {
            await api.delete(endpoints.socialAssistance.programNewsItem(news.id));
            message.success("Đã xóa bài tin tức.");
            await loadNews();
            await onChanged?.();
        } catch (err) {
            message.error(err instanceof Error ? err.message : "Không thể xóa bài tin tức.");
        }
    };

    return (
        <>
            <Drawer
                title={
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 text-base font-bold text-slate-900">
                            <Newspaper size={18} className="text-[#b93815]" />
                            <span>Tin tức &amp; Hình ảnh triển khai</span>
                        </div>
                        {program ? (
                            <p className="m-0 mt-0.5 truncate text-xs font-normal text-slate-500">{program.title}</p>
                        ) : null}
                    </div>
                }
                open={open}
                onClose={onClose}
                size="min(760px, calc(100vw - 24px))"
                zIndex={1050}
                extra={
                    <Button
                        type="primary"
                        icon={<Plus size={15} />}
                        onClick={() => {
                            setEditingNews(null);
                            setEditorOpen(true);
                        }}
                    >
                        Đăng tin mới
                    </Button>
                }
            >
                <Spin spinning={loading}>
                    {items.length > 0 ? (
                        <div className="flex flex-col gap-3.5">
                            {items.map((news) => (
                                <article
                                    key={news.id}
                                    className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs transition hover:border-orange-200"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0 flex-1 space-y-1.5">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                {news.isPinned ? (
                                                    <Tag color="volcano" className="!m-0 inline-flex items-center gap-1 !text-[11px] font-semibold">
                                                        <Pin size={10} />
                                                        Ghim nổi bật
                                                    </Tag>
                                                ) : null}
                                                <Tag color={news.status === "PUBLISHED" ? "green" : "default"} className="!m-0 !text-[11px]">
                                                    {news.status === "PUBLISHED" ? "Đang công khai" : "Bản nháp"}
                                                </Tag>
                                                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                                                    <CalendarDays size={12} />
                                                    {dayjs(news.publishedDate).format("DD/MM/YYYY")}
                                                </span>
                                                {news.locationText ? (
                                                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                                                        <MapPin size={12} />
                                                        {news.locationText}
                                                    </span>
                                                ) : null}
                                                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                                                    <Camera size={11} />
                                                    {news.photos.length} ảnh
                                                </span>
                                            </div>
                                            <h4 className="m-0 text-sm font-bold text-slate-900">{news.title}</h4>
                                            <p className="m-0 line-clamp-2 text-xs leading-5 text-slate-600">
                                                {news.summary || news.content}
                                            </p>
                                        </div>

                                        <Space size={4} className="shrink-0">
                                            <Tooltip title={news.isPinned ? "Bỏ ghim" : "Ghim lên đầu"}>
                                                <Button
                                                    size="small"
                                                    icon={<Pin size={13} className={news.isPinned ? "text-[#b93815]" : "text-slate-400"} />}
                                                    onClick={() => void togglePin(news)}
                                                />
                                            </Tooltip>
                                            <Button
                                                size="small"
                                                type="primary"
                                                icon={<Pencil size={13} />}
                                                onClick={() => {
                                                    setEditingNews(news);
                                                    setEditorOpen(true);
                                                }}
                                            >
                                                Sửa
                                            </Button>
                                            <Popconfirm
                                                title="Xóa bài tin tức này?"
                                                description="Tất cả hình ảnh đính kèm của bài tin cũng sẽ bị gỡ bỏ."
                                                okText="Xóa"
                                                cancelText="Hủy"
                                                onConfirm={() => void removeNews(news)}
                                            >
                                                <Button size="small" danger icon={<Trash2 size={13} />} />
                                            </Popconfirm>
                                        </Space>
                                    </div>

                                    {news.photos.length > 0 ? (
                                        <div className="mt-3 border-t border-slate-100 pt-3">
                                            <Image.PreviewGroup>
                                                <div className="flex flex-wrap gap-2">
                                                    {news.photos.slice(0, 6).map((photo) =>
                                                        photo.previewUrl ? (
                                                            <Image
                                                                key={photo.uuid}
                                                                src={photo.previewUrl}
                                                                alt={photo.fileName}
                                                                width={76}
                                                                height={58}
                                                                className="rounded-lg border border-slate-200 object-cover"
                                                            />
                                                        ) : null
                                                    )}
                                                    {news.photos.length > 6 ? (
                                                        <span className="grid h-[58px] w-[76px] place-items-center rounded-lg bg-slate-100 text-xs font-semibold text-slate-600">
                                                            +{news.photos.length - 6} ảnh
                                                        </span>
                                                    ) : null}
                                                </div>
                                            </Image.PreviewGroup>
                                        </div>
                                    ) : null}
                                </article>
                            ))}
                        </div>
                    ) : (
                        <div className="py-12">
                            <Empty
                                description="Chương trình này chưa có tin tức & hình ảnh triển khai nào"
                            >
                                <Button
                                    type="primary"
                                    icon={<Plus size={15} />}
                                    onClick={() => {
                                        setEditingNews(null);
                                        setEditorOpen(true);
                                    }}
                                >
                                    Đăng bài tin đầu tiên
                                </Button>
                            </Empty>
                        </div>
                    )}
                </Spin>
            </Drawer>

            <ProgramNewsEditorModal
                open={editorOpen}
                programs={program ? [program] : []}
                fixedProgram={program}
                editingNews={editingNews}
                onClose={() => {
                    setEditorOpen(false);
                    setEditingNews(null);
                }}
                onSaved={async () => {
                    await loadNews();
                    await onChanged?.();
                }}
            />
        </>
    );
}
