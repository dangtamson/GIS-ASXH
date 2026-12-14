"use client";

import type { SocialAssistanceProgramNews } from "@/types/social-assistance";
import { Button, Image, Modal, Tag } from "antd";
import dayjs from "dayjs";
import { ArrowRight, Calendar, Camera, MapPin, Newspaper, Pin } from "lucide-react";
import Link from "next/link";

type Props = {
    slug: string;
    news: SocialAssistanceProgramNews | null;
    onClose: () => void;
    hideProgramLink?: boolean;
};

export default function PublicProgramNewsDetailModal({
    slug,
    news,
    onClose,
    hideProgramLink = false
}: Props) {
    const basePath = `/an-sinh/${encodeURIComponent(slug)}`;
    const validPhotos = (news?.photos ?? []).filter((p) => Boolean(p.previewUrl));

    return (
        <Modal
            centered
            open={Boolean(news)}
            onCancel={onClose}
            width={780}
            title={
                <span className="inline-flex items-center gap-2 text-base font-bold text-slate-900">
                    <Newspaper size={18} className="text-[#b93815]" />
                    <span>Tin tức &amp; Hình ảnh triển khai</span>
                </span>
            }
            footer={
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {!hideProgramLink && news?.programId ? (
                        <Link
                            href={`${basePath}/chuong-trinh/${encodeURIComponent(news.programId)}`}
                            onClick={onClose}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold !text-[#b93815] hover:underline"
                        >
                            <span>Xem chi tiết chương trình vận động</span>
                            <ArrowRight size={13} />
                        </Link>
                    ) : (
                        <span />
                    )}
                    <Button onClick={onClose}>Đóng</Button>
                </div>
            }
        >
            {news ? (
                <div className="max-h-[72vh] space-y-4 overflow-y-auto pr-1 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                        {news.isPinned ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#b93815] to-[#d97706] px-2.5 py-0.5 text-[11px] font-bold text-white">
                                <Pin size={11} />
                                Nổi bật
                            </span>
                        ) : null}
                        <span className="inline-flex items-center gap-1 rounded-md bg-orange-50 px-2.5 py-0.5 text-xs font-semibold text-[#b93815] ring-1 ring-orange-200/80">
                            <Calendar size={12} />
                            {dayjs(news.publishedDate).format("DD/MM/YYYY")}
                        </span>
                        {news.locationText ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600">
                                <MapPin size={12} className="text-red-600" />
                                {news.locationText}
                            </span>
                        ) : null}
                        {news.programTitle ? (
                            <Tag color="cyan" className="!m-0 text-xs">
                                {news.programTitle}
                            </Tag>
                        ) : null}
                    </div>

                    <h2 className="m-0 text-lg font-extrabold leading-snug text-slate-900 sm:text-xl">
                        {news.title}
                    </h2>

                    {news.summary ? (
                        <p className="m-0 rounded-xl border border-orange-100 bg-orange-50/40 px-4 py-3 text-sm font-medium leading-6 text-slate-700">
                            {news.summary}
                        </p>
                    ) : null}

                    <div className="whitespace-pre-wrap text-sm leading-7 text-slate-700">
                        {news.content}
                    </div>

                    {validPhotos.length > 0 ? (
                        <div className="space-y-2.5 border-t border-slate-200 pt-4">
                            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                                <Camera size={16} className="text-[#b93815]" />
                                <span>Album hình ảnh triển khai ({validPhotos.length} ảnh — bấm vào ảnh để phóng to)</span>
                            </div>
                            <Image.PreviewGroup>
                                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                                    {validPhotos.map((photo) => (
                                        <div
                                            key={photo.uuid}
                                            className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                                        >
                                            <Image
                                                src={photo.previewUrl!}
                                                alt={photo.fileName}
                                                width="100%"
                                                height={150}
                                                className="!h-[150px] !w-full object-cover"
                                            />
                                        </div>
                                    ))}
                                </div>
                            </Image.PreviewGroup>
                        </div>
                    ) : null}
                </div>
            ) : null}
        </Modal>
    );
}
