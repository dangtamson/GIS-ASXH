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
    RefreshCw,
    ZoomIn,
    ZoomOut
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") || "";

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

type PdfDocumentLike = {
    numPages: number;
    getPage: (pageNumber: number) => Promise<{
        getViewport: (opts: { scale: number }) => { width: number; height: number };
        render: (opts: {
            canvas: HTMLCanvasElement;
            canvasContext: CanvasRenderingContext2D;
            viewport: { width: number; height: number };
        }) => { promise: Promise<void>; cancel: () => void };
    }>;
    cleanup?: (keepLoadedFonts?: boolean) => Promise<void>;
    destroy?: () => Promise<void>;
};

type PdfLoadingTaskLike = {
    promise: Promise<unknown>;
    destroy?: () => Promise<void>;
};

export default function PublicDispatchPdfPreviewModal({
    slug,
    target,
    onClose,
    onSelectFile
}: PublicDispatchPdfPreviewModalProps) {
    const [pdfBytes, setPdfBytes] = useState<ArrayBuffer | null>(null);
    const [imageUrl, setImageUrl] = useState<string | null>(null);
    const [openUrl, setOpenUrl] = useState<string | null>(null);
    const [loadingFile, setLoadingFile] = useState(false);
    const [downloading, setDownloading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [zoom, setZoom] = useState(1);
    const [pageCount, setPageCount] = useState<number>(0);
    const [reloadToken, setReloadToken] = useState(0);

    const dispatch = target?.dispatch ?? null;
    const file = target?.file ?? null;
    const isPdf = isPdfDispatchFile(file);
    const isImage = isImageDispatchFile(file);

    useEffect(() => {
        if (!target) {
            setPdfBytes(null);
            setImageUrl(null);
            setOpenUrl(null);
            setError(null);
            setPageCount(0);
            setZoom(1);
            setIsFullscreen(false);
            return;
        }

        let cancelled = false;
        setLoadingFile(true);
        setError(null);
        setPdfBytes(null);
        setImageUrl(null);
        setOpenUrl(null);
        setPageCount(0);
        setZoom(1);

        const downloadEndpoint = endpoints.socialAssistance.publicDispatchFileDownload(
            slug,
            target.dispatch.id,
            target.file.uuid
        );
        const inlineStreamUrl = `${API_BASE_URL}${downloadEndpoint}?inline=1`;

        const loadAttachment = async () => {
            try {
                if (isPdfDispatchFile(target.file)) {
                    // Prefer same-API inline stream (works reliably across iOS/iPadOS/Android & strict CORS)
                    let bytes: ArrayBuffer | null = null;
                    let resolvedOpenUrl: string = inlineStreamUrl;

                    try {
                        const streamRes = await fetch(inlineStreamUrl, {
                            headers: { Accept: "application/pdf,application/octet-stream,*/*" }
                        });
                        const ct = (streamRes.headers.get("content-type") ?? "").toLowerCase();
                        if (streamRes.ok && (ct.includes("pdf") || ct.includes("octet-stream"))) {
                            bytes = await streamRes.arrayBuffer();
                        }
                    } catch {
                        // Fall through to signed URL fallback
                    }

                    if (!bytes) {
                        const meta = await publicApiGet<{ downloadUrl?: string }>(downloadEndpoint);
                        if (!meta.downloadUrl) {
                            throw new Error("Không thể tạo liên kết xem trước tệp văn bản.");
                        }
                        resolvedOpenUrl = meta.downloadUrl;
                        const directRes = await fetch(meta.downloadUrl);
                        if (!directRes.ok) {
                            throw new Error("Không thể tải dữ liệu tệp PDF.");
                        }
                        bytes = await directRes.arrayBuffer();
                    }

                    if (cancelled) return;
                    setOpenUrl(resolvedOpenUrl);
                    setPdfBytes(bytes);
                    return;
                }

                // Image or other non-PDF attachments: obtain signed URL
                const meta = await publicApiGet<{ downloadUrl?: string }>(downloadEndpoint);
                if (cancelled) return;
                if (!meta.downloadUrl) {
                    setError("Không thể tạo liên kết xem trước tệp văn bản.");
                    return;
                }
                setOpenUrl(meta.downloadUrl);
                if (isImageDispatchFile(target.file)) {
                    setImageUrl(meta.downloadUrl);
                }
            } catch {
                if (cancelled) return;
                setOpenUrl(inlineStreamUrl);
                setError("Chưa thể tải bản xem trước trực tiếp. Bạn có thể bấm Mở tab mới hoặc Tải xuống để xem.");
            } finally {
                if (!cancelled) {
                    setLoadingFile(false);
                }
            }
        };

        void loadAttachment();

        return () => {
            cancelled = true;
        };
    }, [slug, target, reloadToken]);

    const handleDownload = useCallback(async () => {
        if (!file) return;
        setDownloading(true);
        try {
            if (pdfBytes) {
                const blob = new Blob([pdfBytes], { type: "application/pdf" });
                const objectUrl = URL.createObjectURL(blob);
                const anchor = document.createElement("a");
                anchor.href = objectUrl;
                anchor.download = file.fileName;
                document.body.appendChild(anchor);
                anchor.click();
                anchor.remove();
                window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
                return;
            }
            if (!openUrl) return;
            const response = await fetch(openUrl);
            if (!response.ok) throw new Error("download failed");
            const blob = await response.blob();
            const objectUrl = URL.createObjectURL(blob);
            const anchor = document.createElement("a");
            anchor.href = objectUrl;
            anchor.download = file.fileName;
            document.body.appendChild(anchor);
            anchor.click();
            anchor.remove();
            window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
        } catch {
            if (openUrl) {
                window.open(openUrl, "_blank", "noopener,noreferrer");
            }
        } finally {
            setDownloading(false);
        }
    }, [pdfBytes, openUrl, file]);

    const fileSizeLabel = formatDispatchFileSize(file?.fileSize);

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
                            {pageCount > 0 ? (
                                <span className="rounded-md bg-orange-50 px-1.5 py-0.5 text-[11px] font-semibold text-[#93290e]">
                                    {pageCount} trang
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
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-white px-3.5 py-2.5 sm:px-5">
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                            <Paperclip size={14} className="shrink-0 text-[#b93815]" />
                            <span className="truncate text-xs font-semibold text-slate-700 sm:text-sm" title={file.fileName}>
                                {file.fileName}
                            </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                            {isPdf && pdfBytes ? (
                                <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                                    <Button
                                        size="small"
                                        type="text"
                                        aria-label="Thu nhỏ"
                                        icon={<ZoomOut size={13} />}
                                        disabled={zoom <= 0.75}
                                        onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
                                        className="!h-6 !w-6 !p-0"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setZoom(1)}
                                        className="px-1.5 text-[11px] font-semibold tabular-nums text-slate-700"
                                        title="Đặt lại 100%"
                                    >
                                        {Math.round(zoom * 100)}%
                                    </button>
                                    <Button
                                        size="small"
                                        type="text"
                                        aria-label="Phóng to"
                                        icon={<ZoomIn size={13} />}
                                        disabled={zoom >= 2}
                                        onClick={() => setZoom((z) => Math.min(2, Number((z + 0.25).toFixed(2))))}
                                        className="!h-6 !w-6 !p-0"
                                    />
                                </div>
                            ) : null}
                            <Button
                                size="small"
                                icon={<ExternalLink size={13} />}
                                disabled={!openUrl}
                                onClick={() => {
                                    if (openUrl) {
                                        window.open(openUrl, "_blank", "noopener,noreferrer");
                                    }
                                }}
                            >
                                <span className="hidden sm:inline">Mở tab mới</span>
                                <span className="sm:hidden">Mở</span>
                            </Button>
                            <Button
                                size="small"
                                type="primary"
                                icon={<Download size={13} />}
                                loading={downloading}
                                disabled={!openUrl && !pdfBytes}
                                onClick={() => void handleDownload()}
                                className="!border-[#b93815] !bg-[#b93815] hover:!bg-[#93290e]"
                            >
                                Tải về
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
                        className={`relative w-full overflow-hidden bg-slate-200/70 ${
                            isFullscreen ? "h-[82dvh]" : "h-[72dvh] sm:h-[74vh]"
                        }`}
                    >
                        {error ? (
                            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
                                <Alert type="warning" showIcon message={error} className="max-w-md !rounded-xl" />
                                <div className="flex flex-wrap items-center justify-center gap-2">
                                    <Button
                                        icon={<RefreshCw size={14} />}
                                        onClick={() => setReloadToken((prev) => prev + 1)}
                                    >
                                        Thử lại
                                    </Button>
                                    {openUrl ? (
                                        <Button
                                            type="primary"
                                            icon={<ExternalLink size={14} />}
                                            onClick={() => window.open(openUrl, "_blank", "noopener,noreferrer")}
                                            className="!border-[#b93815] !bg-[#b93815] hover:!bg-[#93290e]"
                                        >
                                            Mở xem trực tiếp
                                        </Button>
                                    ) : null}
                                </div>
                            </div>
                        ) : loadingFile ? (
                            <div className="flex h-full flex-col items-center justify-center gap-2.5 text-slate-600">
                                <Spin size="large" />
                                <span className="text-xs font-medium">Đang tải bản xem trước công văn...</span>
                            </div>
                        ) : isPdf && pdfBytes ? (
                            <PdfCanvasViewer
                                data={pdfBytes}
                                zoom={zoom}
                                onLoadedPages={setPageCount}
                                onRenderError={() =>
                                    setError("Trình duyệt không dựng được bản xem trước. Vui lòng bấm Mở hoặc Tải về.")
                                }
                            />
                        ) : isImage && imageUrl ? (
                            <div className="flex h-full w-full items-center justify-center overflow-auto p-4">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src={imageUrl}
                                    alt={file.fileName}
                                    className="max-h-full max-w-full rounded-lg object-contain shadow-sm"
                                />
                            </div>
                        ) : openUrl ? (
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

function PdfCanvasViewer({
    data,
    zoom,
    onLoadedPages,
    onRenderError
}: {
    data: ArrayBuffer;
    zoom: number;
    onLoadedPages: (count: number) => void;
    onRenderError: () => void;
}) {
    const scrollContainerRef = useRef<HTMLDivElement | null>(null);
    const pagesHostRef = useRef<HTMLDivElement | null>(null);
    const [containerWidth, setContainerWidth] = useState<number>(0);
    const [rendering, setRendering] = useState(true);
    const [pdfDoc, setPdfDoc] = useState<PdfDocumentLike | null>(null);

    // Track scroll container width so mobile / iPad rotation / fullscreen automatically refits pages
    useEffect(() => {
        const el = scrollContainerRef.current;
        if (!el) return;
        const updateWidth = () => {
            const next = Math.max(260, Math.floor(el.clientWidth - 24));
            setContainerWidth((prev) => (Math.abs(prev - next) >= 8 ? next : prev));
        };
        updateWidth();
        const observer = new ResizeObserver(updateWidth);
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    // Parse PDF document using legacy PDF.js (compatible with iOS/iPadOS Safari & Android Chrome)
    useEffect(() => {
        let cancelled = false;
        let loadingTask: PdfLoadingTaskLike | null = null;
        let loadedDoc: PdfDocumentLike | null = null;
        setRendering(true);

        const disposePdf = async (task: PdfLoadingTaskLike | null, doc: PdfDocumentLike | null) => {
            try {
                if (doc && typeof doc.cleanup === "function") {
                    await doc.cleanup();
                }
            } catch {
                // ignore cleanup errors
            }
            try {
                if (task && typeof task.destroy === "function") {
                    await task.destroy();
                } else if (doc && typeof doc.destroy === "function") {
                    await doc.destroy();
                }
            } catch {
                // ignore destroy errors
            }
        };

        const loadDocument = async () => {
            try {
                const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
                if (!pdfjs.GlobalWorkerOptions.workerSrc) {
                    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
                }
                if (cancelled) return;
                // Copy bytes because PDF.js transfers the underlying buffer to the worker
                const copiedBytes = new Uint8Array(data.slice(0));
                const task = pdfjs.getDocument({ data: copiedBytes }) as unknown as PdfLoadingTaskLike;
                loadingTask = task;
                const doc = (await task.promise) as unknown as PdfDocumentLike;
                if (cancelled) {
                    await disposePdf(task, doc);
                    return;
                }
                loadedDoc = doc;
                setPdfDoc(doc);
                onLoadedPages(doc.numPages);
            } catch {
                if (!cancelled) {
                    setRendering(false);
                    onRenderError();
                }
            }
        };

        void loadDocument();

        return () => {
            cancelled = true;
            setPdfDoc(null);
            const taskToDispose = loadingTask;
            const docToDispose = loadedDoc;
            loadingTask = null;
            loadedDoc = null;
            void disposePdf(taskToDispose, docToDispose);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [data]);

    // Render all pages cleanly to HiDPI canvases
    useEffect(() => {
        const host = pagesHostRef.current;
        if (!pdfDoc || !host || containerWidth <= 0) return;

        let cancelled = false;
        const activeTasks: Array<{ cancel: () => void }> = [];
        setRendering(true);

        const renderPages = async () => {
            host.innerHTML = "";
            // Cap DPR at 2 to stay well within iOS Safari canvas memory limits
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            const targetCssWidth = Math.min(containerWidth, 920) * zoom;

            for (let pageNumber = 1; pageNumber <= pdfDoc.numPages; pageNumber++) {
                if (cancelled) return;
                const page = await pdfDoc.getPage(pageNumber);
                if (cancelled) return;

                const baseViewport = page.getViewport({ scale: 1 });
                const cssScale = targetCssWidth / baseViewport.width;
                const cssViewport = page.getViewport({ scale: cssScale });
                const renderViewport = page.getViewport({ scale: cssScale * dpr });

                const wrapper = document.createElement("div");
                wrapper.className = "flex flex-col items-center gap-1.5";

                const canvas = document.createElement("canvas");
                canvas.width = Math.max(1, Math.floor(renderViewport.width));
                canvas.height = Math.max(1, Math.floor(renderViewport.height));
                canvas.style.width = `${Math.floor(cssViewport.width)}px`;
                canvas.style.height = `${Math.floor(cssViewport.height)}px`;
                canvas.className = "block rounded-lg bg-white shadow-md ring-1 ring-slate-300/70";

                const caption = document.createElement("span");
                caption.className = "text-[11px] font-medium text-slate-500";
                caption.textContent = `Trang ${pageNumber} / ${pdfDoc.numPages}`;

                wrapper.appendChild(canvas);
                wrapper.appendChild(caption);
                host.appendChild(wrapper);

                const ctx = canvas.getContext("2d");
                if (!ctx) continue;

                const task = page.render({
                    canvas,
                    canvasContext: ctx,
                    viewport: renderViewport
                });
                activeTasks.push(task);

                try {
                    await task.promise;
                } catch {
                    if (cancelled) return;
                }

                // Clear spinner as soon as page 1 is visible so user reads immediately
                if (pageNumber === 1 && !cancelled) {
                    setRendering(false);
                }
            }

            if (!cancelled) {
                setRendering(false);
            }
        };

        void renderPages().catch(() => {
            if (!cancelled) {
                setRendering(false);
                onRenderError();
            }
        });

        return () => {
            cancelled = true;
            for (const task of activeTasks) {
                try {
                    task.cancel();
                } catch {
                    // ignore cancel errors
                }
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pdfDoc, containerWidth, zoom]);

    return (
        <div
            ref={scrollContainerRef}
            className="relative h-full w-full overflow-auto px-3 py-4 [-webkit-overflow-scrolling:touch]"
        >
            {rendering ? (
                <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2.5 bg-slate-100/85 text-slate-600">
                    <Spin size="large" />
                    <span className="text-xs font-medium">Đang hiển thị tài liệu PDF...</span>
                </div>
            ) : null}
            <div ref={pagesHostRef} className="mx-auto flex min-w-fit flex-col items-center gap-4" />
        </div>
    );
}
