"use client";

import { endpoints } from "@/lib/endpoints";
import { publicApiGet } from "@/lib/public-api";
import type { SocialAssistanceProgram, SocialAssistanceProgramNews } from "@/types/social-assistance";
import { Alert, Button, Empty, Input, Pagination, Select, Spin } from "antd";
import dayjs from "dayjs";
import { ArrowRight, Calendar, Camera, MapPin, Newspaper, Pin, RotateCcw, Search } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PublicAssistanceLayout, PublicAssistanceToolbar } from "./SocialAssistanceLayout";

type NewsListResponse = { items: SocialAssistanceProgramNews[] };
type ProgramListResponse = { items: SocialAssistanceProgram[] };

export default function PublicNewsListPage({ slug }: { slug: string }) {
    const [newsList, setNewsList] = useState<SocialAssistanceProgramNews[]>([]);
    const [programs, setPrograms] = useState<SocialAssistanceProgram[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [search, setSearch] = useState("");
    const [programFilter, setProgramFilter] = useState<string>();
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(6);
    const listTopRef = useRef<HTMLDivElement | null>(null);
    const basePath = `/an-sinh/${encodeURIComponent(slug)}`;

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [newsRes, programRes] = await Promise.allSettled([
                publicApiGet<NewsListResponse>(endpoints.socialAssistance.publicProgramNews(slug)),
                publicApiGet<ProgramListResponse>(endpoints.socialAssistance.publicPrograms(slug))
            ]);
            if (newsRes.status === "fulfilled") {
                setNewsList(newsRes.value.items ?? []);
            } else {
                setError("Chưa thể tải danh sách tin tức triển khai. Vui lòng thử lại sau.");
            }
            if (programRes.status === "fulfilled") {
                setPrograms(programRes.value.items ?? []);
            }
        } finally {
            setLoading(false);
        }
    }, [slug]);

    useEffect(() => {
        void loadData();
    }, [loadData]);

    const visibleNews = useMemo(() => {
        const keyword = search.trim().toLocaleLowerCase("vi");
        return newsList.filter((item) => {
            if (programFilter && item.programId !== programFilter) return false;
            if (!keyword) return true;
            return `${item.title} ${item.summary ?? ""} ${item.content} ${item.locationText ?? ""} ${item.programTitle ?? ""}`
                .toLocaleLowerCase("vi")
                .includes(keyword);
        });
    }, [newsList, programFilter, search]);

    const totalPages = Math.max(1, Math.ceil(visibleNews.length / pageSize));
    const safeCurrentPage = Math.min(currentPage, totalPages);
    const paginatedNews = useMemo(() => {
        const start = (safeCurrentPage - 1) * pageSize;
        return visibleNews.slice(start, start + pageSize);
    }, [visibleNews, safeCurrentPage, pageSize]);

    return (
        <PublicAssistanceLayout
            slug={slug}
            title="Tin tức & Hình ảnh triển khai"
            subtitle="Cập nhật hoạt động thực tế, tiến độ thi công, lễ khởi công và trao tặng hỗ trợ từ các chương trình an sinh xã hội TP. Cần Thơ."
            badge="Ủy ban MTTQ Việt Nam TP. Cần Thơ"
        >
            <div className="space-y-6">
                {error ? <Alert type="warning" showIcon message={error} className="!rounded-xl" /> : null}

                <PublicAssistanceToolbar
                    title="Tìm kiếm tin tức"
                    subtitle="Lọc theo từ khóa tiêu đề, nội dung, địa điểm hoặc chương trình vận động liên quan"
                >
                    <Input
                        aria-label="Tìm tin tức"
                        allowClear
                        prefix={<Search size={15} className="text-slate-400" />}
                        placeholder="Nhập tiêu đề, nội dung hoặc địa điểm..."
                        value={search}
                        onChange={(event) => {
                            setSearch(event.target.value);
                            setCurrentPage(1);
                        }}
                    />
                    <Select
                        aria-label="Lọc theo chương trình vận động"
                        allowClear
                        showSearch
                        optionFilterProp="label"
                        placeholder="Tất cả chương trình vận động"
                        value={programFilter}
                        options={programs.map((program) => ({ value: program.id, label: program.title }))}
                        onChange={(value) => {
                            setProgramFilter(value);
                            setCurrentPage(1);
                        }}
                    />
                    {search || programFilter ? (
                        <Button
                            icon={<RotateCcw size={15} />}
                            onClick={() => {
                                setSearch("");
                                setProgramFilter(undefined);
                                setCurrentPage(1);
                            }}
                        >
                            Đặt lại
                        </Button>
                    ) : null}
                    <span className="self-center text-sm font-medium text-slate-500 lg:ml-auto">
                        {visibleNews.length} bài tin công khai
                    </span>
                </PublicAssistanceToolbar>

                <div ref={listTopRef} className="scroll-mt-24">
                    <Spin spinning={loading}>
                        {visibleNews.length > 0 ? (
                            <div className="space-y-5">
                                <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                                    {paginatedNews.map((news) => {
                                        const detailUrl = `${basePath}/tin-tuc/${encodeURIComponent(news.id)}`;
                                        const photoCount = (news.photos ?? []).filter((p) => Boolean(p.previewUrl)).length;
                                        return (
                                            <article
                                                key={news.id}
                                                className={`group flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                                                    news.isPinned
                                                        ? "border-amber-300/90 ring-1 ring-amber-200/50 hover:border-amber-400"
                                                        : "border-stone-200/90 hover:border-orange-200"
                                                }`}
                                            >
                                                <Link
                                                    href={detailUrl}
                                                    className="relative block h-48 w-full overflow-hidden bg-gradient-to-br from-orange-50 via-amber-50 to-rose-50"
                                                >
                                                    {news.coverImageUrl ? (
                                                        // eslint-disable-next-line @next/next/no-img-element
                                                        <img
                                                            src={news.coverImageUrl}
                                                            alt={news.title}
                                                            loading="lazy"
                                                            decoding="async"
                                                            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                                                        />
                                                    ) : (
                                                        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-orange-300">
                                                            <Newspaper size={36} />
                                                            <span className="text-xs font-medium text-orange-700/70">
                                                                Tin triển khai chương trình
                                                            </span>
                                                        </div>
                                                    )}
                                                    {news.isPinned ? (
                                                        <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#b93815] to-[#d97706] px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs">
                                                            <Pin size={10} />
                                                            Nổi bật
                                                        </span>
                                                    ) : null}
                                                    {photoCount > 0 ? (
                                                        <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-slate-900/75 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                                                            <Camera size={12} />
                                                            {photoCount} ảnh
                                                        </span>
                                                    ) : null}
                                                </Link>

                                                <div className="flex flex-1 flex-col p-5">
                                                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                                                        <span className="inline-flex items-center gap-1 font-semibold text-[#b93815]">
                                                            <Calendar size={12} />
                                                            {dayjs(news.publishedDate).format("DD/MM/YYYY")}
                                                        </span>
                                                        {news.locationText ? (
                                                            <span className="line-clamp-1 inline-flex items-center gap-1">
                                                                <MapPin size={12} className="shrink-0 text-red-600" />
                                                                {news.locationText}
                                                            </span>
                                                        ) : null}
                                                    </div>

                                                    <Link href={detailUrl} className="mt-2.5 block">
                                                        <h2 className="m-0 line-clamp-2 text-base font-bold leading-snug text-slate-900 transition-colors group-hover:text-[#b93815]">
                                                            {news.title}
                                                        </h2>
                                                    </Link>

                                                    <p className="mt-2 line-clamp-3 flex-1 text-sm leading-6 text-slate-600">
                                                        {news.summary || news.content}
                                                    </p>

                                                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-stone-100 pt-3.5">
                                                        {news.programTitle ? (
                                                            <Link
                                                                href={`${basePath}/chuong-trinh/${encodeURIComponent(news.programId)}`}
                                                                title={news.programTitle}
                                                                className="max-w-[65%] truncate rounded-md bg-cyan-50 px-2 py-0.5 text-[11px] font-semibold !text-cyan-800 ring-1 ring-cyan-200/80 transition hover:bg-cyan-100"
                                                            >
                                                                {news.programTitle}
                                                            </Link>
                                                        ) : (
                                                            <span />
                                                        )}
                                                        <Link
                                                            href={detailUrl}
                                                            className="inline-flex shrink-0 items-center gap-1 text-xs font-bold !text-[#b93815] hover:!text-[#93290e]"
                                                        >
                                                            <span>Đọc chi tiết</span>
                                                            <ArrowRight size={13} />
                                                        </Link>
                                                    </div>
                                                </div>
                                            </article>
                                        );
                                    })}
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/90 bg-white px-4 py-3 shadow-xs">
                                    <span className="text-xs font-medium text-slate-500">
                                        Hiển thị{" "}
                                        <strong className="text-slate-800">
                                            {(safeCurrentPage - 1) * pageSize + 1}–
                                            {Math.min(safeCurrentPage * pageSize, visibleNews.length)}
                                        </strong>{" "}
                                        trong tổng số <strong className="text-slate-800">{visibleNews.length}</strong> bài tin
                                    </span>
                                    <Pagination
                                        current={safeCurrentPage}
                                        pageSize={pageSize}
                                        total={visibleNews.length}
                                        showSizeChanger
                                        pageSizeOptions={["6", "12", "24"]}
                                        responsive
                                        onChange={(nextPage, nextSize) => {
                                            if (nextSize !== pageSize) {
                                                setPageSize(nextSize);
                                                setCurrentPage(1);
                                            } else {
                                                setCurrentPage(nextPage);
                                            }
                                            listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                                        }}
                                    />
                                </div>
                            </div>
                        ) : (
                            <div className="rounded-2xl border border-stone-200 bg-white py-14">
                                <Empty description="Hiện chưa có bài tin tức triển khai nào phù hợp" />
                            </div>
                        )}
                    </Spin>
                </div>
            </div>
        </PublicAssistanceLayout>
    );
}
