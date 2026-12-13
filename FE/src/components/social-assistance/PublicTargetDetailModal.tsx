"use client";

import { resolveTargetCoverImage, TARGET_STATUS_COLORS, TARGET_STATUS_LABELS } from "@/lib/social-assistance-target-import";
import type { SocialAssistanceProgramTarget } from "@/types/social-assistance";
import { Button, Modal, Progress, Tag } from "antd";
import { HandHeart, MapPin, MapPinned, Navigation } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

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

    const gallery = useMemo(() => {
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

    if (!target) return null;

    const currentPhoto = gallery[activePhotoIndex] ?? gallery[0] ?? resolveTargetCoverImage(target);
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

    return (
        <Modal
            title={
                <div className="pr-6">
                    <div className="mb-1 flex flex-wrap items-center gap-1.5">
                        <Tag color="cyan" className="!m-0">{target.targetType}</Tag>
                        <Tag color={TARGET_STATUS_COLORS[target.status]} className="!m-0">
                            {TARGET_STATUS_LABELS[target.status]}
                        </Tag>
                    </div>
                    <div className="text-base font-bold text-slate-900">{target.name}</div>
                </div>
            }
            open={open}
            onCancel={() => {
                setActivePhotoIndex(0);
                onClose();
            }}
            width={680}
            footer={
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-2">
                        {hasCoords ? (
                            <Link href={`${basePath}/ban-do?targetId=${encodeURIComponent(target.id)}`} onClick={onClose}>
                                <Button icon={<MapPinned size={15} />}>
                                    Xem trên bản đồ
                                </Button>
                            </Link>
                        ) : null}
                        {mapsUrl ? (
                            <Button
                                icon={<Navigation size={15} />}
                                href={mapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                Chỉ đường
                            </Button>
                        ) : null}
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button onClick={onClose}>Đóng</Button>
                        {onSupportProgram ? (
                            <Button
                                type="primary"
                                icon={<HandHeart size={15} />}
                                onClick={() => {
                                    onClose();
                                    onSupportProgram(target.programId);
                                }}
                            >
                                Đăng ký ủng hộ
                            </Button>
                        ) : (
                            <Link href={`${basePath}/ung-ho?programId=${encodeURIComponent(target.programId)}`}>
                                <Button type="primary" icon={<HandHeart size={15} />}>
                                    Đăng ký ủng hộ
                                </Button>
                            </Link>
                        )}
                    </div>
                </div>
            }
        >
            <div className="space-y-4">
                {currentPhoto ? (
                    <div className="space-y-2">
                        <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={currentPhoto}
                                alt={target.name}
                                className="max-h-72 w-full object-cover"
                            />
                        </div>
                        {gallery.length > 1 ? (
                            <div className="flex gap-2 overflow-x-auto pb-1">
                                {gallery.map((url, index) => (
                                    <button
                                        key={`${url}-${index}`}
                                        type="button"
                                        onClick={() => setActivePhotoIndex(index)}
                                        className={`h-14 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                                            index === activePhotoIndex ? "border-[#0f5c6e]" : "border-transparent opacity-75 hover:opacity-100"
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

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm space-y-2">
                    {target.programTitle ? (
                        <div>
                            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                Thuộc chương trình vận động
                            </span>
                            <p className="mt-0.5 font-bold text-[#0f5c6e]">{target.programTitle}</p>
                        </div>
                    ) : null}

                    <div className="flex items-start gap-2 text-slate-700">
                        <MapPin size={15} className="mt-0.5 shrink-0 text-red-600" />
                        <div>
                            <span className="font-medium">
                                {[target.address, target.wardName].filter(Boolean).join(", ") || "TP. Cần Thơ"}
                            </span>
                            {hasCoords ? (
                                <span className="ml-2 font-mono text-xs text-slate-500">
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
                    <div className="rounded-xl border border-teal-100 bg-teal-50/40 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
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
                                className="!mb-0 !mt-2"
                                size="small"
                            />
                        ) : null}
                    </div>
                ) : null}

                {target.description ? (
                    <div>
                        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Mô tả hiện trạng &amp; nhu cầu hỗ trợ
                        </p>
                        <p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">
                            {target.description}
                        </p>
                    </div>
                ) : null}

                {customEntries.length > 0 ? (
                    <div>
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Thông số chi tiết
                        </p>
                        <dl className="grid gap-2 sm:grid-cols-2">
                            {customEntries.map(([key, value]) => (
                                <div key={key} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
                                    <dt className="text-xs text-slate-500">{key}</dt>
                                    <dd className="mt-0.5 font-semibold text-slate-900">{value}</dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                ) : null}
            </div>
        </Modal>
    );
}
