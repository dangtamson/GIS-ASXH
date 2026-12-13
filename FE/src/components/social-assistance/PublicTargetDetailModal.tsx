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

    const gallery = useMemo(() => {
        if (!target) return [];
        const urls: string[] = [];
        for (const photo of target.photos ?? []) {
            if (photo.previewUrl) urls.push(photo.previewUrl);
        }
        if (target.imageUrl && !urls.includes(target.imageUrl)) {
            urls.push(target.imageUrl);
        }
        if (urls.length === 0) {
            urls.push(resolveTargetCoverImage(target));
        }
        return urls;
    }, [target]);

    useEffect(() => {
        if (!lightboxOpen) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setLightboxOpen(false);
            } else if (event.key === "ArrowLeft" && gallery.length > 1) {
                setActivePhotoIndex((prev) => (prev - 1 + gallery.length) % gallery.length);
            } else if (event.key === "ArrowRight" && gallery.length > 1) {
                setActivePhotoIndex((prev) => (prev + 1) % gallery.length);
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [gallery.length, lightboxOpen]);

    if (!target) return null;

    const safeIndex = activePhotoIndex < gallery.length ? activePhotoIndex : 0;
    const currentPhoto = gallery[safeIndex] ?? resolveTargetCoverImage(target);
    const basePath = `/an-sinh/${encodeURIComponent(slug)}`;
    const hasCoords = typeof target.latitude === "number" && typeof target.longitude === "number";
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
                                {TARGET_STATUS_LABELS[target.status]}
                            </Tag>
                        </div>
                        <div className="text-[15px] font-bold leading-snug text-slate-900">{target.name}</div>
                    </div>
                }
                open={open}
                onCancel={handleClose}
                width={600}
                styles={{
                    body: {
                        maxHeight: "68vh",
                        overflowY: "auto",
                        paddingTop: 8,
                        paddingBottom: 4
                    }
                }}
                footer={
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-2">
                            {hasCoords ? (
                                <Link href={`${basePath}/ban-do?targetId=${encodeURIComponent(target.id)}`} onClick={handleClose}>
                                    <Button size="middle" icon={<MapPinned size={14} />}>
                                        Xem trên bản đồ
                                    </Button>
                                </Link>
                            ) : null}
                            {mapsUrl ? (
                                <Button
                                    size="middle"
                                    icon={<Navigation size={14} />}
                                    href={mapsUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    Chỉ đường
                                </Button>
                            ) : null}
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Button size="middle" onClick={handleClose}>Đóng</Button>
                            {onSupportProgram ? (
                                <Button
                                    size="middle"
                                    type="primary"
                                    icon={<HandHeart size={14} />}
                                    onClick={() => {
                                        handleClose();
                                        onSupportProgram(target.programId);
                                    }}
                                >
                                    Đăng ký ủng hộ
                                </Button>
                            ) : (
                                <Link href={`${basePath}/ung-ho?programId=${encodeURIComponent(target.programId)}`} onClick={handleClose}>
                                    <Button size="middle" type="primary" icon={<HandHeart size={14} />}>
                                        Đăng ký ủng hộ
                                    </Button>
                                </Link>
                            )}
                        </div>
                    </div>
                }
            >
                <div className="space-y-3">
                    {/* Compact 2-column top section: Thumbnail on Left + Key Metadata on Right */}
                    <div className="grid gap-3 sm:grid-cols-[190px_1fr]">
                        <div className="space-y-1.5">
                            <button
                                type="button"
                                title="Bấm để phóng to ảnh"
                                onClick={() => setLightboxOpen(true)}
                                className="group relative block h-36 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
                            >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src={currentPhoto}
                                    alt={target.name}
                                    className="h-full w-full object-cover transition duration-200 group-hover:scale-105"
                                />
                                <span className="absolute inset-0 flex items-center justify-center bg-black/0 transition group-hover:bg-black/30">
                                    <ZoomIn size={18} className="text-white opacity-0 drop-shadow transition group-hover:opacity-100" />
                                </span>
                                <span className="absolute bottom-1.5 right-1.5 rounded bg-black/65 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                    {gallery.length > 1 ? `${safeIndex + 1}/${gallery.length}` : "Phóng to"}
                                </span>
                            </button>
                            {gallery.length > 1 ? (
                                <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                                    {gallery.map((url, index) => (
                                        <button
                                            key={`${url}-${index}`}
                                            type="button"
                                            onClick={() => setActivePhotoIndex(index)}
                                            className={`h-10 w-12 shrink-0 overflow-hidden rounded-md border-2 transition ${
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

                        <div className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-[13px]">
                            <div className="space-y-1.5">
                                {target.programTitle ? (
                                    <div>
                                        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                                            Chương trình vận động
                                        </span>
                                        <p className="mt-0.5 line-clamp-2 font-bold leading-snug text-[#0f5c6e]">
                                            {target.programTitle}
                                        </p>
                                    </div>
                                ) : null}

                                <div className="flex items-start gap-1.5 text-slate-700">
                                    <MapPin size={14} className="mt-0.5 shrink-0 text-red-600" />
                                    <span className="leading-snug">
                                        {[target.address, target.wardName].filter(Boolean).join(", ") || "TP. Cần Thơ"}
                                    </span>
                                </div>

                                {target.quantityLabel ? (
                                    <div className="text-slate-600">
                                        Quy mô: <strong className="text-slate-900">{target.quantityLabel}</strong>
                                    </div>
                                ) : null}
                            </div>

                            {target.estimatedBudget != null && target.estimatedBudget > 0 ? (
                                <div className="rounded-lg border border-teal-100 bg-white px-2.5 py-2">
                                    <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                                        <span className="text-slate-600">
                                            Kinh phí:{" "}
                                            <strong className="text-[#b91c1c]">
                                                {target.estimatedBudget.toLocaleString("vi-VN")} đ
                                            </strong>
                                        </span>
                                        <span className="text-slate-600">
                                            Đã đạt:{" "}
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
                        </div>
                    </div>

                    {target.description ? (
                        <div className="rounded-xl border border-slate-100 bg-white px-3 py-2">
                            <p className="mb-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                                Mô tả hiện trạng &amp; nhu cầu hỗ trợ
                            </p>
                            <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-slate-700">
                                {target.description}
                            </p>
                        </div>
                    ) : null}

                    {customEntries.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                            {customEntries.map(([key, value]) => (
                                <span
                                    key={key}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600"
                                >
                                    <span>{key}:</span>
                                    <strong className="text-slate-900">{value}</strong>
                                </span>
                            ))}
                        </div>
                    ) : null}
                </div>
            </Modal>

            {lightboxOpen ? (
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
                            {gallery.length > 1 ? (
                                <>
                                    <button
                                        type="button"
                                        aria-label="Ảnh trước"
                                        onClick={() => setActivePhotoIndex((prev) => (prev - 1 + gallery.length) % gallery.length)}
                                        className="absolute left-3 rounded-full bg-black/60 p-2.5 text-white hover:bg-black/80"
                                    >
                                        <ChevronLeft size={20} />
                                    </button>
                                    <button
                                        type="button"
                                        aria-label="Ảnh sau"
                                        onClick={() => setActivePhotoIndex((prev) => (prev + 1) % gallery.length)}
                                        className="absolute right-3 rounded-full bg-black/60 p-2.5 text-white hover:bg-black/80"
                                    >
                                        <ChevronRight size={20} />
                                    </button>
                                </>
                            ) : null}
                        </div>
                        {gallery.length > 1 ? (
                            <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
                                Ảnh {safeIndex + 1} / {gallery.length}
                            </span>
                        ) : null}
                    </div>
                </div>
            ) : null}
        </>
    );
}

