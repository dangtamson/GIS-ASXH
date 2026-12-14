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
    SocialAssistanceProgramTarget
} from "@/types/social-assistance";
import { Alert, Button, Empty, Modal, Spin, Tag } from "antd";
import dayjs from "dayjs";
import {
    ArrowRight,
    Calendar,
    CheckCircle2,
    Download,
    Eye,
    FileText,
    FolderHeart,
    HandHeart,
    HeartHandshake,
    Landmark,
    Layers,
    MapPin,
    MapPinned,
    Paperclip,
    Star
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PublicAssistanceLayout } from "./SocialAssistanceLayout";
import type { PublicDispatchPreviewTarget } from "./PublicDispatchPdfPreviewModal";
import type { SocialAssistanceProgramDocument } from "@/types/social-assistance";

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
            const [programsRes, overviewRes, dispatchesRes, targetsRes] = await Promise.allSettled([
                publicApiGet<ListResponse<SocialAssistanceProgram>>(endpoints.socialAssistance.publicPrograms(slug)),
                publicApiGet<PublicPortalOverviewResponse>(endpoints.socialAssistance.publicOverview(slug)),
                publicApiGet<ListResponse<SocialAssistanceDispatch>>(endpoints.socialAssistance.publicDispatches(slug)),
                publicApiGet<{ items: SocialAssistanceProgramTarget[] }>(
                    endpoints.socialAssistance.publicTargets(slug)
                )
            ]);
            if (programsRes.status === "fulfilled") setPrograms(programsRes.value.items ?? []);
            if (overviewRes.status === "fulfilled") setOverview(overviewRes.value);
            if (dispatchesRes.status === "fulfilled") setDispatches(dispatchesRes.value.items ?? []);
            if (targetsRes.status === "fulfilled") setTargets(targetsRes.value.items ?? []);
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

    const formatCompactVnd = (amount: number) => {
        if (amount >= 1_000_000_000) {
            return `${(amount / 1_000_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} Tỷ đ`;
        }
        if (amount >= 1_000_000) {
            return `${(amount / 1_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} Tr đ`;
        }
        return `${amount.toLocaleString("vi-VN")} đ`;
    };

    const communityStats = overview?.communityStats;
    const activeProgramsCount = communityStats?.activeProgramsCount ?? overview?.totals.activeProgramsCount ?? programs.length;
    const programTargetsCount = communityStats?.programTargetsCount ?? (layerCounts.total - layerCounts.requests);
    const totalRaisedAmount = communityStats?.totalRaisedAmount
        ?? programs.reduce((sum, p) => sum + (p.totalRaisedAmount ?? p.confirmedPledgeAmount ?? 0), 0);
    const confirmedPledgeCount = communityStats?.confirmedPledgeCount
        ?? programs.reduce((sum, p) => sum + (p.confirmedPledgeCount ?? 0), 0);
    const requestsTotal = communityStats?.requestsTotal ?? layerCounts.requests;
    const requestsVerifiedCount = communityStats?.requestsVerifiedCount ?? 0;
    const requestsInReviewCount = communityStats?.requestsInReviewCount ?? 0;
    const requestsSupportedCount = communityStats?.requestsSupportedCount ?? 0;
    const completedProgramTargetsCount = communityStats?.completedProgramTargetsCount ?? 0;

    return (
        <PublicAssistanceLayout slug={slug} title="Bản đồ An sinh Xã hội số TP. Cần Thơ" hidePageHeader>
            <div className="space-y-7">
                {loadError ? <Alert type="warning" showIcon message={loadError} className="!rounded-xl" /> : null}

                {/* Can Tho City Hero Banner (Isolated Slideshow + Rock-Solid Overlapping KPI Strip) */}
                <section aria-label="Banner Thành phố Cần Thơ" className="relative isolate">
                    <CanThoHeroBanner basePath={basePath} />

                    {/* Harmonious Elevated KPI Strip — Programs & Community Requests */}
                    <div
                        aria-label="Số liệu chương trình vận động và yêu cầu hỗ trợ cộng đồng"
                        className="relative z-20 mx-3 -mt-10 grid grid-cols-2 gap-3.5 isolate [transform:translateZ(0)] sm:mx-6 lg:grid-cols-4"
                    >
                        <HeroKpiCard
                            icon={<FolderHeart size={18} />}
                            iconTone="bg-orange-50 text-[#b93815] ring-1 ring-orange-200/70"
                            label="Chương trình đang vận động"
                            value={activeProgramsCount.toLocaleString("vi-VN")}
                            subtitle={
                                programTargetsCount > 0
                                    ? `${programTargetsCount.toLocaleString("vi-VN")} đối tượng đang kêu gọi`
                                    : "Công khai trên toàn thành phố"
                            }
                            detailHref={`${basePath}/chuong-trinh`}
                        />
                        <HeroKpiCard
                            icon={<HandHeart size={18} />}
                            iconTone="bg-amber-50 text-amber-700 ring-1 ring-amber-200/70"
                            label="Nguồn lực ủng hộ tiếp nhận"
                            value={
                                totalRaisedAmount > 0
                                    ? formatCompactVnd(totalRaisedAmount)
                                    : confirmedPledgeCount > 0
                                        ? `${confirmedPledgeCount.toLocaleString("vi-VN")} lượt`
                                        : "0 đ"
                            }
                            subtitle={
                                confirmedPledgeCount > 0
                                    ? `${confirmedPledgeCount.toLocaleString("vi-VN")} lượt nhà hảo tâm đồng hành`
                                    : "Tiếp nhận tiền mặt & hiện vật"
                            }
                            detailHref={`${basePath}/chuong-trinh`}
                        />
                        <HeroKpiCard
                            icon={<HeartHandshake size={18} />}
                            iconTone="bg-rose-50 text-[#be123c] ring-1 ring-rose-200/70"
                            label="Yêu cầu hỗ trợ cộng đồng"
                            value={requestsTotal.toLocaleString("vi-VN")}
                            subtitle={`${requestsVerifiedCount.toLocaleString("vi-VN")} đã xác minh · ${requestsInReviewCount.toLocaleString("vi-VN")} đang xác minh`}
                            detailHref={`${basePath}/ban-do`}
                        />
                        <HeroKpiCard
                            icon={<CheckCircle2 size={18} />}
                            iconTone="bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70"
                            label="Yêu cầu đã được hỗ trợ"
                            value={requestsSupportedCount.toLocaleString("vi-VN")}
                            subtitle={
                                completedProgramTargetsCount > 0
                                    ? `${completedProgramTargetsCount.toLocaleString("vi-VN")} công trình đã hoàn thành`
                                    : "Công khai kết quả trên Bản đồ số"
                            }
                            detailHref={`${basePath}/ban-do`}
                        />
                    </div>
                </section>

                {/* Prominent 2-Way Support Action Hub */}
                <section
                    aria-label="Kết nối hỗ trợ hai chiều"
                    className="relative overflow-hidden rounded-3xl border border-orange-200/80 bg-gradient-to-br from-white via-[#fff9f5] to-[#fffbeb] p-6 shadow-md shadow-orange-950/5 sm:p-7"
                >
                    <div
                        className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#991b1b] via-[#c2410c] to-[#d97706]"
                        aria-hidden="true"
                    />

                    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                        <div className="space-y-1">
                            <span className="inline-flex items-center gap-2 rounded-full bg-orange-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#b93815] ring-1 ring-orange-200/80">
                                <span className="h-2 w-2 animate-pulse rounded-full bg-[#c2410c]" />
                                Kết nối nguồn lực an sinh hai chiều
                            </span>
                            <h2 className="text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl">
                                Gửi đề nghị hỗ trợ hoặc đăng ký đồng hành cùng TP. Cần Thơ
                            </h2>
                            <p className="text-xs text-slate-600 sm:text-sm">
                                Chọn nhanh thao tác phù hợp dành cho người dân cần trợ giúp hoặc doanh nghiệp, nhà hảo tâm muốn đóng góp.
                            </p>
                        </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-3">
                        <Link
                            href={`${basePath}/dang-ky?source=WEBSITE`}
                            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border-2 border-rose-200/90 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-[#b91c1c] hover:shadow-lg hover:shadow-rose-900/10"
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
                            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border-2 border-orange-200/90 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-[#b93815] hover:shadow-lg hover:shadow-orange-900/10"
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
                            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border-2 border-amber-200/90 bg-white p-5 text-left shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-[#b45309] hover:shadow-lg hover:shadow-amber-900/10"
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

                {/* Dedicated Map Portal Highlight Banner */}
                <section
                    aria-label="Bản đồ số An sinh TP. Cần Thơ"
                    className="relative overflow-hidden rounded-2xl border border-orange-300/30 bg-gradient-to-r from-[#57180f] via-[#8c2814] to-[#bd4418] px-6 py-6 text-white shadow-md sm:px-8 sm:py-7"
                >
                    {/* Subtle GIS coordinate dot pattern */}
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 opacity-20"
                        style={{
                            backgroundImage:
                                "radial-gradient(rgba(253, 224, 71, 0.45) 1px, transparent 1px)",
                            backgroundSize: "20px 20px"
                        }}
                    />

                    {/* Atmospheric Can Tho City Boundary Watermark on Right */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src="/images/cantho/cantho-map-outline.svg"
                        alt=""
                        aria-hidden="true"
                        width={320}
                        height={320}
                        loading="lazy"
                        decoding="async"
                        className="pointer-events-none absolute -right-6 top-1/2 h-[270px] w-[270px] -translate-y-1/2 select-none object-contain opacity-85 sm:right-2 sm:h-[320px] sm:w-[320px] lg:right-10"
                    />
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-0 w-3/5 bg-gradient-to-r from-[#57180f] via-[#742012]/85 to-transparent"
                    />

                    <div className="relative z-10 flex flex-wrap items-center justify-between gap-5">
                        <div className="max-w-xl space-y-2.5">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-amber-200 ring-1 ring-white/20 backdrop-blur-xs">
                                <Layers size={13} />
                                Nền tảng Bản đồ số GIS
                            </span>
                            <h2 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                                Bản đồ số An sinh TP. Cần Thơ
                            </h2>
                            <p className="!m-0 text-sm text-orange-50/90">
                                Trực quan hóa điểm cần hỗ trợ &amp; dữ liệu toàn thành phố theo địa bàn.
                            </p>
                            <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs font-semibold">
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 text-sky-100 ring-1 ring-white/15">
                                    <span className="h-2 w-2 rounded-full bg-sky-300" />
                                    Cầu: {layerCounts.bridges}
                                </span>
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 text-amber-100 ring-1 ring-white/15">
                                    <span className="h-2 w-2 rounded-full bg-amber-300" />
                                    Nhà ở: {layerCounts.houses}
                                </span>
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 text-rose-100 ring-1 ring-white/15">
                                    <span className="h-2 w-2 rounded-full bg-rose-300" />
                                    Yêu cầu hỗ trợ: {layerCounts.requests}
                                </span>
                                {layerCounts.others > 0 ? (
                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 text-orange-100 ring-1 ring-white/15">
                                        <span className="h-2 w-2 rounded-full bg-orange-300" />
                                        Khác: {layerCounts.others}
                                    </span>
                                ) : null}
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 text-amber-50 ring-1 ring-white/15">
                                    103 xã, phường
                                </span>
                            </div>
                        </div>

                        <Link
                            href={`${basePath}/ban-do`}
                            className="inline-flex items-center gap-2.5 rounded-xl !bg-white px-5 py-3 text-sm font-extrabold !text-[#7c1d12] shadow-xl shadow-orange-950/25 ring-2 ring-white/30 transition hover:-translate-y-0.5 hover:!bg-amber-50"
                        >
                            <MapPinned size={18} className="text-[#c2410c]" />
                            <span>Mở Bản đồ số</span>
                            <ArrowRight size={16} />
                        </Link>
                    </div>
                </section>

                {/* Chương trình vận động đang triển khai */}
                <Spin spinning={loading}>
                    <div className="space-y-7">
                        <section aria-label="Chương trình vận động đang triển khai" className="space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h2 className="text-lg font-bold text-slate-900 sm:text-xl">Chương trình vận động đang triển khai</h2>
                                    <p className="text-sm text-slate-500">
                                        Các nhu cầu hỗ trợ và chương trình vận động công khai — người dân, doanh nghiệp có thể xem chi tiết và đăng ký ủng hộ ngay.
                                    </p>
                                </div>
                                <Link
                                    href={`${basePath}/chuong-trinh`}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-orange-50 px-3.5 py-2 text-sm font-semibold !text-[#b93815] ring-1 ring-orange-200/80 hover:bg-orange-100"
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
                                                            : "border-slate-200/85 bg-white hover:border-orange-200"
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
                                                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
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
                                <div className="rounded-2xl border border-slate-200 bg-white py-10">
                                    <Empty description="Chưa có chương trình vận động đang công khai" />
                                </div>
                            )}
                        </section>

                        {/* Đối tượng cần hỗ trợ nổi bật (nếu có dữ liệu) */}
                        {targets.length > 0 ? (
                            <section aria-label="Đối tượng cần hỗ trợ nổi bật" className="space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <h2 className="text-lg font-bold text-slate-900 sm:text-xl">Đối tượng cần hỗ trợ nổi bật</h2>
                                        <p className="text-sm text-slate-500">
                                            Các công trình cầu dân sinh, nhà ở, điểm cần trợ giúp cụ thể kèm hình ảnh và tọa độ.
                                        </p>
                                    </div>
                                    <Link
                                        href={`${basePath}/ban-do`}
                                        className="inline-flex items-center gap-1.5 rounded-xl bg-orange-50 px-3.5 py-2 text-sm font-semibold !text-[#b93815] ring-1 ring-orange-200/80 hover:bg-orange-100"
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
                                                className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200/85 bg-white shadow-xs transition hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-md"
                                            >
                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                <img
                                                    src={resolveTargetCoverImage(target)}
                                                    alt={target.name}
                                                    loading="lazy"
                                                    decoding="async"
                                                    className="h-40 w-full object-cover"
                                                />
                                                <div className="flex flex-1 flex-col p-4">
                                                    <div className="flex flex-wrap gap-1.5">
                                                        <Tag color="volcano" className="!m-0 text-[11px] !text-[#9a280a]">{target.targetType}</Tag>
                                                        <Tag
                                                            color={TARGET_STATUS_COLORS[target.status]}
                                                            className={`!m-0 text-[11px] ${TARGET_STATUS_COLORS[target.status] === "green" ? "!text-[#166534]" : ""}`}
                                                        >
                                                            {statusText}
                                                        </Tag>
                                                    </div>
                                                    <h3 className="mt-2 line-clamp-2 text-sm font-bold text-slate-900 group-hover:text-[#b93815]">
                                                        {target.name}
                                                    </h3>
                                                    <p className="mt-1 line-clamp-1 text-xs text-slate-500">
                                                        <MapPin size={11} className="mr-1 inline text-[#c2410c]" />
                                                        {locationLine}
                                                    </p>
                                                    <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                                                        {isVerifiedRequest ? (
                                                            <Link
                                                                href={`${basePath}/ung-ho?requestId=${encodeURIComponent(rawReqId)}`}
                                                                onClick={(e) => e.stopPropagation()}
                                                                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg !bg-[#b93815] px-3 py-1.5 text-xs font-bold !text-white transition hover:!bg-[#93290e]"
                                                            >
                                                                <HandHeart size={13} />
                                                                <span>Chung tay hỗ trợ</span>
                                                            </Link>
                                                        ) : (
                                                            <span className="text-xs font-bold text-[#b93815]">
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

                        {/* Công văn hỗ trợ công khai mới nhất */}
                        <section aria-label="Công văn hỗ trợ công khai" className="space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h2 className="text-lg font-bold text-slate-900 sm:text-xl">Công văn hỗ trợ công khai</h2>
                                    <p className="text-sm text-slate-500">
                                        Văn bản triển khai, thông báo hỗ trợ và tệp đính kèm chính thức để người dân, doanh nghiệp tra cứu minh bạch.
                                    </p>
                                </div>
                                <Link
                                    href={`${basePath}/phan-bo`}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-orange-50 px-3.5 py-2 text-sm font-semibold !text-[#b93815] ring-1 ring-orange-200/80 hover:bg-orange-100"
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
                                            className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition hover:border-orange-200 hover:shadow-md"
                                        >
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2.5 py-0.5 text-xs font-bold text-[#b91c1c] ring-1 ring-rose-200/70">
                                                    <FileText size={12} />
                                                    Số: {dispatch.documentNumber}
                                                </span>
                                                <span className="text-xs text-slate-500">
                                                    {dayjs(dispatch.documentDate).format("DD/MM/YYYY")}
                                                </span>
                                                {dispatch.programTitle ? (
                                                    <Tag color="cyan" className="!m-0 text-xs">{dispatch.programTitle}</Tag>
                                                ) : null}
                                            </div>
                                            <h3 className="mt-2.5 line-clamp-2 text-base font-bold text-slate-900">{dispatch.title}</h3>
                                            <p className="mt-1.5 line-clamp-2 flex-1 text-sm text-slate-600">{dispatch.content}</p>
                                            <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                                                {dispatch.files?.length ? (
                                                    dispatch.files.slice(0, 2).map((file) => {
                                                        const canPreview = isPreviewableDispatchFile(file);
                                                        const sizeLabel = formatDispatchFileSize(file.fileSize);
                                                        return (
                                                            <div
                                                                key={file.uuid}
                                                                className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5 rounded-xl border border-orange-100 bg-orange-50/50 px-2.5 py-1.5"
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
                                                                            className="!h-7 !rounded-lg !border-[#b93815] !bg-[#b93815] !px-2.5 !text-xs hover:!bg-[#93290e]"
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
                                                                        className="!h-7 !rounded-lg !border-orange-200 !text-[#93290e] hover:!border-[#b93815] hover:!text-[#b93815]"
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
                                <div className="rounded-2xl border border-slate-200 bg-white py-8">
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
                width={680}
                styles={{
                    header: { marginBottom: 10 },
                    body: { paddingTop: 2, paddingBottom: 4 },
                    footer: { marginTop: 12 }
                }}
            >
                {fundModalOpen ? (
                    <PoorFundTransferCard fundAccount={overview?.fundAccount} variant="modal" />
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

function HeroKpiCard({
    icon,
    iconTone,
    label,
    value,
    subtitle,
    detailHref
}: {
    icon: React.ReactNode;
    iconTone: string;
    label: string;
    value: string;
    subtitle?: string;
    detailHref: string;
}) {
    return (
        <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-md shadow-orange-950/10 transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
                src="/images/cantho/trong-dong.webp"
                alt=""
                aria-hidden="true"
                width={224}
                height={224}
                loading="lazy"
                decoding="async"
                className="pointer-events-none absolute -bottom-14 -right-14 h-48 w-48 select-none object-contain opacity-[0.30] sm:-bottom-16 sm:-right-16 sm:h-56 sm:w-56"
            />
            <div className="relative z-10 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600">{label}</span>
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${iconTone}`}>{icon}</span>
            </div>
            <div className="relative z-10 mt-2">
                <p className="!m-0 text-2xl font-extrabold tabular-nums text-slate-900 sm:text-3xl">{value}</p>
                {subtitle ? (
                    <p className="!mb-0 !mt-1 line-clamp-1 text-[11px] font-medium text-slate-500">{subtitle}</p>
                ) : null}
            </div>
            <Link
                href={detailHref}
                className="relative z-10 mt-2.5 inline-flex items-center gap-1 text-xs font-semibold !text-[#b93815] hover:!text-[#93290e] hover:underline"
            >
                <span>Xem chi tiết</span>
                <ArrowRight size={12} />
            </Link>
        </div>
    );
}
