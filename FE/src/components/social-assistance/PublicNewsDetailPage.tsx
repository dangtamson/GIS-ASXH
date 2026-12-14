"use client";

import { endpoints } from "@/lib/endpoints";
import { publicApiGet } from "@/lib/public-api";
import type { SocialAssistanceProgramNews } from "@/types/social-assistance";
import { Alert, Breadcrumb, Button, Image, Result, Spin } from "antd";
import dayjs from "dayjs";
import {
    ArrowLeft,
    ArrowRight,
    Calendar,
    Camera,
    FolderHeart,
    HandHeart,
    MapPin,
    Newspaper,
    Pin
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { PublicAssistanceLayout } from "./SocialAssistanceLayout";

type NewsListResponse = { items: SocialAssistanceProgramNews[] };

export default function PublicNewsDetailPage({
    slug,
    newsId
}: {
    slug: string;
    newsId: string;
}) {
    const [allNews, setAllNews] = useState<SocialAssistanceProgramNews[]>([]);
    const [loadedKey, setLoadedKey] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const requestKey = `${slug}:${newsId}`;
    const loading = loadedKey !== requestKey;
    const basePath = `/an-sinh/${encodeURIComponent(slug)}`;

    useEffect(() => {
        let active = true;
        void publicApiGet<NewsListResponse>(endpoints.socialAssistance.publicProgramNews(slug))
            .then((res) => {
                if (!active) return;
                setAllNews(res.items ?? []);
                setError(null);
                setLoadedKey(requestKey);
            })
            .catch(() => {
                if (!active) return;
                setAllNews([]);
                setError("Không thể tải nội dung bài tin tức. Vui lòng thử lại sau.");
                setLoadedKey(requestKey);
            });
        return () => {
            active = false;
        };
    }, [requestKey, slug]);

    const news = useMemo(
        () => allNews.find((item) => item.id === newsId) ?? null,
        [allNews, newsId]
    );

    const relatedNews = useMemo(() => {
        if (!news) return [];
        const others = allNews.filter((item) => item.id !== news.id);
        const sameProgram = others.filter((item) => item.programId === news.programId);
        const otherPrograms = others.filter((item) => item.programId !== news.programId);
        return [...sameProgram, ...otherPrograms].slice(0, 4);
    }, [allNews, news]);

    const validPhotos = useMemo(
        () => (news?.photos ?? []).filter((photo) => Boolean(photo.previewUrl)),
        [news?.photos]
    );

    return (
        <PublicAssistanceLayout
            slug={slug}
            title={news?.title ?? "Chi tiết tin tức"}
            hidePageHeader
        >
            <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Breadcrumb
                        items={[
                            { title: <Link href={basePath}>Trang chủ</Link> },
                            { title: <Link href={`${basePath}/tin-tuc`}>Tin tức</Link> },
                            { title: news?.title ?? "Chi tiết" }
                        ]}
                    />
                    <Link
                        href={`${basePath}/tin-tuc`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 !bg-white px-3.5 py-2 text-xs font-semibold !text-slate-700 transition hover:border-orange-200 hover:!text-[#b93815]"
                    >
                        <ArrowLeft size={14} />
                        <span>Danh sách tin tức</span>
                    </Link>
                </div>

                {error ? <Alert type="error" showIcon message={error} className="!rounded-xl" /> : null}

                <Spin spinning={loading}>
                    {!loading && !news ? (
                        <section className="rounded-2xl border border-slate-200 bg-white p-8">
                            <Result
                                status="404"
                                title="Không tìm thấy bài tin tức"
                                subTitle="Bài tin này có thể đã được gỡ hoặc chưa được công khai."
                                extra={
                                    <Link href={`${basePath}/tin-tuc`}>
                                        <Button type="primary">Quay về danh sách tin tức</Button>
                                    </Link>
                                }
                            />
                        </section>
                    ) : news ? (
                        <div className="grid gap-6 lg:grid-cols-[minmax(0,2.2fr)_minmax(290px,1fr)] lg:items-start">
                            {/* Main Article */}
                            <article className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
                                <div className="h-1.5 w-full bg-gradient-to-r from-[#991b1b] via-[#c2410c] to-[#d97706]" aria-hidden="true" />
                                <div className="flex flex-col gap-6 p-5 sm:p-8">
                                    {/* Article Header */}
                                    <header className="flex flex-col gap-3.5 border-b border-slate-100 pb-5">
                                        <div className="flex flex-wrap items-center gap-2">
                                            {news.isPinned ? (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#b93815] to-[#d97706] px-3 py-0.5 text-xs font-bold text-white shadow-xs">
                                                    <Pin size={11} />
                                                    Tin nổi bật
                                                </span>
                                            ) : null}
                                            <span className="inline-flex items-center gap-1.5 rounded-lg bg-orange-50 px-2.5 py-1 text-xs font-semibold text-[#b93815] ring-1 ring-orange-200/80">
                                                <Calendar size={13} />
                                                {dayjs(news.publishedDate).format("DD/MM/YYYY")}
                                            </span>
                                            {news.locationText ? (
                                                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200/80">
                                                    <MapPin size={13} className="text-red-600" />
                                                    {news.locationText}
                                                </span>
                                            ) : null}
                                            {validPhotos.length > 0 ? (
                                                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200/80">
                                                    <Camera size={12} />
                                                    {validPhotos.length} hình ảnh
                                                </span>
                                            ) : null}
                                        </div>

                                        <h1 className="!m-0 text-2xl font-extrabold leading-snug tracking-tight text-slate-900 sm:text-3xl">
                                            {news.title}
                                        </h1>

                                        {news.summary ? (
                                            <div className="rounded-xl border-l-4 border-[#b93815] bg-orange-50/50 px-4 py-3 text-[15px] font-medium leading-7 text-slate-700">
                                                {news.summary}
                                            </div>
                                        ) : null}
                                    </header>

                                    {/* Article Body */}
                                    <div className="whitespace-pre-wrap text-[15px] leading-8 text-slate-800 sm:text-base sm:leading-8">
                                        {news.content}
                                    </div>

                                    {/* Unified Photo Gallery */}
                                    {validPhotos.length > 0 ? (
                                        <section className="flex flex-col gap-3.5 border-t border-slate-100 pt-5">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 sm:text-base">
                                                    <Camera size={17} className="text-[#b93815]" />
                                                    <span>Hình ảnh triển khai ({validPhotos.length} ảnh)</span>
                                                </div>
                                                <span className="text-xs text-slate-500">
                                                    Bấm vào từng ảnh để xem phóng to
                                                </span>
                                            </div>

                                            <Image.PreviewGroup>
                                                {validPhotos.length === 1 ? (
                                                    <div className="flex justify-center overflow-hidden rounded-2xl border border-slate-200/90 bg-slate-50/80 p-3">
                                                        <Image
                                                            src={validPhotos[0].previewUrl!}
                                                            alt={news.title}
                                                            className="!max-h-[420px] !w-auto max-w-full rounded-xl object-contain"
                                                        />
                                                    </div>
                                                ) : (
                                                    <div
                                                        className={`grid gap-3.5 ${
                                                            validPhotos.length === 2
                                                                ? "grid-cols-1 sm:grid-cols-2"
                                                                : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                                                        }`}
                                                    >
                                                        {validPhotos.map((photo, index) => (
                                                            <div
                                                                key={photo.uuid}
                                                                className="flex h-[220px] items-center justify-center overflow-hidden rounded-xl border border-slate-200/90 bg-slate-50/80 p-2 sm:h-[240px]"
                                                            >
                                                                <Image
                                                                    src={photo.previewUrl!}
                                                                    alt={`${news.title} - ảnh ${index + 1}`}
                                                                    className="!max-h-[204px] !w-auto max-w-full rounded-lg object-contain sm:!max-h-[224px]"
                                                                />
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </Image.PreviewGroup>
                                        </section>
                                    ) : null}
                                </div>
                            </article>

                            {/* Right Sidebar: Linked Program & Related News */}
                            <aside className="space-y-5 lg:sticky lg:top-24">
                                {news.programId ? (
                                    <section className="rounded-2xl border border-orange-200/80 bg-white p-5 shadow-xs">
                                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#b93815]">
                                            <FolderHeart size={15} />
                                            <span>Thuộc chương trình vận động</span>
                                        </div>
                                        <h2 className="mt-2 text-base font-bold leading-snug text-slate-900">
                                            {news.programTitle || "Chương trình vận động an sinh xã hội"}
                                        </h2>
                                        <div className="mt-4 flex flex-col gap-2.5">
                                            <Link
                                                href={`${basePath}/chuong-trinh/${encodeURIComponent(news.programId)}`}
                                                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-orange-200 !bg-orange-50 px-4 py-2.5 text-sm font-bold !text-[#9a2810] transition hover:!bg-orange-100"
                                            >
                                                <span>Xem chi tiết chương trình</span>
                                                <ArrowRight size={15} />
                                            </Link>
                                            <Link
                                                href={`${basePath}/ung-ho?programId=${encodeURIComponent(news.programId)}`}
                                                className="inline-flex w-full items-center justify-center gap-2 rounded-xl !bg-[#c81e1e] px-4 py-2.5 text-sm font-bold !text-white shadow-xs transition hover:!bg-[#a61818]"
                                            >
                                                <HandHeart size={15} />
                                                <span>Đăng ký ủng hộ chương trình</span>
                                            </Link>
                                        </div>
                                    </section>
                                ) : null}

                                <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                                    <div className="mb-3.5 flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                                            <Newspaper size={16} className="text-[#b93815]" />
                                            <span>Tin tức khác</span>
                                        </div>
                                        <Link
                                            href={`${basePath}/tin-tuc`}
                                            className="text-xs font-semibold !text-[#b93815] hover:underline"
                                        >
                                            Tất cả →
                                        </Link>
                                    </div>

                                    {relatedNews.length > 0 ? (
                                        <div className="divide-y divide-slate-100">
                                            {relatedNews.map((item) => (
                                                <Link
                                                    key={item.id}
                                                    href={`${basePath}/tin-tuc/${encodeURIComponent(item.id)}`}
                                                    className="group flex items-start gap-3 py-3 first:pt-0 last:pb-0"
                                                >
                                                    <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-orange-50">
                                                        {item.coverImageUrl ? (
                                                            // eslint-disable-next-line @next/next/no-img-element
                                                            <img
                                                                src={item.coverImageUrl}
                                                                alt={item.title}
                                                                className="h-full w-full object-cover transition group-hover:scale-105"
                                                            />
                                                        ) : (
                                                            <div className="grid h-full w-full place-items-center text-orange-300">
                                                                <Newspaper size={18} />
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <p className="m-0 line-clamp-2 text-xs font-bold leading-5 text-slate-800 transition-colors group-hover:text-[#b93815]">
                                                            {item.title}
                                                        </p>
                                                        <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-slate-500">
                                                            <Calendar size={11} />
                                                            {dayjs(item.publishedDate).format("DD/MM/YYYY")}
                                                        </span>
                                                    </div>
                                                </Link>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="m-0 text-xs text-slate-500">
                                            Chưa có bài tin tức khác.
                                        </p>
                                    )}
                                </section>
                            </aside>
                        </div>
                    ) : null}
                </Spin>
            </div>
        </PublicAssistanceLayout>
    );
}
