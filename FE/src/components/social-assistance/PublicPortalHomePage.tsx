"use client";

import { endpoints } from "@/lib/endpoints";
import { publicApiGet } from "@/lib/public-api";
import { getSocialAssistanceCategoryLabel } from "@/lib/social-assistance-utils";
import {
    normalizeVietnameseLookupKey,
    resolveTargetCoverImage,
    TARGET_STATUS_COLORS,
    TARGET_STATUS_LABELS
} from "@/lib/social-assistance-target-import";
import type {
    PublicPortalOverviewResponse,
    SocialAssistanceDispatch,
    SocialAssistanceProgram,
    SocialAssistanceProgramNews,
    SocialAssistanceProgramTarget
} from "@/types/social-assistance";
import { Alert, Button, Empty, Modal, Spin, Tag } from "antd";
import dayjs from "dayjs";
import {
    ArrowRight,
    Calendar,
    Camera,
    Download,
    Eye,
    FileText,
    FolderHeart,
    HandHeart,
    HeartHandshake,
    Landmark,
    MapPin,
    MapPinned,
    Maximize2,
    Newspaper,
    Paperclip,
    Pin,
    Star
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PublicAssistanceLayout } from "./SocialAssistanceLayout";
import type { PublicDispatchPreviewTarget } from "./PublicDispatchPdfPreviewModal";
import type { SocialAssistanceProgramDocument } from "@/types/social-assistance";

const HomeOverviewMap = dynamic(() => import("./HomeOverviewMap"), { ssr: false });
const PoorFundTransferCard = dynamic(() => import("./PoorFundTransferCard"), { ssr: false });
const PublicTargetDetailModal = dynamic(() => import("./PublicTargetDetailModal"), { ssr: false });
const PublicDispatchPdfPreviewModal = dynamic(() => import("./PublicDispatchPdfPreviewModal"), { ssr: false });

const isPreviewableDispatchFile = (file?: Pick<SocialAssistanceProgramDocument, "fileName" | "mimeType"> | null): boolean => {
    if (!file) return false;
    const mime = (file.mimeType ?? "").toLowerCase();
    if (mime.includes("pdf") || mime.startsWith("image/")) return true;
    return /\.(pdf|png|jpe?g|webp|gif)$/i.test(file.fileName);
};

const formatDispatchFileSize = (bytes?: number | null): string => {
    if (!bytes || bytes <= 0) return "";
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

type ListResponse<T> = { items: T[] };

const HERO_BANNER_SLIDES = [
    {
        id: "cantho-bridge",
        srcMobile: "/images/cantho/cantho-banner-800.webp",
        srcDesktop: "/images/cantho/cantho-banner-1600.webp",
        alt: "Hoàng hôn Cầu Cần Thơ bắc qua Sông Hậu",
        caption: "Cầu Cần Thơ · Sông Hậu",
        objectPosition: "object-[50%_42%]"
    },
    {
        id: "tran-hoang-na",
        srcMobile: "/images/cantho/cantho-banner-2-800.webp",
        srcDesktop: "/images/cantho/cantho-banner-2-1600.webp",
        alt: "Cầu Trần Hoàng Na bắc qua Sông Cần Thơ",
        caption: "Cầu Trần Hoàng Na · Sông Cần Thơ",
        objectPosition: "object-[50%_55%]"
    },
    {
        id: "ben-ninh-kieu",
        srcMobile: "/images/cantho/cantho-banner-3-800.webp",
        srcDesktop: "/images/cantho/cantho-banner-3-1600.webp",
        alt: "Toàn cảnh Bến Ninh Kiều và Du thuyền Cần Thơ bên Sông Cần Thơ",
        caption: "Bến Ninh Kiều · Du thuyền Cần Thơ",
        objectPosition: "object-[50%_58%]"
    },
    {
        id: "cho-noi-cai-rang",
        srcMobile: "/images/cantho/cantho-banner-4-800.webp",
        srcDesktop: "/images/cantho/cantho-banner-4-1600.webp",
        alt: "Toàn cảnh Chợ nổi Cái Răng trên Sông Cần Thơ",
        caption: "Chợ nổi Cái Răng · TP. Cần Thơ",
        objectPosition: "object-[50%_58%]"
    }
] as const;

const HERO_TRANSITION_MS = 1200;

export default function PublicPortalHomePage({ slug }: { slug: string }) {
    const [programs, setPrograms] = useState<SocialAssistanceProgram[]>([]);
    const [dispatches, setDispatches] = useState<SocialAssistanceDispatch[]>([]);
    const [programNews, setProgramNews] = useState<SocialAssistanceProgramNews[]>([]);
    const [targets, setTargets] = useState<SocialAssistanceProgramTarget[]>([]);
    const [overview, setOverview] = useState<PublicPortalOverviewResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [openingFileId, setOpeningFileId] = useState<string | null>(null);
    const [previewDispatchFile, setPreviewDispatchFile] = useState<PublicDispatchPreviewTarget | null>(null);
    const [detailTarget, setDetailTarget] = useState<SocialAssistanceProgramTarget | null>(null);
    const [fundModalOpen, setFundModalOpen] = useState(false);

    const basePath = `/an-sinh/${encodeURIComponent(slug)}`;

    const loadInitial = useCallback(async () => {
        setLoading(true);
        setLoadError(null);
        try {
            const [programsRes, overviewRes, dispatchesRes, targetsRes, newsRes] = await Promise.allSettled([
                publicApiGet<ListResponse<SocialAssistanceProgram>>(endpoints.socialAssistance.publicPrograms(slug)),
                publicApiGet<PublicPortalOverviewResponse>(endpoints.socialAssistance.publicOverview(slug)),
                publicApiGet<ListResponse<SocialAssistanceDispatch>>(endpoints.socialAssistance.publicDispatches(slug)),
                publicApiGet<{ items: SocialAssistanceProgramTarget[] }>(
                    endpoints.socialAssistance.publicTargets(slug)
                ),
                publicApiGet<ListResponse<SocialAssistanceProgramNews>>(
                    endpoints.socialAssistance.publicProgramNews(slug)
                )
            ]);
            if (programsRes.status === "fulfilled") setPrograms(programsRes.value.items ?? []);
            if (overviewRes.status === "fulfilled") setOverview(overviewRes.value);
            if (dispatchesRes.status === "fulfilled") setDispatches(dispatchesRes.value.items ?? []);
            if (targetsRes.status === "fulfilled") setTargets(targetsRes.value.items ?? []);
            if (newsRes.status === "fulfilled") setProgramNews(newsRes.value.items ?? []);
            if (programsRes.status === "rejected" && overviewRes.status === "rejected") {
                setLoadError("Cổng thông tin hiện chưa mở hoặc không kết nối được. Vui lòng thử lại sau.");
            }
        } finally {
            setLoading(false);
        }
    }, [slug]);

    useEffect(() => {
        void loadInitial();
    }, [loadInitial]);

    const openDispatchFile = async (dispatchId: string, fileId: string) => {
        setOpeningFileId(fileId);
        try {
            const response = await publicApiGet<{ downloadUrl?: string }>(
                endpoints.socialAssistance.publicDispatchFileDownload(slug, dispatchId, fileId)
            );
            if (response.downloadUrl) {
                window.open(response.downloadUrl, "_blank", "noopener,noreferrer");
            }
        } catch {
            // ignore silently
        } finally {
            setOpeningFileId(null);
        }
    };

    const layerCounts = useMemo(() => {
        let bridges = 0;
        let houses = 0;
        let requests = 0;
        let others = 0;
        for (const t of targets) {
            const norm = normalizeVietnameseLookupKey(t.targetType);
            if (t.sourceKind === "REQUEST" || norm.includes("yeu cau")) requests += 1;
            else if (norm.includes("cau") || norm.includes("bridge")) bridges += 1;
            else if (norm.includes("nha") || norm.includes("house")) houses += 1;
            else others += 1;
        }
        return { bridges, houses, requests, others, total: targets.length };
    }, [targets]);

    const mapSectionRef = useRef<HTMLElement | null>(null);
    const [mapReady, setMapReady] = useState(false);

    useEffect(() => {
        if (mapReady) return;
        const el = mapSectionRef.current;
        if (!el || typeof IntersectionObserver === "undefined") {
            const fallbackTimer = window.setTimeout(() => setMapReady(true), 600);
            return () => window.clearTimeout(fallbackTimer);
        }
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    setMapReady(true);
                    observer.disconnect();
                }
            },
            { rootMargin: "220px" }
        );
        observer.observe(el);
        const idleTimer = window.setTimeout(() => setMapReady(true), 1600);
        return () => {
            observer.disconnect();
            window.clearTimeout(idleTimer);
        };
    }, [mapReady]);

    return (
        <PublicAssistanceLayout slug={slug} title="Bản đồ An sinh Xã hội số TP. Cần Thơ" hidePageHeader>
            <div className="space-y-7">
                {loadError ? <Alert type="warning" showIcon message={loadError} className="!rounded-xl" /> : null}

                {/* Can Tho City Hero Banner + Elevated 2-Way Support Action Cards */}
                <section aria-label="Banner Thành phố Cần Thơ và Kết nối hỗ trợ hai chiều" className="relative isolate">
                    <CanThoHeroBanner basePath={basePath} />

                    {/* 3 Elevated Action Cards (replacing old KPI cards directly below banner) */}
                    <div
                        aria-label="Kết nối nguồn lực an sinh hai chiều"
                        className="relative z-20 mx-3 -mt-10 grid grid-cols-1 gap-3.5 isolate [transform:translateZ(0)] sm:mx-6 md:grid-cols-3"
                    >
                        <Link
                            href={`${basePath}/dang-ky?source=WEBSITE`}
                            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border-2 border-rose-200/90 !bg-white p-5 shadow-md shadow-orange-950/10 transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-1 hover:border-[#b91c1c] hover:shadow-lg hover:shadow-rose-900/15"
                        >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src="/images/cantho/trong-dong.webp"
                                alt=""
                                aria-hidden="true"
                                width={208}
                                height={208}
                                loading="lazy"
                                decoding="async"
                                className="pointer-events-none absolute -right-14 -top-14 h-48 w-48 select-none object-contain opacity-[0.26] sm:-right-16 sm:-top-16 sm:h-52 sm:w-52"
                            />
                            <div className="relative z-10 space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#c81e1e] to-[#991b1b] text-white shadow-md shadow-red-900/20">
                                        <HeartHandshake size={23} />
                                    </span>
                                    <span className="rounded-full bg-rose-50/95 px-2.5 py-1 text-[11px] font-bold text-[#b91c1c] ring-1 ring-rose-200/80">
                                        Dành cho người dân
                                    </span>
                                </div>
                                <div>
                                    <strong className="block text-base font-extrabold text-slate-900 group-hover:text-[#b91c1c]">
                                        Đề nghị hỗ trợ khó khăn
                                    </strong>
                                    <p className="mt-1 text-xs leading-5 text-slate-600">
                                        Gửi yêu cầu khảo sát, trợ giúp khẩn cấp trực tuyến đến Ủy ban MTTQ xã/phường.
                                    </p>
                                </div>
                            </div>
                            <div className="relative z-10 mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#b91c1c] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition group-hover:bg-[#991b1b]">
                                <span>Gửi đề nghị hỗ trợ</span>
                                <ArrowRight size={16} className="transition group-hover:translate-x-0.5" />
                            </div>
                        </Link>

                        <Link
                            href={`${basePath}/ung-ho`}
                            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border-2 border-orange-200/90 !bg-white p-5 shadow-md shadow-orange-950/10 transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-1 hover:border-[#b93815] hover:shadow-lg hover:shadow-orange-900/15"
                        >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src="/images/cantho/trong-dong.webp"
                                alt=""
                                aria-hidden="true"
                                width={208}
                                height={208}
                                loading="lazy"
                                decoding="async"
                                className="pointer-events-none absolute -right-14 -top-14 h-48 w-48 select-none object-contain opacity-[0.26] sm:-right-16 sm:-top-16 sm:h-52 sm:w-52"
                            />
                            <div className="relative z-10 space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#c2410c] to-[#9a2810] text-white shadow-md shadow-orange-900/20">
                                        <HandHeart size={23} />
                                    </span>
                                    <span className="rounded-full bg-orange-50/95 px-2.5 py-1 text-[11px] font-bold text-[#b93815] ring-1 ring-orange-200/80">
                                        Doanh nghiệp &amp; MTQ
                                    </span>
                                </div>
                                <div>
                                    <strong className="block text-base font-extrabold text-slate-900 group-hover:text-[#b93815]">
                                        Đăng ký ủng hộ chương trình
                                    </strong>
                                    <p className="mt-1 text-xs leading-5 text-slate-600">
                                        Đăng ký ủng hộ tiền mặt hoặc hiện vật đồng hành trực tiếp theo từng chương trình vận động.
                                    </p>
                                </div>
                            </div>
                            <div className="relative z-10 mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#b93815] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition group-hover:bg-[#93290e]">
                                <span>Đăng ký ủng hộ ngay</span>
                                <ArrowRight size={16} className="transition group-hover:translate-x-0.5" />
                            </div>
                        </Link>

                        <button
                            type="button"
                            onClick={() => setFundModalOpen(true)}
                            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border-2 border-amber-200/90 !bg-white p-5 text-left shadow-md shadow-orange-950/10 transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-1 hover:border-[#b45309] hover:shadow-lg hover:shadow-amber-900/15"
                        >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src="/images/cantho/trong-dong.webp"
                                alt=""
                                aria-hidden="true"
                                width={208}
                                height={208}
                                loading="lazy"
                                decoding="async"
                                className="pointer-events-none absolute -right-14 -top-14 h-48 w-48 select-none object-contain opacity-[0.26] sm:-right-16 sm:-top-16 sm:h-52 sm:w-52"
                            />
                            <div className="relative z-10 space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#c96a12] to-[#92400e] text-white shadow-md shadow-amber-900/20">
                                        <Landmark size={23} />
                                    </span>
                                    <span className="rounded-full bg-amber-50/95 px-2.5 py-1 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200/80">
                                        Chuyển khoản trực tiếp
                                    </span>
                                </div>
                                <div>
                                    <strong className="block text-base font-extrabold text-slate-900 group-hover:text-[#b45309]">
                                        Ủng hộ Quỹ &ldquo;Vì người nghèo&rdquo;
                                    </strong>
                                    <p className="mt-1 text-xs leading-5 text-slate-600">
                                        Xem số tài khoản chính thức &amp; quét mã QR của Ủy ban MTTQ Việt Nam TP. Cần Thơ.
                                    </p>
                                </div>
                            </div>
                            <div className="relative z-10 mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#b45309] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition group-hover:bg-[#92400e]">
                                <span>Xem STK &amp; Mã QR</span>
                                <ArrowRight size={16} className="transition group-hover:translate-x-0.5" />
                            </div>
                        </button>
                    </div>
                </section>

                {/* Live Overview Map Section (replaces static GIS promo banner) */}
                <section
                    ref={mapSectionRef}
                    aria-label="Bản đồ tổng quan An sinh TP. Cần Thơ"
                    className="overflow-hidden rounded-2xl border border-orange-200/80 bg-white shadow-sm"
                >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-orange-100 bg-gradient-to-r from-[#fff8f4] via-white to-[#fffbeb] px-4 py-3.5 sm:px-6">
                        <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-orange-50 text-[#b93815] ring-1 ring-orange-200/80">
                                    <MapPinned size={17} />
                                </span>
                                <h2 className="!m-0 text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
                                    Bản đồ tổng quan An sinh TP. Cần Thơ
                                </h2>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-0.5 text-sky-800 ring-1 ring-sky-200/80">
                                    <span className="h-2 w-2 rounded-full bg-sky-500" />
                                    Cầu: {layerCounts.bridges}
                                </span>
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-amber-800 ring-1 ring-amber-200/80">
                                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                                    Nhà ở: {layerCounts.houses}
                                </span>
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-rose-800 ring-1 ring-rose-200/80">
                                    <span className="h-2 w-2 rounded-full bg-rose-500" />
                                    Yêu cầu hỗ trợ: {layerCounts.requests}
                                </span>
                                {layerCounts.others > 0 ? (
                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-2.5 py-0.5 text-orange-800 ring-1 ring-orange-200/80">
                                        <span className="h-2 w-2 rounded-full bg-orange-500" />
                                        Khác: {layerCounts.others}
                                    </span>
                                ) : null}
                                <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-600">
                                    103 xã, phường
                                </span>
                            </div>
                        </div>

                        <Link
                            href={`${basePath}/ban-do`}
                            className="inline-flex shrink-0 items-center gap-2 rounded-xl !bg-[#b93815] px-4 py-2.5 text-sm font-bold !text-white shadow-xs transition hover:!bg-[#93290e]"
                        >
                            <Maximize2 size={15} />
                            <span>Xem chi tiết bản đồ</span>
                            <ArrowRight size={15} />
                        </Link>
                    </div>

                    <div className="relative">
                        {mapReady ? (
                            <HomeOverviewMap
                                slug={slug}
                                targets={targets}
                                wardSummaries={overview?.wardSummaries}
                                heightClassName="h-[340px] sm:h-[400px] lg:h-[440px]"
                            />
                        ) : (
                            <div className="flex h-[340px] w-full flex-col items-center justify-center gap-2 bg-slate-50 text-slate-500 sm:h-[400px] lg:h-[440px]">
                                <Spin />
                                <span className="text-xs font-medium">Đang tải bản đồ tổng quan TP. Cần Thơ...</span>
                            </div>
                        )}
                        <Link
                            href={`${basePath}/ban-do`}
                            className="absolute bottom-3 left-3 z-[450] inline-flex items-center gap-1.5 rounded-xl border border-orange-200 !bg-white/95 px-3.5 py-2 text-xs font-bold !text-[#93290e] shadow-md backdrop-blur-xs transition hover:!bg-orange-50 hover:!text-[#b93815]"
                        >
                            <Maximize2 size={13} />
                            <span>Mở bản đồ chi tiết &amp; bộ lọc</span>
                            <ArrowRight size={13} />
                        </Link>
                    </div>
                </section>

                {/* Quick Section Navigator + 4 Visually Distinct Homepage Sections */}
                <Spin spinning={loading}>
                    <div className="space-y-6 sm:space-y-7">
                        {/* Quick Jump Strip: helps visitors scan & jump between the 4 distinct modules immediately */}
                        <nav
                            aria-label="Điều hướng nhanh các mục nội dung"
                            className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                        >
                            <a
                                href="#muc-chuong-trinh"
                                className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-orange-200/90 !bg-white px-3.5 py-2 text-xs font-bold !text-[#9a2810] shadow-2xs transition hover:border-[#b93815] hover:!bg-orange-50 sm:text-sm"
                            >
                                <span className="h-2.5 w-2.5 rounded-full bg-[#b93815]" />
                                <FolderHeart size={15} className="text-[#b93815]" />
                                <span>Chương trình</span>
                                <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-extrabold text-[#9a2810]">
                                    {programs.length}
                                </span>
                            </a>
                            {targets.length > 0 ? (
                                <a
                                    href="#muc-doi-tuong"
                                    className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-rose-200/90 !bg-white px-3.5 py-2 text-xs font-bold !text-[#9f1239] shadow-2xs transition hover:border-[#be123c] hover:!bg-rose-50 sm:text-sm"
                                >
                                    <span className="h-2.5 w-2.5 rounded-full bg-[#be123c]" />
                                    <MapPin size={15} className="text-[#be123c]" />
                                    <span>Đối tượng hỗ trợ</span>
                                    <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-extrabold text-[#9f1239]">
                                        {targets.length}
                                    </span>
                                </a>
                            ) : null}
                            <a
                                href="#muc-tin-tuc"
                                className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-amber-200/90 !bg-white px-3.5 py-2 text-xs font-bold !text-[#92400e] shadow-2xs transition hover:border-[#b45309] hover:!bg-amber-50 sm:text-sm"
                            >
                                <span className="h-2.5 w-2.5 rounded-full bg-[#b45309]" />
                                <Newspaper size={15} className="text-[#b45309]" />
                                <span>Tin tức</span>
                                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-extrabold text-[#92400e]">
                                    {programNews.length}
                                </span>
                            </a>
                            <a
                                href="#muc-cong-van"
                                className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-teal-200/90 !bg-white px-3.5 py-2 text-xs font-bold !text-[#115e59] shadow-2xs transition hover:border-[#0f766e] hover:!bg-teal-50 sm:text-sm"
                            >
                                <span className="h-2.5 w-2.5 rounded-full bg-[#0f766e]" />
                                <FileText size={15} className="text-[#0f766e]" />
                                <span>Công văn hỗ trợ</span>
                                <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[11px] font-extrabold text-[#115e59]">
                                    {dispatches.length}
                                </span>
                            </a>
                        </nav>

                        {/* 1. Chương trình vận động đang triển khai — Identity: MTTQ Red-Orange */}
                        <section
                            id="muc-chuong-trinh"
                            aria-label="Chương trình vận động đang triển khai"
                            className="scroll-mt-24 space-y-4 rounded-2xl border border-orange-200/80 bg-white p-4 shadow-xs sm:p-6"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-orange-100 pb-4">
                                <div className="flex items-start gap-3">
                                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#b93815] to-[#d97706] text-white shadow-sm shadow-orange-900/15 sm:h-11 sm:w-11">
                                        <FolderHeart size={20} />
                                    </span>
                                    <div>
                                        <span className="inline-block text-[10.5px] font-bold uppercase tracking-wider text-[#b93815]">
                                            01 · Chiến dịch &amp; Chương trình vận động
                                        </span>
                                        <h2 className="!m-0 text-lg font-extrabold text-slate-900 sm:text-xl">
                                            Chương trình vận động đang triển khai
                                        </h2>
                                        <p className="!m-0 mt-0.5 text-xs text-slate-500 sm:text-sm">
                                            Các nhu cầu hỗ trợ và chương trình vận động công khai — xem chi tiết và đăng ký ủng hộ ngay.
                                        </p>
                                    </div>
                                </div>
                                <Link
                                    href={`${basePath}/chuong-trinh`}
                                    className="inline-flex items-center gap-1.5 rounded-xl !bg-orange-50 px-3.5 py-2 text-xs font-bold !text-[#b93815] ring-1 ring-orange-200/80 transition hover:!bg-orange-100 sm:text-sm"
                                >
                                    <span>Xem tất cả ({programs.length})</span>
                                    <ArrowRight size={15} />
                                </Link>
                            </div>
                            {programs.length > 0 ? (
                                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                                    {[...programs]
                                        .sort((a, b) => Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured)))
                                        .slice(0, 6)
                                        .map((program) => {
                                            const count = targets.filter((t) => t.programId === program.id).length;
                                            const featured = Boolean(program.isFeatured);
                                            return (
                                                <article
                                                    key={program.id}
                                                    className={`group flex flex-col overflow-hidden rounded-2xl border shadow-xs transition hover:-translate-y-0.5 hover:shadow-md ${
                                                        featured
                                                            ? "border-amber-300/90 bg-gradient-to-b from-amber-50/40 via-white to-white ring-1 ring-amber-200/60 hover:border-amber-400"
                                                            : "border-orange-100/90 bg-[#fffdfb] hover:border-orange-300"
                                                    }`}
                                                >
                                                    <div
                                                        className={`w-full bg-gradient-to-r from-[#991b1b] via-[#c2410c] to-[#d97706] ${
                                                            featured ? "h-1.5" : "h-1"
                                                        }`}
                                                        aria-hidden="true"
                                                    />
                                                    <div className="flex flex-1 flex-col p-5">
                                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                                            <div className="flex flex-wrap items-center gap-1.5">
                                                                {featured ? (
                                                                    <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#b93815] to-[#d97706] px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs">
                                                                        <Star size={11} className="fill-amber-200 text-amber-200" />
                                                                        Nổi bật
                                                                    </span>
                                                                ) : null}
                                                                <Tag color="volcano" className="!m-0 !rounded-full !font-semibold !text-[#9a280a]">
                                                                    {getSocialAssistanceCategoryLabel(program.category)}
                                                                </Tag>
                                                            </div>
                                                            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                                                                <Calendar size={13} />
                                                                {dayjs(program.startDate).format("DD/MM/YYYY")} – {dayjs(program.endDate).format("DD/MM/YYYY")}
                                                            </span>
                                                        </div>
                                                        <h3 className="mt-3 line-clamp-2 text-base font-bold text-slate-900 group-hover:text-[#b93815]">
                                                            {program.title}
                                                        </h3>
                                                        {count > 0 ? (
                                                            <div className="mt-2">
                                                                <span className="inline-flex items-center gap-1 rounded-md bg-orange-50 px-2 py-0.5 text-xs font-semibold text-[#b93815]">
                                                                    <MapPin size={12} />
                                                                    {count} đối tượng cần hỗ trợ trên bản đồ
                                                                </span>
                                                            </div>
                                                        ) : null}
                                                        <p className="mt-2 line-clamp-3 flex-1 text-sm leading-6 text-slate-600">
                                                            {program.publicDescription}
                                                        </p>
                                                        <div className="mt-4 flex items-center justify-between gap-2 border-t border-orange-100/80 pt-3.5">
                                                            <Link href={`${basePath}/chuong-trinh/${encodeURIComponent(program.id)}`} className="text-sm font-semibold !text-[#b93815] hover:underline">
                                                                Xem chi tiết &amp; văn bản
                                                            </Link>
                                                            <Link
                                                                href={`${basePath}/ung-ho?programId=${encodeURIComponent(program.id)}`}
                                                                className="inline-flex items-center gap-1 rounded-lg bg-orange-50 px-3 py-1.5 text-xs font-bold !text-[#b93815] ring-1 ring-orange-200/80 hover:bg-orange-100"
                                                            >
                                                                <HandHeart size={14} />
                                                                <span>Ủng hộ ngay</span>
                                                            </Link>
                                                        </div>
                                                    </div>
                                                </article>
                                            );
                                        })}
                                </div>
                            ) : (
                                <div className="rounded-xl border border-slate-200 bg-slate-50/40 py-10">
                                    <Empty description="Chưa có chương trình vận động đang công khai" />
                                </div>
                            )}
                        </section>

                        {/* 2. Đối tượng cần hỗ trợ nổi bật — Identity: Soft Rose Band */}
                        {targets.length > 0 ? (
                            <section
                                id="muc-doi-tuong"
                                aria-label="Đối tượng cần hỗ trợ nổi bật"
                                className="scroll-mt-24 space-y-4 rounded-2xl border border-rose-200/85 bg-gradient-to-br from-rose-50/75 via-white to-orange-50/35 p-4 shadow-xs sm:p-6"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rose-200/70 pb-4">
                                    <div className="flex items-start gap-3">
                                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#be123c] to-[#e11d48] text-white shadow-sm shadow-rose-900/15 sm:h-11 sm:w-11">
                                            <MapPin size={20} />
                                        </span>
                                        <div>
                                            <span className="inline-block text-[10.5px] font-bold uppercase tracking-wider text-[#be123c]">
                                                02 · Điểm &amp; Hoàn cảnh cần trợ giúp trực tiếp
                                            </span>
                                            <h2 className="!m-0 text-lg font-extrabold text-slate-900 sm:text-xl">
                                                Đối tượng cần hỗ trợ nổi bật
                                            </h2>
                                            <p className="!m-0 mt-0.5 text-xs text-slate-600 sm:text-sm">
                                                Các công trình cầu dân sinh, nhà ở, điểm cần trợ giúp cụ thể kèm hình ảnh và tọa độ trên bản đồ.
                                            </p>
                                        </div>
                                    </div>
                                    <Link
                                        href={`${basePath}/ban-do`}
                                        className="inline-flex items-center gap-1.5 rounded-xl !bg-white px-3.5 py-2 text-xs font-bold !text-[#be123c] ring-1 ring-rose-200 transition hover:!bg-rose-50 sm:text-sm"
                                    >
                                        <span>Xem trên bản đồ ({targets.length})</span>
                                        <ArrowRight size={15} />
                                    </Link>
                                </div>
                                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                                    {targets.slice(0, 4).map((target) => {
                                        const isRequest = target.sourceKind === "REQUEST";
                                        const isVerifiedRequest = isRequest && target.requestStatus === "VERIFIED";
                                        const isSupportedRequest = isRequest && target.requestStatus === "SUPPORTED";
                                        const rawReqId = target.requestId || (target.id.startsWith("req:") ? target.id.slice(4) : target.id);
                                        const statusText = isRequest
                                            ? (isSupportedRequest ? "Đã hỗ trợ" : isVerifiedRequest ? "Đã xác minh" : "Đang xác minh")
                                            : TARGET_STATUS_LABELS[target.status];
                                        const locationLine =
                                            target.address && target.wardName && target.address.includes(target.wardName)
                                                ? target.address
                                                : [target.wardName, target.address].filter(Boolean).join(" · ") || "TP. Cần Thơ";

                                        return (
                                            <article
                                                key={target.id}
                                                onClick={() => setDetailTarget(target)}
                                                className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-rose-100/90 bg-white shadow-xs transition hover:-translate-y-0.5 hover:border-rose-300 hover:shadow-md"
                                            >
                                                <div className="relative h-40 w-full overflow-hidden">
                                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                                    <img
                                                        src={resolveTargetCoverImage(target)}
                                                        alt={target.name}
                                                        loading="lazy"
                                                        decoding="async"
                                                        className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                                                    />
                                                    <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-rose-700/90 px-2.5 py-0.5 text-[10.5px] font-bold text-white backdrop-blur-xs">
                                                        <MapPin size={10} />
                                                        {target.targetType}
                                                    </span>
                                                </div>
                                                <div className="flex flex-1 flex-col p-4">
                                                    <div className="flex flex-wrap gap-1.5">
                                                        <Tag
                                                            color={TARGET_STATUS_COLORS[target.status]}
                                                            className={`!m-0 text-[11px] ${TARGET_STATUS_COLORS[target.status] === "green" ? "!text-[#166534]" : ""}`}
                                                        >
                                                            {statusText}
                                                        </Tag>
                                                    </div>
                                                    <h3 className="mt-2 line-clamp-2 text-sm font-bold text-slate-900 group-hover:text-[#be123c]">
                                                        {target.name}
                                                    </h3>
                                                    <p className="mt-1 line-clamp-1 text-xs text-slate-500">
                                                        <MapPin size={11} className="mr-1 inline text-[#be123c]" />
                                                        {locationLine}
                                                    </p>
                                                    <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                                                        {isVerifiedRequest ? (
                                                            <Link
                                                                href={`${basePath}/ung-ho?requestId=${encodeURIComponent(rawReqId)}`}
                                                                onClick={(e) => e.stopPropagation()}
                                                                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg !bg-[#be123c] px-3 py-1.5 text-xs font-bold !text-white transition hover:!bg-[#9f1239]"
                                                            >
                                                                <HandHeart size={13} />
                                                                <span>Chung tay hỗ trợ</span>
                                                            </Link>
                                                        ) : (
                                                            <span className="text-xs font-bold text-[#be123c]">
                                                                {target.estimatedBudget
                                                                    ? `${target.estimatedBudget.toLocaleString("vi-VN")} đ`
                                                                    : target.quantityLabel || "Xem chi tiết →"}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </article>
                                        );
                                    })}
                                </div>
                            </section>
                        ) : null}

                        {/* 3. Tin tức & Hình ảnh triển khai — Identity: Warm Amber Editorial Band */}
                        <section
                            id="muc-tin-tuc"
                            aria-label="Tin tức và hình ảnh triển khai chương trình"
                            className="scroll-mt-24 space-y-4 rounded-2xl border border-amber-200/90 bg-gradient-to-br from-amber-50/75 via-[#fffdf8] to-white p-4 shadow-xs sm:p-6"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200/70 pb-4">
                                <div className="flex items-start gap-3">
                                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#b45309] to-[#d97706] text-white shadow-sm shadow-amber-900/15 sm:h-11 sm:w-11">
                                        <Newspaper size={20} />
                                    </span>
                                    <div>
                                        <span className="inline-block text-[10.5px] font-bold uppercase tracking-wider text-[#b45309]">
                                            03 · Hoạt động &amp; Hình ảnh thực tế
                                        </span>
                                        <h2 className="!m-0 text-lg font-extrabold text-slate-900 sm:text-xl">
                                            Tin tức &amp; Hình ảnh triển khai
                                        </h2>
                                        <p className="!m-0 mt-0.5 text-xs text-slate-600 sm:text-sm">
                                            Cập nhật tiến độ thi công, lễ khởi công, trao tặng hỗ trợ và hình ảnh thực tế tại cơ sở.
                                        </p>
                                    </div>
                                </div>
                                <Link
                                    href={`${basePath}/tin-tuc`}
                                    className="inline-flex items-center gap-1.5 rounded-xl !bg-white px-3.5 py-2 text-xs font-bold !text-[#b45309] ring-1 ring-amber-300/80 transition hover:!bg-amber-50 sm:text-sm"
                                >
                                    <span>Xem tất cả tin tức ({programNews.length})</span>
                                    <ArrowRight size={15} />
                                </Link>
                            </div>

                            {programNews.length > 0 ? (
                                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                                    {programNews.slice(0, 6).map((news) => {
                                        const detailUrl = `${basePath}/tin-tuc/${encodeURIComponent(news.id)}`;
                                        const photoCount = (news.photos ?? []).filter((p) => Boolean(p.previewUrl)).length;
                                        return (
                                            <article
                                                key={news.id}
                                                className="group flex flex-col overflow-hidden rounded-2xl border border-amber-200/70 bg-white shadow-xs transition hover:-translate-y-0.5 hover:border-amber-400 hover:shadow-md"
                                            >
                                                <Link
                                                    href={detailUrl}
                                                    className="relative block h-44 w-full overflow-hidden bg-gradient-to-br from-amber-50 via-orange-50 to-yellow-50"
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
                                                        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-amber-400">
                                                            <Newspaper size={34} />
                                                            <span className="text-xs font-medium text-amber-800/70">
                                                                Tin triển khai chương trình
                                                            </span>
                                                        </div>
                                                    )}
                                                    <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
                                                        {news.isPinned ? (
                                                            <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#b45309] to-[#d97706] px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs">
                                                                <Pin size={10} />
                                                                Nổi bật
                                                            </span>
                                                        ) : null}
                                                    </div>
                                                    {photoCount > 0 ? (
                                                        <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-slate-900/75 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                                                            <Camera size={12} />
                                                            {photoCount} ảnh
                                                        </span>
                                                    ) : null}
                                                </Link>

                                                <div className="flex flex-1 flex-col p-4">
                                                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                                                        <span className="inline-flex items-center gap-1 font-semibold text-[#b45309]">
                                                            <Calendar size={12} />
                                                            {dayjs(news.publishedDate).format("DD/MM/YYYY")}
                                                        </span>
                                                        {news.locationText ? (
                                                            <span className="line-clamp-1 inline-flex items-center gap-1">
                                                                <MapPin size={12} className="shrink-0 text-amber-700" />
                                                                {news.locationText}
                                                            </span>
                                                        ) : null}
                                                    </div>

                                                    <Link href={detailUrl} className="mt-2 block">
                                                        <h3 className="m-0 line-clamp-2 text-base font-bold leading-snug text-slate-900 transition-colors group-hover:text-[#b45309]">
                                                            {news.title}
                                                        </h3>
                                                    </Link>

                                                    <p className="mt-1.5 line-clamp-2 flex-1 text-sm text-slate-600">
                                                        {news.summary || news.content}
                                                    </p>

                                                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-amber-100 pt-3">
                                                        {news.programTitle ? (
                                                            <Link
                                                                href={`${basePath}/chuong-trinh/${encodeURIComponent(news.programId)}`}
                                                                className="max-w-[70%] truncate rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold !text-[#92400e] ring-1 ring-amber-200/80 hover:bg-amber-100"
                                                                title={news.programTitle}
                                                            >
                                                                {news.programTitle}
                                                            </Link>
                                                        ) : (
                                                            <span />
                                                        )}
                                                        <Link
                                                            href={detailUrl}
                                                            className="inline-flex shrink-0 items-center gap-1 text-xs font-bold !text-[#b45309] hover:!text-[#92400e]"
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
                            ) : (
                                <div className="rounded-xl border border-amber-100 bg-white py-8">
                                    <Empty description="Chưa có tin tức & hình ảnh triển khai nào được công khai" />
                                </div>
                            )}
                        </section>

                        {/* 4. Công văn hỗ trợ công khai — Identity: Official Slate-Teal Ledger Band */}
                        <section
                            id="muc-cong-van"
                            aria-label="Công văn hỗ trợ công khai"
                            className="scroll-mt-24 space-y-4 rounded-2xl border border-teal-200/85 bg-gradient-to-br from-teal-50/55 via-white to-slate-50/80 p-4 shadow-xs sm:p-6"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-teal-200/70 pb-4">
                                <div className="flex items-start gap-3">
                                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#0f766e] to-[#0d9488] text-white shadow-sm shadow-teal-900/15 sm:h-11 sm:w-11">
                                        <FileText size={20} />
                                    </span>
                                    <div>
                                        <span className="inline-block text-[10.5px] font-bold uppercase tracking-wider text-[#0f766e]">
                                            04 · Văn bản chính thức &amp; Minh bạch
                                        </span>
                                        <h2 className="!m-0 text-lg font-extrabold text-slate-900 sm:text-xl">
                                            Công văn hỗ trợ công khai
                                        </h2>
                                        <p className="!m-0 mt-0.5 text-xs text-slate-600 sm:text-sm">
                                            Văn bản triển khai, thông báo phân bổ hỗ trợ và tệp PDF đính kèm có đóng dấu chính thức.
                                        </p>
                                    </div>
                                </div>
                                <Link
                                    href={`${basePath}/phan-bo`}
                                    className="inline-flex items-center gap-1.5 rounded-xl !bg-white px-3.5 py-2 text-xs font-bold !text-[#0f766e] ring-1 ring-teal-300/80 transition hover:!bg-teal-50 sm:text-sm"
                                >
                                    <span>Xem tất cả công văn ({dispatches.length})</span>
                                    <ArrowRight size={15} />
                                </Link>
                            </div>
                            {dispatches.length > 0 ? (
                                <div className="grid gap-4 md:grid-cols-2">
                                    {dispatches.slice(0, 4).map((dispatch) => (
                                        <article
                                            key={dispatch.id}
                                            className="flex flex-col rounded-2xl border border-teal-200/75 border-l-4 border-l-[#0f766e] bg-white p-5 shadow-xs transition hover:border-teal-300 hover:shadow-md"
                                        >
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="inline-flex items-center gap-1 rounded-md bg-teal-50 px-2.5 py-0.5 text-xs font-bold text-[#0f766e] ring-1 ring-teal-200/80">
                                                    <FileText size={12} />
                                                    Số: {dispatch.documentNumber}
                                                </span>
                                                <span className="text-xs text-slate-500">
                                                    {dayjs(dispatch.documentDate).format("DD/MM/YYYY")}
                                                </span>
                                                {dispatch.programTitle ? (
                                                    dispatch.programId ? (
                                                        <Link
                                                            href={`${basePath}/chuong-trinh/${encodeURIComponent(dispatch.programId)}`}
                                                            title="Xem chi tiết chương trình vận động liên kết"
                                                            className="inline-flex items-center rounded-md border border-orange-200 bg-orange-50 px-2 py-0.5 text-xs font-semibold !text-[#9a2810] transition hover:border-orange-300 hover:bg-orange-100"
                                                        >
                                                            {dispatch.programTitle}
                                                        </Link>
                                                    ) : (
                                                        <Tag color="orange" className="!m-0 text-xs">{dispatch.programTitle}</Tag>
                                                    )
                                                ) : null}
                                            </div>
                                            <h3 className="mt-2.5 line-clamp-2 text-base font-bold text-slate-900">{dispatch.title}</h3>
                                            <p className="mt-1.5 line-clamp-2 flex-1 text-sm text-slate-600">{dispatch.content}</p>
                                            <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-teal-100/80 pt-3">
                                                {dispatch.files?.length ? (
                                                    dispatch.files.slice(0, 2).map((file) => {
                                                        const canPreview = isPreviewableDispatchFile(file);
                                                        const sizeLabel = formatDispatchFileSize(file.fileSize);
                                                        return (
                                                            <div
                                                                key={file.uuid}
                                                                className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5 rounded-xl border border-teal-100 bg-teal-50/50 px-2.5 py-1.5"
                                                            >
                                                                <span
                                                                    className="max-w-[170px] truncate text-xs font-medium text-slate-700 sm:max-w-[200px]"
                                                                    title={file.fileName}
                                                                >
                                                                    {file.fileName}
                                                                </span>
                                                                {sizeLabel ? (
                                                                    <span className="text-[11px] text-slate-600">
                                                                        ({sizeLabel})
                                                                    </span>
                                                                ) : null}
                                                                <div className="flex items-center gap-1">
                                                                    {canPreview ? (
                                                                        <Button
                                                                            size="small"
                                                                            type="primary"
                                                                            icon={<Eye size={13} />}
                                                                            onClick={() =>
                                                                                setPreviewDispatchFile({ dispatch, file })
                                                                            }
                                                                            className="!h-7 !rounded-lg !border-[#0f766e] !bg-[#0f766e] !px-2.5 !text-xs hover:!bg-[#115e59]"
                                                                        >
                                                                            Xem trước
                                                                        </Button>
                                                                    ) : null}
                                                                    <Button
                                                                        size="small"
                                                                        loading={openingFileId === file.uuid}
                                                                        icon={<Download size={13} />}
                                                                        onClick={() => void openDispatchFile(dispatch.id, file.uuid)}
                                                                        aria-label={`Tải ${file.fileName}`}
                                                                        title="Tải xuống"
                                                                        className="!h-7 !rounded-lg !border-teal-200 !text-[#0f766e] hover:!border-[#0f766e] hover:!text-[#115e59]"
                                                                    >
                                                                        {canPreview ? "" : "Tải về"}
                                                                    </Button>
                                                                </div>
                                                            </div>
                                                        );
                                                    })
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 text-xs text-slate-600">
                                                        <Paperclip size={12} />
                                                        Xem chi tiết tại mục Công văn hỗ trợ
                                                    </span>
                                                )}
                                            </div>
                                        </article>
                                    ))}
                                </div>
                            ) : (
                                <div className="rounded-xl border border-teal-100 bg-white py-8">
                                    <Empty description="Chưa có công văn hỗ trợ nào được công khai" />
                                </div>
                            )}
                        </section>
                    </div>
                </Spin>
            </div>

            {/* Modal: Quỹ Vì người nghèo */}
            <Modal
                centered
                title="Thông tin chuyển khoản ủng hộ"
                open={fundModalOpen}
                onCancel={() => setFundModalOpen(false)}
                footer={
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-xs text-slate-500">
                            Cần xác nhận hoặc ghi nhận đóng góp trực tuyến?
                        </span>
                        <div className="flex flex-wrap gap-2">
                            <Button onClick={() => setFundModalOpen(false)}>Đóng</Button>
                            <Link href={`${basePath}/ung-ho`} onClick={() => setFundModalOpen(false)}>
                                <Button type="primary" icon={<HandHeart size={15} />}>
                                    Đăng ký thông tin ủng hộ
                                </Button>
                            </Link>
                        </div>
                    </div>
                }
                width={
                    (overview?.fundAccounts?.length ?? 1) >= 3
                        ? 980
                        : (overview?.fundAccounts?.length ?? 1) === 2
                            ? 760
                            : 460
                }
                styles={{
                    header: { marginBottom: 10 },
                    body: { paddingTop: 2, paddingBottom: 4 },
                    footer: { marginTop: 12 }
                }}
            >
                {fundModalOpen ? (
                    <PoorFundTransferCard
                        fundAccount={overview?.fundAccount}
                        fundAccounts={overview?.fundAccounts}
                        variant="modal"
                    />
                ) : null}
            </Modal>

            {detailTarget ? (
                <PublicTargetDetailModal
                    slug={slug}
                    target={detailTarget}
                    open={Boolean(detailTarget)}
                    onClose={() => setDetailTarget(null)}
                />
            ) : null}

            {previewDispatchFile ? (
                <PublicDispatchPdfPreviewModal
                    slug={slug}
                    target={previewDispatchFile}
                    onClose={() => setPreviewDispatchFile(null)}
                    onSelectFile={(file) =>
                        setPreviewDispatchFile((prev) => (prev ? { ...prev, file } : null))
                    }
                />
            ) : null}
        </PublicAssistanceLayout>
    );
}

function CanThoHeroBanner({ basePath }: { basePath: string }) {
    const [slideState, setSlideState] = useState<{ active: number; previous: number | null }>({
        active: 0,
        previous: null
    });
    const [heroPaused, setHeroPaused] = useState(false);
    const [secondarySlidesReady, setSecondarySlidesReady] = useState(false);

    const activeSlideIndex = slideState.active;
    const previousSlideIndex = slideState.previous;

    const goToSlide = useCallback((nextIndex: number) => {
        setSecondarySlidesReady(true);
        setSlideState((current) =>
            nextIndex === current.active
                ? current
                : { active: nextIndex, previous: current.active }
        );
    }, []);

    // Defer secondary banner image downloads until after initial LCP paint
    useEffect(() => {
        const timer = window.setTimeout(() => {
            setSecondarySlidesReady(true);
        }, 3000);
        return () => window.clearTimeout(timer);
    }, []);

    useEffect(() => {
        if (slideState.previous === null) return;
        const cleanupTimer = window.setTimeout(() => {
            setSlideState((current) => ({ active: current.active, previous: null }));
        }, HERO_TRANSITION_MS + 80);
        return () => window.clearTimeout(cleanupTimer);
    }, [slideState.active, slideState.previous]);

    useEffect(() => {
        if (heroPaused) return;
        if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            return;
        }
        const timer = window.setInterval(() => {
            setSecondarySlidesReady(true);
            setSlideState((current) => ({
                active: (current.active + 1) % HERO_BANNER_SLIDES.length,
                previous: current.active
            }));
        }, 6500);
        return () => window.clearInterval(timer);
    }, [heroPaused]);

    return (
        <div
            onMouseEnter={() => setHeroPaused(true)}
            onMouseLeave={() => setHeroPaused(false)}
            className="relative z-0 min-h-[380px] overflow-hidden rounded-3xl bg-[#3c140e] text-white shadow-xl shadow-orange-950/15 isolate [contain:paint] sm:min-h-[440px] lg:min-h-[500px]"
        >
            {HERO_BANNER_SLIDES.map((slide, index) => {
                const isActive = index === activeSlideIndex;
                const isPrevious = index === previousSlideIndex && !isActive;
                if (index > 0 && !secondarySlidesReady && !isActive && !isPrevious) {
                    return null;
                }
                return (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                        key={slide.id}
                        src={slide.srcDesktop}
                        srcSet={`${slide.srcMobile} 800w, ${slide.srcDesktop} 1600w`}
                        sizes="(max-width: 640px) 100vw, (max-width: 1280px) 95vw, 1280px"
                        alt={slide.alt}
                        width={1600}
                        height={900}
                        loading="eager"
                        decoding={index === 0 ? "sync" : "async"}
                        fetchPriority={index === 0 ? "high" : "low"}
                        aria-hidden={!isActive}
                        className={`pointer-events-none absolute inset-0 h-full w-full select-none object-cover ${slide.objectPosition} [transform:translateZ(0)] ${
                            isActive
                                ? "z-[2] opacity-100 transition-opacity duration-[1200ms] ease-in-out"
                                : isPrevious
                                    ? "z-[1] opacity-100 transition-none"
                                    : "z-0 opacity-0 transition-none"
                        }`}
                    />
                );
            })}
            <div
                className="pointer-events-none absolute inset-0 z-[3]"
                style={{
                    background:
                        "linear-gradient(96deg, rgba(52, 17, 11, 0.80) 0%, rgba(82, 26, 15, 0.52) 34%, rgba(124, 42, 18, 0.14) 56%, rgba(124, 42, 18, 0.0) 78%)"
                }}
                aria-hidden="true"
            />
            <div
                className="pointer-events-none absolute inset-x-0 bottom-0 z-[3] h-24 bg-gradient-to-t from-[#2d0f0a]/45 via-[#2d0f0a]/10 to-transparent"
                aria-hidden="true"
            />

            <div className="relative z-10 flex min-h-[380px] flex-col justify-between p-6 pb-16 sm:min-h-[440px] sm:p-9 sm:pb-20 lg:min-h-[500px] lg:p-11 lg:pb-22">
                <div className="max-w-xl space-y-4">
                    <div className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-[#36110b]/60 py-1 pl-1 pr-2.5 text-[9.5px] font-semibold tracking-normal text-amber-100 ring-1 ring-amber-300/45 backdrop-blur-md sm:gap-2.5 sm:py-1.5 sm:pl-1.5 sm:pr-4 sm:text-xs sm:tracking-wide">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src="/images/logo/mttq-logo.webp"
                            alt="Ủy ban MTTQ Việt Nam TP. Cần Thơ"
                            width={28}
                            height={28}
                            className="h-5 w-5 shrink-0 rounded-full object-contain sm:h-7 sm:w-7"
                        />
                        <span className="truncate whitespace-nowrap">
                            ỦY BAN MẶT TRẬN TỔ QUỐC VIỆT NAM TP. CẦN THƠ
                        </span>
                    </div>
                    <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-white drop-shadow-sm sm:text-3xl lg:text-[2.35rem]">
                        <span className="block">Bản đồ An sinh Xã hội số</span>
                        <span className="mt-1 block text-amber-200">Thành phố Cần Thơ</span>
                    </h1>
                    <p className="max-w-lg text-sm leading-6 text-slate-100/95 sm:text-[15px]">
                        Công khai nhu cầu hỗ trợ hộ nghèo, cận nghèo, hộ khó khăn yếu thế và các chương trình vận động an sinh xã hội — kết nối trực tiếp người dân, doanh nghiệp và nhà hảo tâm.
                    </p>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                        <Link
                            href={`${basePath}/ban-do`}
                            className="inline-flex items-center gap-2 rounded-xl !bg-[#c23b16] px-5 py-2.5 text-sm font-bold !text-white shadow-lg shadow-black/25 ring-1 ring-amber-300/50 transition hover:!bg-[#9e2e10]"
                        >
                            <MapPinned size={16} />
                            <span>Mở Bản đồ số TP. Cần Thơ</span>
                        </Link>
                        <Link
                            href={`${basePath}/chuong-trinh`}
                            className="inline-flex items-center gap-2 rounded-xl !bg-white/95 px-5 py-2.5 text-sm font-bold !text-[#7c1d12] shadow-lg shadow-black/20 ring-1 ring-white/80 transition hover:!bg-orange-50 hover:!text-[#b93815]"
                        >
                            <HandHeart size={16} className="text-[#c2410c]" />
                            <span>Chương trình vận động</span>
                        </Link>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-[#36110b]/60 px-3.5 py-1.5 text-xs font-medium text-amber-50/95 ring-1 ring-white/20 backdrop-blur-md">
                            <MapPinned size={13} className="shrink-0 text-amber-300" />
                            <span className="truncate">{HERO_BANNER_SLIDES[activeSlideIndex]?.caption}</span>
                        </span>
                        <div
                            role="tablist"
                            aria-label="Chọn hình nền TP. Cần Thơ"
                            className="inline-flex items-center gap-0.5 rounded-full bg-[#36110b]/60 px-1.5 py-0.5 ring-1 ring-white/20 backdrop-blur-md"
                        >
                            {HERO_BANNER_SLIDES.map((slide, index) => {
                                const isActive = index === activeSlideIndex;
                                return (
                                    <button
                                        key={slide.id}
                                        type="button"
                                        role="tab"
                                        aria-selected={isActive}
                                        aria-label={slide.caption}
                                        onClick={() => goToSlide(index)}
                                        className="flex h-6 min-w-6 items-center justify-center rounded-full px-1"
                                    >
                                        <span
                                            className={`block h-2 rounded-full transition-all duration-500 ${
                                                isActive
                                                    ? "w-6 bg-amber-300 shadow-xs"
                                                    : "w-2 bg-white/55 hover:bg-white/85"
                                            }`}
                                        />
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
