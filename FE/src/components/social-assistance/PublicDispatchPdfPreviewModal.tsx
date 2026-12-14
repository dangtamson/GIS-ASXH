"use client";

import { endpoints } from "@/lib/endpoints";
import { publicApiGet } from "@/lib/public-api";
import type { SocialAssistanceDispatch, SocialAssistanceProgramDocument } from "@/types/social-assistance";
import { Alert, Button, Modal, Spin } from "antd";
import dayjs from "dayjs";
import {
    Calendar,
    Download,
    ExternalLink,
    FileText,
    Maximize2,
    Minimize2,
    Paperclip,
    RefreshCw
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

export type PublicDispatchPreviewTarget = {
    dispatch: SocialAssistanceDispatch;
    file: SocialAssistanceProgramDocument;
};

export const isPdfDispatchFile = (file?: Pick<SocialAssistanceProgramDocument, "fileName" | "mimeType"> | null): boolean => {
    if (!file) return false;
    const mime = (file.mimeType ?? "").toLowerCase();
    if (mime.includes("pdf")) return true;
    return file.fileName.toLowerCase().endsWith(".pdf");
};

export const isImageDispatchFile = (file?: Pick<SocialAssistanceProgramDocument, "fileName" | "mimeType"> | null): boolean => {
    if (!file) return false;
    const mime = (file.mimeType ?? "").toLowerCase();
    if (mime.startsWith("image/")) return true;
    return /\.(png|jpe?g|webp|gif)$/i.test(file.fileName);
};

export const isPreviewableDispatchFile = (
    file?: Pick<SocialAssistanceProgramDocument, "fileName" | "mimeType"> | null
): boolean => isPdfDispatchFile(file) || isImageDispatchFile(file);

export const formatDispatchFileSize = (bytes?: number | null): string => {
    if (!bytes || bytes <= 0) return "";
    if (bytes >= 1024 * 1024) {
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    }
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

type PublicDispatchPdfPreviewModalProps = {
    slug: string;
    target: PublicDispatchPreviewTarget | null;
    onClose: () => void;
    onSelectFile?: (file: SocialAssistanceProgramDocument) => void;
};

export default function PublicDispatchPdfPreviewModal({
    slug,
    target,
    onClose,
    onSelectFile
}: PublicDispatchPdfPreviewModalProps) {
    const [signedUrl, setSignedUrl] = useState<string | null>(null);
    const [loadingUrl, setLoadingUrl] = useState(false);
    const [frameLoaded, setFrameLoaded] = useState(false);
    const [downloading, setDownloading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [reloadToken, setReloadToken] = useState(0);

    const dispatch = target?.dispatch ?? null;
    const file = target?.file ?? null;

    useEffect(() => {
        if (!target) {
            setSignedUrl(null);
            setError(null);
            setFrameLoaded(false);
            setIsFullscreen(false);
            return;
        }

        let cancelled = false;
        setLoadingUrl(true);
        setError(null);
        setSignedUrl(null);
        setFrameLoaded(false);

        publicApiGet<{ downloadUrl?: string }>(
            endpoints.socialAssistance.publicDispatchFileDownload(slug, target.dispatch.id, target.file.uuid)
        )
            .then((response) => {
                if (cancelled) return;
                if (!response.downloadUrl) {
                    setError("Không thể tạo liên kết xem trước tệp văn bản.");
                    return;
                }
                setSignedUrl(response.downloadUrl);
            })
            .catch(() => {
                if (cancelled) return;
                setError("Chưa thể tải tệp văn bản. Vui lòng thử lại sau.");
            })
            .finally(() => {
                if (!cancelled) {
                    setLoadingUrl(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [slug, target, reloadToken]);

    const handleDownload = useCallback(async () => {
        if (!signedUrl || !file) return;
        setDownloading(true);
        try {
            const response = await fetch(signedUrl);
            if (!response.ok) throw new Error("download failed");
            const blob = await response.blob();
            const objectUrl = URL.createObjectURL(blob);
            const anchor = document.createElement("a");
            anchor.href = objectUrl;
            anchor.download = file.fileName;
            document.body.appendChild(anchor);
            anchor.click();
            anchor.remove();
            window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
        } catch {
            window.open(signedUrl, "_blank", "noopener,noreferrer");
        } finally {
            setDownloading(false);
        }
    }, [signedUrl, file]);

    const isPdf = isPdfDispatchFile(file);
    const isImage = isImageDispatchFile(file);
    const fileSizeLabel = formatDispatchFileSize(file?.fileSize);
    const pdfIframeSrc = signedUrl ? `${signedUrl}#toolbar=1&navpanes=0&view=FitH` : "";

    return (
        <Modal
            centered
            open={Boolean(target)}
            onCancel={onClose}
            footer={null}
            width={isFullscreen ? "96vw" : 1040}
            destroyOnHidden
            title={
                dispatch && file ? (
                    <div className="pr-8">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 rounded-md bg-orange-50 px-2 py-0.5 text-xs font-bold text-[#b93815] ring-1 ring-orange-200/80">
                                <FileText size={12} />
                                Số: {dispatch.documentNumber}
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                                <Calendar size={12} />
                                {dayjs(dispatch.documentDate).format("DD/MM/YYYY")}
                            </span>
                            {fileSizeLabel ? (
                                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                                    {fileSizeLabel}
                                </span>
                            ) : null}
                        </div>
                        <p className="mt-1 line-clamp-1 text-sm font-bold text-slate-900 sm:text-base">
                            {dispatch.title}
                        </p>
                    </div>
                ) : (
                    "Xem trước văn bản"
                )
            }
            styles={{
                header: { padding: "14px 20px 10px", marginBottom: 0, borderBottom: "1px solid #f1f5f9" },
                body: { padding: 0 },
                container: { padding: 0, overflow: "hidden", borderRadius: 16 }
            }}
        >
            {dispatch && file ? (
                <div className="flex flex-col bg-slate-50">
                    {/* Action toolbar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-white px-4 py-2.5 sm:px-5">
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                            <Paperclip size={14} className="shrink-0 text-[#b93815]" />
                            <span className="truncate text-xs font-semibold text-slate-700 sm:text-sm" title={file.fileName}>
                                {file.fileName}
                            </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                            <Button
                                size="small"
                                icon={<ExternalLink size={13} />}
                                disabled={!signedUrl}
                                onClick={() => {
                                    if (signedUrl) {
                                        window.open(signedUrl, "_blank", "noopener,noreferrer");
                                    }
                                }}
                            >
                                Mở tab mới
                            </Button>
                            <Button
                                size="small"
                                type="primary"
                                icon={<Download size={13} />}
                                loading={downloading}
                                disabled={!signedUrl}
                                onClick={() => void handleDownload()}
                                className="!border-[#b93815] !bg-[#b93815] hover:!bg-[#93290e]"
                            >
                                Tải xuống
                            </Button>
                            <Button
                                size="small"
                                className="!hidden sm:!inline-flex"
                                icon={isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                                onClick={() => setIsFullscreen((prev) => !prev)}
                                title={isFullscreen ? "Thu gọn" : "Toàn màn hình"}
                            >
                                {isFullscreen ? "Thu gọn" : "Phóng rộng"}
                            </Button>
                        </div>
                    </div>

                    {/* Multi-file switcher if a dispatch has > 1 file */}
                    {dispatch.files.length > 1 && onSelectFile ? (
                        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200/70 bg-orange-50/40 px-4 py-2 sm:px-5">
                            <span className="text-[11px] font-semibold text-slate-500">
                                Tệp đính kèm ({dispatch.files.length}):
                            </span>
                            {dispatch.files.map((item) => {
                                const active = item.uuid === file.uuid;
                                return (
                                    <button
                                        key={item.uuid}
                                        type="button"
                                        onClick={() => onSelectFile(item)}
                                        className={`max-w-[220px] truncate rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                                            active
                                                ? "bg-[#b93815] text-white shadow-xs"
                                                : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-orange-50 hover:text-[#b93815]"
                                        }`}
                                        title={item.fileName}
                                    >
                                        {item.fileName}
                                    </button>
                                );
                            })}
                        </div>
                    ) : null}

                    {/* Preview stage */}
                    <div
                        className={`relative w-full bg-slate-100 ${
                            isFullscreen ? "h-[82vh]" : "h-[68dvh] sm:h-[74vh]"
                        }`}
                    >
                        {error ? (
                            <div className="flex h-full flex-col items-center justify-center gap-3 p-6">
                                <Alert type="warning" showIcon message={error} className="max-w-md !rounded-xl" />
                                <Button
                                    icon={<RefreshCw size={14} />}
                                    onClick={() => setReloadToken((prev) => prev + 1)}
                                >
                                    Thử lại
                                </Button>
                            </div>
                        ) : loadingUrl ? (
                            <div className="flex h-full flex-col items-center justify-center gap-2.5 text-slate-500">
                                <Spin size="large" />
                                <span className="text-xs font-medium">Đang tải bản xem trước công văn...</span>
                            </div>
                        ) : signedUrl && isPdf ? (
                            <>
                                {!frameLoaded ? (
                                    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 bg-slate-100/90 text-slate-500">
                                        <Spin size="large" />
                                        <span className="text-xs font-medium">Đang hiển thị tài liệu PDF...</span>
                                    </div>
                                ) : null}
                                <iframe
                                    key={pdfIframeSrc}
                                    src={pdfIframeSrc}
                                    title={file.fileName}
                                    className="h-full w-full border-0 bg-white"
                                    onLoad={() => setFrameLoaded(true)}
                                />
                                {/* Mobile helper bar when mobile browser PDF iframe scrolling is limited */}
                                <div className="absolute inset-x-3 bottom-3 z-20 flex items-center justify-between gap-2 rounded-xl border border-orange-200/80 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur sm:hidden">
                                    <span className="text-slate-600">Xem mượt hơn trên điện thoại?</span>
                                    <button
                                        type="button"
                                        onClick={() => window.open(signedUrl, "_blank", "noopener,noreferrer")}
                                        className="shrink-0 font-semibold text-[#b93815]"
                                    >
                                        Mở toàn màn hình →
                                    </button>
                                </div>
                            </>
                        ) : signedUrl && isImage ? (
                            <div className="flex h-full w-full items-center justify-center overflow-auto p-4">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src={signedUrl}
                                    alt={file.fileName}
                                    className="max-h-full max-w-full rounded-lg object-contain shadow-sm"
                                />
                            </div>
                        ) : signedUrl ? (
                            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
                                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-[#b93815]">
                                    <FileText size={24} />
                                </div>
                                <div className="space-y-1">
                                    <p className="text-sm font-semibold text-slate-800">{file.fileName}</p>
                                    <p className="text-xs text-slate-500">
                                        Định dạng tệp này không hỗ trợ xem trực tiếp trên trình duyệt. Vui lòng tải xuống để xem.
                                    </p>
                                </div>
                                <Button
                                    type="primary"
                                    icon={<Download size={14} />}
                                    loading={downloading}
                                    onClick={() => void handleDownload()}
                                    className="!border-[#b93815] !bg-[#b93815] hover:!bg-[#93290e]"
                                >
                                    Tải tệp xuống
                                </Button>
                            </div>
                        ) : null}
                    </div>
                </div>
            ) : null}
        </Modal>
    );
}
