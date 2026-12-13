"use client";

import { App, Button, Input, Upload } from "antd";
import type { RcFile } from "antd/es/upload";
import { ImagePlus, QrCode, Trash2, Upload as UploadIcon } from "lucide-react";

export type PendingPoorFundQrFile = {
    fileName: string;
    fileContentBase64: string;
    mimeType: string;
    fileSize: number;
    previewDataUrl: string;
};

type Props = {
    savedQrUrl?: string;
    savedQrFileName?: string;
    pendingFile: PendingPoorFundQrFile | null;
    removed: boolean;
    externalUrl?: string;
    onSelectFile: (file: PendingPoorFundQrFile) => void;
    onRemove: () => void;
    onExternalUrlChange?: (url: string) => void;
};

const MAX_QR_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

export default function PoorFundQrUploadField({
    savedQrUrl,
    savedQrFileName,
    pendingFile,
    removed,
    externalUrl,
    onSelectFile,
    onRemove,
    onExternalUrlChange
}: Props) {
    const { message } = App.useApp();

    const activePreviewUrl = pendingFile?.previewDataUrl
        || (!removed ? savedQrUrl : "")
        || externalUrl?.trim()
        || "";

    const activeFileLabel = pendingFile?.fileName
        || (!removed && savedQrUrl ? savedQrFileName || "Ảnh mã QR đã tải lên" : "");

    const handleBeforeUpload = (file: RcFile) => {
        if (!ALLOWED_MIME_TYPES.has(file.type)) {
            message.error("Vui lòng chọn tệp hình ảnh định dạng PNG, JPG hoặc WebP.");
            return Upload.LIST_IGNORE;
        }
        if (file.size > MAX_QR_FILE_SIZE) {
            message.error("Ảnh mã QR không được vượt quá 5MB.");
            return Upload.LIST_IGNORE;
        }

        const reader = new FileReader();
        reader.onload = () => {
            const dataUrl = typeof reader.result === "string" ? reader.result : "";
            const base64 = dataUrl.includes(",") ? dataUrl.split(",")[1] || "" : dataUrl;
            if (!base64) {
                message.error("Không thể đọc nội dung tệp hình ảnh.");
                return;
            }
            onSelectFile({
                fileName: file.name,
                fileContentBase64: base64,
                mimeType: file.type || "image/png",
                fileSize: file.size,
                previewDataUrl: dataUrl
            });
        };
        reader.onerror = () => {
            message.error("Đọc tệp ảnh thất bại, vui lòng thử lại.");
        };
        reader.readAsDataURL(file);
        return false;
    };

    return (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <p className="!m-0 text-sm font-semibold text-slate-800">Hình ảnh mã QR chuyển khoản</p>
                    <p className="!m-0 text-xs text-slate-500">
                        Tải ảnh mã QR VietQR / Ngân hàng (PNG, JPG, WebP · tối đa 5MB)
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Upload
                        accept="image/png,image/jpeg,image/webp"
                        showUploadList={false}
                        beforeUpload={handleBeforeUpload}
                    >
                        <Button icon={activePreviewUrl ? <ImagePlus size={14} /> : <UploadIcon size={14} />}>
                            {activePreviewUrl ? "Đổi ảnh QR" : "Tải hình QR lên"}
                        </Button>
                    </Upload>
                    {activePreviewUrl ? (
                        <Button danger icon={<Trash2 size={14} />} onClick={onRemove}>
                            Xóa
                        </Button>
                    ) : null}
                </div>
            </div>

            {activePreviewUrl ? (
                <div className="flex flex-col items-center rounded-xl border border-teal-200/80 bg-white p-3.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src={activePreviewUrl}
                        alt="Xem trước mã QR Quỹ Vì người nghèo"
                        className="max-h-48 w-auto rounded-lg border border-slate-100 object-contain"
                    />
                    <span className="mt-2 text-xs font-medium text-slate-600">
                        {pendingFile
                            ? `Ảnh mới chọn: ${pendingFile.fileName} (bấm Lưu để cập nhật)`
                            : activeFileLabel || "Ảnh mã QR đang hiển thị công khai"}
                    </span>
                </div>
            ) : (
                <Upload.Dragger
                    accept="image/png,image/jpeg,image/webp"
                    showUploadList={false}
                    beforeUpload={handleBeforeUpload}
                    className="!bg-white"
                >
                    <div className="flex flex-col items-center gap-1.5 py-2 text-slate-500">
                        <QrCode size={28} className="text-[#0f5c6e]" />
                        <p className="!m-0 text-xs font-semibold text-slate-700">
                            Kéo thả hoặc bấm để tải hình mã QR chuyển khoản
                        </p>
                        <p className="!m-0 text-[11px] text-slate-400">
                            Hiển thị trực tiếp trong mẫu chuyển khoản ngoài Cổng công khai
                        </p>
                    </div>
                </Upload.Dragger>
            )}

            {onExternalUrlChange ? (
                <div className="pt-1">
                    <p className="!mb-1 text-[11px] font-medium text-slate-500">
                        Hoặc dùng đường dẫn ảnh QR trực tuyến (tùy chọn, nếu không tải tệp lên):
                    </p>
                    <Input
                        size="small"
                        value={externalUrl ?? ""}
                        onChange={(e) => onExternalUrlChange(e.target.value)}
                        placeholder="https://img.vietqr.io/..."
                        allowClear
                    />
                </div>
            ) : null}
        </div>
    );
}
