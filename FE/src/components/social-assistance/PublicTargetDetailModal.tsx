"use client";

import { resolveTargetCoverImage, TARGET_STATUS_COLORS, TARGET_STATUS_LABELS } from "@/lib/social-assistance-target-import";
import type { SocialAssistanceProgramTarget } from "@/types/social-assistance";
import { Button, Modal, Progress, Tag } from "antd";
import { ChevronLeft, ChevronRight, HandHeart, MapPin, MapPinned, Navigation, X, ZoomIn } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type Props = {
    slug: string;
    target: SocialAssistanceProgramTarget | null;
    open: boolean;
    onClose: () => void;
    onSupportProgram?: (programId: string) => void;
};

export default function PublicTargetDetailModal({
    slug,
    target,
    open,
    onClose,
    onSupportProgram
}: Props) {
    const [activePhotoIndex, setActivePhotoIndex] = useState(0);
    const [lightboxOpen, setLightboxOpen] = useState(false);

    const realPhotos = useMemo(() => {
        if (!target) return [];
        const urls: string[] = [];
        for (const photo of target.photos ?? []) {
            if (photo.previewUrl) urls.push(photo.previewUrl);
        }
        if (target.imageUrl && !urls.includes(target.imageUrl)) {
            urls.push(target.imageUrl);
        }
        return urls;
    }, [target]);

    const hasRealPhotos = realPhotos.length > 0;

    useEffect(() => {
        if (!lightboxOpen || !hasRealPhotos) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setLightboxOpen(false);
            } else if (event.key === "ArrowLeft" && realPhotos.length > 1) {
                setActivePhotoIndex((prev) => (prev - 1 + realPhotos.length) % realPhotos.length);
            } else if (event.key === "ArrowRight" && realPhotos.length > 1) {
                setActivePhotoIndex((prev) => (prev + 1) % realPhotos.length);
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [hasRealPhotos, lightboxOpen, realPhotos.length]);

    if (!target) return null;

    const safeIndex = activePhotoIndex < realPhotos.length ? activePhotoIndex : 0;
    const currentPhoto = realPhotos[safeIndex] ?? resolveTargetCoverImage(target);
    const basePath = `/an-sinh/${encodeURIComponent(slug)}`;
    const isCommunityRequest = target.sourceKind === "REQUEST";
    const isSupportedRequest = isCommunityRequest && target.requestStatus === "SUPPORTED";
    const isVerifiedRequest = isCommunityRequest && target.requestStatus === "VERIFIED";
    const isVerifyingRequest = isCommunityRequest && !isSupportedRequest && !isVerifiedRequest;
    const rawRequestId = target.requestId || (target.id.startsWith("req:") ? target.id.slice(4) : target.id);
    const statusLabel = isCommunityRequest
        ? (isSupportedRequest ? "Đã hỗ trợ" : isVerifiedRequest ? "Đã xác minh" : "Đang xác minh")
        : TARGET_STATUS_LABELS[target.status];
    const hasCoords = typeof target.latitude === "number" && typeof target.longitude === "number";
    const canLocateOnMap = hasCoords || Boolean(target.wardCode);
    const mapsUrl = hasCoords
        ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
            `${target.latitude},${target.longitude}`
        )}&travelmode=driving`
        : null;

    const budgetPercent =
        target.estimatedBudget && target.estimatedBudget > 0
            ? Math.min(100, Math.round((target.raisedAmount / target.estimatedBudget) * 100))
            : null;

    const customEntries = Object.entries(target.customFields ?? {});

    const handleClose = () => {
        setLightboxOpen(false);
        setActivePhotoIndex(0);
        onClose();
    };

    return (
        <>
            <Modal
                centered
                title={
                    <div className="pr-6">
                        <div className="mb-1 flex flex-wrap items-center gap-1.5">
                            <Tag color="cyan" className="!m-0 !text-[11px]">{target.targetType}</Tag>
                            <Tag color={TARGET_STATUS_COLORS[target.status]} className="!m-0 !text-[11px]">
                                {statusLabel}
                            </Tag>
                        </div>
                        <div className="text-sm font-bold leading-snug text-slate-900">{target.name}</div>
                    </div>
                }
                open={open}
                onCancel={handleClose}
                width={540}
                styles={{
                    header: { marginBottom: 8 },
                    body: { paddingTop: 4, paddingBottom: 4 },
                    footer: { marginTop: 10 }
                }}
                footer={
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-1.5">
                            {canLocateOnMap ? (
                                <Link href={`${basePath}/ban-do?targetId=${encodeURIComponent(target.id)}`} onClick={handleClose}>
                                    <Button size="small" icon={<MapPinned size={13} />}>
                                        Xem trên bản đồ
                                    </Button>
                                </Link>
                            ) : null}
                            {mapsUrl ? (
                                <Button
                                    size="small"
                                    icon={<Navigation size={13} />}
                                    href={mapsUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    Chỉ đường
                                </Button>
                            ) : null}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                            <Button size="small" onClick={handleClose}>Đóng</Button>
                            {isSupportedRequest || isVerifyingRequest ? null : isVerifiedRequest ? (
                                <Link
                                    href={`${basePath}/ung-ho?requestId=${encodeURIComponent(rawRequestId)}`}
                                    onClick={handleClose}
                                >
                                    <Button size="small" type="primary" icon={<HandHeart size={13} />}>
                                        Chung tay hỗ trợ
                                    </Button>
                                </Link>
                            ) : onSupportProgram && target.programId ? (
                                <Button
                                    size="small"
                                    type="primary"
                                    icon={<HandHeart size={13} />}
                                    onClick={() => {
                                        handleClose();
                                        onSupportProgram(target.programId);
                                    }}
                                >
                                    Đăng ký ủng hộ
                                </Button>
                            ) : (
                                <Link
                                    href={
                                        target.programId
                                            ? `${basePath}/ung-ho?programId=${encodeURIComponent(target.programId)}`
                                            : `${basePath}/ung-ho`
                                    }
                                    onClick={handleClose}
                                >
                                    <Button size="small" type="primary" icon={<HandHeart size={13} />}>
                                        Đăng ký ủng hộ
                                    </Button>
                                </Link>
                            )}
                        </div>
                    </div>
                }
            >
                <div className="space-y-2.5">
                    {currentPhoto ? (
                        <div className="space-y-1.5">
                            {hasRealPhotos ? (
                                <button
                                    type="button"
                                    title="Bấm để phóng to hình ảnh"
                                    onClick={() => setLightboxOpen(true)}
                                    className="group relative block h-40 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
                                >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                        src={currentPhoto}
                                        alt={target.name}
                                        className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.03]"
                                    />
                                    <span className="absolute inset-0 flex items-center justify-center bg-black/0 transition group-hover:bg-black/25">
                                        <ZoomIn size={18} className="text-white opacity-0 drop-shadow transition group-hover:opacity-100" />
                                    </span>
                                    <span className="absolute bottom-1.5 right-1.5 rounded bg-black/65 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                        {realPhotos.length > 1 ? `${safeIndex + 1}/${realPhotos.length} · Phóng to` : "Phóng to"}
                                    </span>
                                </button>
                            ) : (
                                <div className="h-40 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                        src={currentPhoto}
                                        alt={target.name}
                                        className="h-full w-full object-cover"
                                    />
                                </div>
                            )}
                            {realPhotos.length > 1 ? (
                                <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                                    {realPhotos.map((url, index) => (
                                        <button
                                            key={`${url}-${index}`}
                                            type="button"
                                            onClick={() => setActivePhotoIndex(index)}
                                            className={`h-9 w-14 shrink-0 overflow-hidden rounded-md border-2 transition ${
                                                index === safeIndex ? "border-[#0f5c6e]" : "border-transparent opacity-70 hover:opacity-100"
                                            }`}
                                        >
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img src={url} alt="" className="h-full w-full object-cover" />
                                        </button>
                                    ))}
                                </div>
                            ) : null}
                        </div>
                    ) : null}

                    <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs">
                        {target.programTitle ? (
                            <div>
                                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                                    Thuộc chương trình vận động
                                </span>
                                <p className="mt-0.5 text-[13px] font-bold leading-snug text-[#0f5c6e]">
                                    {target.programTitle}
                                </p>
                            </div>
                        ) : null}

                        <div className="flex items-start gap-1.5 text-slate-700">
                            <MapPin size={14} className="mt-0.5 shrink-0 text-red-600" />
                            <div className="leading-snug">
                                <span className="font-medium">
                                    {[target.address, target.wardName].filter(Boolean).join(", ") || "TP. Cần Thơ"}
                                </span>
                                {hasCoords ? (
                                    <span className="ml-1.5 font-mono text-[11px] text-slate-500">
                                        ({target.latitude?.toFixed(5)}, {target.longitude?.toFixed(5)})
                                    </span>
                                ) : null}
                            </div>
                        </div>

                        {target.quantityLabel ? (
                            <div>
                                <span className="text-slate-500">Quy mô / Thông số: </span>
                                <strong className="text-slate-900">{target.quantityLabel}</strong>
                            </div>
                        ) : null}
                    </div>

                    {target.estimatedBudget != null && target.estimatedBudget > 0 ? (
                        <div className="rounded-xl border border-teal-100 bg-teal-50/40 px-3 py-2">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="text-slate-600">
                                    Kinh phí dự kiến:{" "}
                                    <strong className="text-[#b91c1c]">
                                        {target.estimatedBudget.toLocaleString("vi-VN")} đ
                                    </strong>
                                </span>
                                <span className="text-slate-600">
                                    Đã vận động:{" "}
                                    <strong className="text-[#0f766e]">
                                        {target.raisedAmount.toLocaleString("vi-VN")} đ
                                    </strong>
                                </span>
                            </div>
                            {budgetPercent !== null ? (
                                <Progress
                                    percent={budgetPercent}
                                    strokeColor="#0f766e"
                                    className="!mb-0 !mt-1"
                                    size="small"
                                />
                            ) : null}
                        </div>
                    ) : null}

                    {isSupportedRequest && target.supportDetails ? (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900">
                            <p className="mb-0.5 text-[11px] font-bold uppercase tracking-wide text-emerald-800">
                                Kết quả đã hỗ trợ
                            </p>
                            <p className="whitespace-pre-wrap leading-5">{target.supportDetails}</p>
                            {target.raisedAmount > 0 ? (
                                <p className="mt-1 font-mono font-bold text-emerald-700">
                                    Kinh phí hỗ trợ: {target.raisedAmount.toLocaleString("vi-VN")} đ
                                </p>
                            ) : null}
                        </div>
                    ) : null}

                    {target.description ? (
                        <div>
                            <p className="mb-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                                Mô tả hiện trạng &amp; nhu cầu hỗ trợ
                            </p>
                            <p className="line-clamp-3 whitespace-pre-wrap text-xs leading-5 text-slate-700">
                                {target.description}
                            </p>
                        </div>
                    ) : null}

                    {customEntries.length > 0 ? (
                        <div>
                            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                                Thông số chi tiết
                            </p>
                            <dl className="grid gap-1.5 sm:grid-cols-2">
                                {customEntries.map(([key, value]) => (
                                    <div key={key} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs">
                                        <dt className="text-slate-500">{key}</dt>
                                        <dd className="font-semibold text-slate-900">{value}</dd>
                                    </div>
                                ))}
                            </dl>
                        </div>
                    ) : null}
                </div>
            </Modal>

            {lightboxOpen && hasRealPhotos ? (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={target.name}
                    onClick={() => setLightboxOpen(false)}
                    className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="relative flex max-h-[90vh] max-w-4xl flex-col items-center gap-3"
                    >
                        <div className="flex w-full items-center justify-between gap-4 text-white">
                            <span className="truncate text-sm font-semibold">{target.name}</span>
                            <button
                                type="button"
                                aria-label="Đóng xem ảnh"
                                onClick={() => setLightboxOpen(false)}
                                className="rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
                            >
                                <X size={18} />
                            </button>
                        </div>
                        <div className="relative flex items-center justify-center">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={currentPhoto}
                                alt={target.name}
                                className="max-h-[78vh] max-w-[90vw] rounded-2xl bg-slate-900 object-contain shadow-2xl"
                            />
                            {realPhotos.length > 1 ? (
                                <>
                                    <button
                                        type="button"
                                        aria-label="Ảnh trước"
                                        onClick={() => setActivePhotoIndex((prev) => (prev - 1 + realPhotos.length) % realPhotos.length)}
                                        className="absolute left-3 rounded-full bg-black/60 p-2.5 text-white hover:bg-black/80"
                                    >
                                        <ChevronLeft size={20} />
                                    </button>
                                    <button
                                        type="button"
                                        aria-label="Ảnh sau"
                                        onClick={() => setActivePhotoIndex((prev) => (prev + 1) % realPhotos.length)}
                                        className="absolute right-3 rounded-full bg-black/60 p-2.5 text-white hover:bg-black/80"
                                    >
                                        <ChevronRight size={20} />
                                    </button>
                                </>
                            ) : null}
                        </div>
                        {realPhotos.length > 1 ? (
                            <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
                                Ảnh {safeIndex + 1} / {realPhotos.length}
                            </span>
                        ) : null}
                    </div>
                </div>
            ) : null}
        </>
    );
}

