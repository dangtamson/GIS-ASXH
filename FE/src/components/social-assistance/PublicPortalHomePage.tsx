"use client";

import canThoBoundaryGeoJson from "@/components/poverty/command-dashboard/data/cantho.json";
import { endpoints } from "@/lib/endpoints";
import { publicApiGet } from "@/lib/public-api";
import { getSocialAssistanceCategoryLabel } from "@/lib/social-assistance-utils";
import { povertyTypeColor, povertyTypeLabel } from "@/components/poverty/poverty-utils";
import {
    TARGET_STATUS_COLORS,
    TARGET_STATUS_LABELS
} from "@/lib/social-assistance-target-import";
import type {
    PublicPortalOverviewResponse,
    SocialAssistanceDispatch,
    SocialAssistanceProgram,
    SocialAssistanceProgramTarget,
    SocialAssistancePublicMapItem,
    SocialAssistanceTargetStatus
} from "@/types/social-assistance";
import { Alert, Button, Empty, Input, Modal, Segmented, Select, Spin, Table, Tag, Typography } from "antd";
import type { FeatureCollection, Geometry } from "geojson";
import dayjs from "dayjs";
import {
    ArrowRight,
    Banknote,
    Calendar,
    CheckCircle2,
    Download,
    FileText,
    FolderHeart,
    HandHeart,
    HeartHandshake,
    ImageIcon,
    Info,
    Landmark,
    MapPin,
    MapPinned,
    Paperclip,
    RotateCcw,
    Search,
    UsersRound
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PublicAssistanceLayout, PublicAssistanceToolbar } from "./SocialAssistanceLayout";
import PublicTargetDetailModal from "./PublicTargetDetailModal";

const PublicResultsMap = dynamic(() => import("./PublicResultsLeafletMap"), { ssr: false });
type BoundaryProperties = { adcode?: number; name?: string; parent?: { adcode?: number }; center?: number[] };
type ListResponse<T> = { items: T[] };
const WARD_BOUNDARIES = canThoBoundaryGeoJson as FeatureCollection<Geometry, BoundaryProperties>;
const WARD_NAMES = new Map(
    WARD_BOUNDARIES.features.map((feature) => [String(feature.properties?.adcode ?? ""), feature.properties?.name ?? ""])
);

export default function PublicPortalHomePage({ slug }: { slug: string }) {
    const [programs, setPrograms] = useState<SocialAssistanceProgram[]>([]);
    const [dispatches, setDispatches] = useState<SocialAssistanceDispatch[]>([]);
    const [targets, setTargets] = useState<SocialAssistanceProgramTarget[]>([]);
    const [targetTypes, setTargetTypes] = useState<string[]>([]);
    const [mapItems, setMapItems] = useState<SocialAssistancePublicMapItem[]>([]);
    const [overview, setOverview] = useState<PublicPortalOverviewResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [overviewLoading, setOverviewLoading] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [openingFileId, setOpeningFileId] = useState<string | null>(null);

    const [selectedYear, setSelectedYear] = useState<number>();
    const [programId, setProgramId] = useState<string>();
    const [selectedTargetType, setSelectedTargetType] = useState<string>();
    const [selectedTargetStatus, setSelectedTargetStatus] = useState<SocialAssistanceTargetStatus>();
    const [selectedWard, setSelectedWard] = useState<string>();
    const [searchInput, setSearchInput] = useState("");
    const [submittedSearch, setSubmittedSearch] = useState("");
    const [sidePanelMode, setSidePanelMode] = useState<"targets" | "ward">("targets");
    const [focusedTargetId, setFocusedTargetId] = useState<string | null>(null);
    const [detailTarget, setDetailTarget] = useState<SocialAssistanceProgramTarget | null>(null);

    const [fundModalOpen, setFundModalOpen] = useState(false);
    const [wardDetailModalOpen, setWardDetailModalOpen] = useState(false);

    const basePath = `/an-sinh/${encodeURIComponent(slug)}`;

    const loadInitial = useCallback(async () => {
        setLoading(true);
        setLoadError(null);
        try {
            const [programsRes, mapRes, overviewRes, dispatchesRes, targetsRes] = await Promise.allSettled([
                publicApiGet<ListResponse<SocialAssistanceProgram>>(endpoints.socialAssistance.publicPrograms(slug)),
                publicApiGet<ListResponse<SocialAssistancePublicMapItem>>(endpoints.socialAssistance.publicMap(slug)),
                publicApiGet<PublicPortalOverviewResponse>(endpoints.socialAssistance.publicOverview(slug)),
                publicApiGet<ListResponse<SocialAssistanceDispatch>>(endpoints.socialAssistance.publicDispatches(slug)),
                publicApiGet<{ items: SocialAssistanceProgramTarget[]; targetTypes?: string[] }>(
                    endpoints.socialAssistance.publicTargets(slug)
                )
            ]);
            if (programsRes.status === "fulfilled") setPrograms(programsRes.value.items ?? []);
            if (mapRes.status === "fulfilled") setMapItems(mapRes.value.items ?? []);
            if (overviewRes.status === "fulfilled") setOverview(overviewRes.value);
            if (dispatchesRes.status === "fulfilled") setDispatches(dispatchesRes.value.items ?? []);
            if (targetsRes.status === "fulfilled") {
                const loadedTargets = targetsRes.value.items ?? [];
                setTargets(loadedTargets);
                setTargetTypes(targetsRes.value.targetTypes ?? []);
                if (loadedTargets.length === 0) setSidePanelMode("ward");
            } else {
                setSidePanelMode("ward");
            }
            if (programsRes.status === "rejected" && mapRes.status === "rejected" && overviewRes.status === "rejected") {
                setLoadError("Cổng thông tin hiện chưa mở hoặc không kết nối được. Vui lòng thử lại sau.");
            }
        } finally {
            setLoading(false);
        }
    }, [slug]);

    const loadFilteredOverview = useCallback(async () => {
        setOverviewLoading(true);
        try {
            const result = await publicApiGet<PublicPortalOverviewResponse>(
                endpoints.socialAssistance.publicOverview(slug, {
                    year: selectedYear,
                    wardCode: selectedWard,
                    programId,
                    search: submittedSearch || undefined
                })
            );
            setOverview(result);
        } catch {
            // Keep previous overview state on transient errors
        } finally {
            setOverviewLoading(false);
        }
    }, [programId, selectedWard, selectedYear, slug, submittedSearch]);

    useEffect(() => {
        void loadInitial();
    }, [loadInitial]);

    useEffect(() => {
        if (!loading) {
            void loadFilteredOverview();
        }
    }, [loadFilteredOverview, loading]);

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

    const visibleMapItems = useMemo(() => {
        const filtered = mapItems.filter((item) =>
            (!programId || item.programId === programId)
            && (!selectedWard || item.wardCode === selectedWard)
        );
        if (filtered.length > 0) return filtered;

        return (overview?.wardSummaries ?? [])
            .filter((ward) => !selectedWard || ward.wardCode === selectedWard)
            .map((ward) => ({
                periodStart: String(selectedYear ?? new Date().getFullYear()),
                periodEnd: String(selectedYear ?? new Date().getFullYear()),
                programId: programId ?? "overview",
                programTitle: "Tổng hợp địa bàn",
                provinceCode: "92",
                wardCode: ward.wardCode,
                recipientCount: ward.supportedCount || ward.totalCount,
                deliveredCashAmount: 0,
                deliveredItemCount: 0
            }));
    }, [mapItems, overview?.wardSummaries, programId, selectedWard, selectedYear]);

    const mapFeatures = useMemo(() => {
        const targetCodes = selectedWard
            ? new Set([`92:${selectedWard}`])
            : new Set(visibleMapItems.map((item) => `${item.provinceCode}:${item.wardCode}`));
        const matched = WARD_BOUNDARIES.features.filter((feature) =>
            targetCodes.size === 0
                ? true
                : targetCodes.has(`${String(feature.properties?.parent?.adcode ?? "")}:${String(feature.properties?.adcode ?? "")}`)
        );
        return {
            type: "FeatureCollection" as const,
            features: matched.length > 0 ? matched : WARD_BOUNDARIES.features
        };
    }, [selectedWard, visibleMapItems]);

    const wardSelectOptions = useMemo(() => {
        const map = new Map<string, string>();
        for (const [code, name] of WARD_NAMES.entries()) {
            if (code) map.set(code, name);
        }
        for (const ward of overview?.wardSummaries ?? []) {
            if (ward.wardCode) map.set(ward.wardCode, ward.wardName);
        }
        return [...map.entries()]
            .map(([value, label]) => ({ value, label }))
            .sort((a, b) => a.label.localeCompare(b.label, "vi"));
    }, [overview?.wardSummaries]);

    const selectedWardSummary = useMemo(() => {
        if (!overview) return null;
        if (selectedWard) {
            return (
                overview.wardSummaries.find((w) => w.wardCode === selectedWard) ?? {
                    wardCode: selectedWard,
                    wardName: WARD_NAMES.get(selectedWard) || `Xã/phường ${selectedWard}`,
                    poorCount: 0,
                    nearPoorCount: 0,
                    vulnerableCount: 0,
                    totalCount: 0,
                    supportedCount: 0,
                    unsupportedCount: 0,
                    activeProgramsCount: overview.totals.activeProgramsCount
                }
            );
        }
        return {
            wardCode: "",
            wardName: "Toàn Thành phố Cần Thơ",
            poorCount: overview.totals.poor,
            nearPoorCount: overview.totals.nearPoor,
            vulnerableCount: overview.totals.vulnerable,
            totalCount: overview.totals.total,
            supportedCount: overview.totals.supportedCount,
            unsupportedCount: overview.totals.unsupportedCount,
            activeProgramsCount: overview.totals.activeProgramsCount
        };
    }, [overview, selectedWard]);

    const filteredTargets = useMemo(() => {
        const keyword = (submittedSearch || searchInput).trim().toLocaleLowerCase("vi");
        return targets.filter((target) => {
            if (programId && target.programId !== programId) return false;
            if (selectedTargetType && target.targetType !== selectedTargetType) return false;
            if (selectedTargetStatus && target.status !== selectedTargetStatus) return false;
            if (selectedWard && target.wardCode !== selectedWard) return false;
            if (!keyword) return true;
            const customText = Object.entries(target.customFields ?? {}).flat().join(" ");
            return `${target.name} ${target.targetType} ${target.wardName ?? ""} ${target.address ?? ""} ${target.programTitle ?? ""} ${target.description ?? ""} ${customText}`
                .toLocaleLowerCase("vi")
                .includes(keyword);
        });
    }, [programId, searchInput, selectedTargetStatus, selectedTargetType, selectedWard, submittedSearch, targets]);

    const handleResetFilters = () => {
        setSelectedYear(undefined);
        setProgramId(undefined);
        setSelectedTargetType(undefined);
        setSelectedTargetStatus(undefined);
        setSelectedWard(undefined);
        setSearchInput("");
        setSubmittedSearch("");
        setFocusedTargetId(null);
    };

    return (
        <PublicAssistanceLayout slug={slug} title="Bản đồ An sinh Xã hội số TP. Cần Thơ" hidePageHeader>
            <div className="space-y-7">
                {loadError ? <Alert type="warning" showIcon message={loadError} className="!rounded-xl" /> : null}

                {/* Can Tho City Hero Banner (Harmonious Mekong-Teal Scrim + Golden-Hour Cau Can Tho) */}
                <section aria-label="Banner Thành phố Cần Thơ" className="relative">
                    <div className="relative min-h-[360px] overflow-hidden rounded-3xl bg-[#0c2d3e] text-white shadow-xl shadow-slate-900/12 sm:min-h-[410px] lg:min-h-[455px]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src="/images/cantho/cantho-banner.jpg"
                            alt="Thành phố Cần Thơ - Cầu Cần Thơ, Sông Hậu và Bến Ninh Kiều"
                            className="absolute inset-0 h-full w-full object-cover object-[62%_48%]"
                        />
                        {/* Deep Mekong slate-teal scrim blends seamlessly with Sông Hậu water while keeping Cầu Cần Thơ & Bến Ninh Kiều vivid */}
                        <div
                            className="pointer-events-none absolute inset-0"
                            style={{
                                background:
                                    "linear-gradient(96deg, rgba(10, 35, 52, 0.88) 0%, rgba(13, 49, 68, 0.68) 38%, rgba(16, 68, 84, 0.22) 64%, rgba(16, 68, 84, 0.02) 100%)"
                            }}
                            aria-hidden="true"
                        />
                        <div
                            className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#081f2e]/55 via-[#081f2e]/15 to-transparent"
                            aria-hidden="true"
                        />

                        <div className="relative z-10 flex min-h-[360px] flex-col justify-between p-6 pb-16 sm:min-h-[410px] sm:p-9 sm:pb-20 lg:min-h-[455px] lg:p-11 lg:pb-22">
                            <div className="max-w-xl space-y-4">
                                <div className="inline-flex items-center gap-2.5 rounded-full bg-[#081f2e]/55 py-1.5 pl-1.5 pr-4 text-xs font-semibold tracking-wide text-amber-100 ring-1 ring-amber-300/45 backdrop-blur-md">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                        src="/images/logo/mttq-cantho-emblem.svg"
                                        alt="Ủy ban MTTQ Việt Nam TP. Cần Thơ"
                                        width={28}
                                        height={28}
                                        className="h-7 w-7 rounded-full"
                                    />
                                    <span>ỦY BAN MẶT TRẬN TỔ QUỐC VIỆT NAM TP. CẦN THƠ</span>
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
                                        href={`${basePath}/chuong-trinh`}
                                        className="inline-flex items-center gap-2 rounded-xl !bg-[#c81e1e] px-5 py-2.5 text-sm font-bold !text-white shadow-lg shadow-black/25 ring-1 ring-amber-300/45 transition hover:!bg-[#a61818]"
                                    >
                                        <HandHeart size={16} />
                                        <span>Xem chương trình vận động</span>
                                    </Link>
                                    <Link
                                        href={`${basePath}/phan-bo`}
                                        className="inline-flex items-center gap-2 rounded-xl !bg-white/95 px-5 py-2.5 text-sm font-bold !text-[#0c3547] shadow-lg shadow-black/20 ring-1 ring-white/80 transition hover:!bg-white hover:!text-[#0f766e]"
                                    >
                                        <FileText size={16} className="text-[#0f766e]" />
                                        <span>Tra cứu công văn hỗ trợ</span>
                                    </Link>
                                </div>

                                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#081f2e]/55 px-3.5 py-1.5 text-xs font-medium text-amber-50/95 ring-1 ring-white/20 backdrop-blur-md">
                                    <MapPinned size={13} className="text-amber-300" />
                                    <span>TP. Cần Thơ · Cầu Cần Thơ · Bến Ninh Kiều · Sông Hậu</span>
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Harmonious Elevated KPI Strip */}
                    <div
                        aria-label="Tổng quan nhanh"
                        className="relative z-20 mx-3 -mt-10 grid grid-cols-2 gap-3.5 sm:mx-6 lg:grid-cols-4"
                    >
                        <HeroKpiCard
                            icon={<UsersRound size={18} />}
                            iconTone="bg-rose-50 text-[#b91c1c] ring-1 ring-rose-100"
                            label="Hộ nghèo"
                            value={(overview?.totals.poor ?? 0).toLocaleString("vi-VN")}
                            detailHref="#ban-do-an-sinh"
                        />
                        <HeroKpiCard
                            icon={<UsersRound size={18} />}
                            iconTone="bg-amber-50 text-amber-700 ring-1 ring-amber-100"
                            label="Cận nghèo & yếu thế"
                            value={((overview?.totals.nearPoor ?? 0) + (overview?.totals.vulnerable ?? 0)).toLocaleString("vi-VN")}
                            detailHref="#ban-do-an-sinh"
                        />
                        <HeroKpiCard
                            icon={<CheckCircle2 size={18} />}
                            iconTone="bg-teal-50 text-[#0f766e] ring-1 ring-teal-100"
                            label="Số hộ đã được hỗ trợ"
                            value={(overview?.totals.supportedCount ?? 0).toLocaleString("vi-VN")}
                            detailHref="#ban-do-an-sinh"
                        />
                        <HeroKpiCard
                            icon={<FolderHeart size={18} />}
                            iconTone="bg-sky-50 text-[#0369a1] ring-1 ring-sky-100"
                            label="Chương trình đang vận động"
                            value={(overview?.totals.activeProgramsCount ?? programs.length).toLocaleString("vi-VN")}
                            detailHref={`${basePath}/chuong-trinh`}
                        />
                    </div>
                </section>

                {/* 2-Way Support Action Banner with 3 Harmonious Action Cards */}
                <section aria-label="Kết nối hỗ trợ hai chiều" className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h2 className="text-base font-bold text-slate-900">Kết nối nguồn lực an sinh hai chiều</h2>
                            <p className="text-xs text-slate-500">
                                Người dân gửi đề nghị hỗ trợ hoặc doanh nghiệp, nhà hảo tâm đăng ký đồng hành cùng Ủy ban MTTQ Việt Nam TP. Cần Thơ.
                            </p>
                        </div>
                    </div>
                    <div className="grid gap-3 md:grid-cols-3">
                        <Link
                            href={`${basePath}/dang-ky?source=WEBSITE`}
                            className="group flex items-center justify-between gap-3 rounded-xl border border-rose-200/80 bg-rose-50/50 px-4 py-3.5 transition hover:border-rose-300 hover:bg-rose-50"
                        >
                            <div className="flex min-w-0 items-center gap-3">
                                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#b91c1c] text-white shadow-xs">
                                    <HeartHandshake size={20} />
                                </span>
                                <div className="min-w-0">
                                    <strong className="block text-sm font-bold text-slate-900">Đề nghị hỗ trợ khó khăn</strong>
                                    <span className="block text-xs text-slate-600">Gửi yêu cầu khảo sát, trợ giúp khẩn cấp</span>
                                </div>
                            </div>
                            <ArrowRight size={16} className="shrink-0 text-[#b91c1c] transition group-hover:translate-x-0.5" />
                        </Link>

                        <Link
                            href={`${basePath}/chuong-trinh#pledge`}
                            className="group flex items-center justify-between gap-3 rounded-xl border border-sky-200/80 bg-sky-50/50 px-4 py-3.5 transition hover:border-sky-300 hover:bg-sky-50"
                        >
                            <div className="flex min-w-0 items-center gap-3">
                                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#0e5a74] text-white shadow-xs">
                                    <HandHeart size={20} />
                                </span>
                                <div className="min-w-0">
                                    <strong className="block text-sm font-bold text-slate-900">Đăng ký ủng hộ chương trình</strong>
                                    <span className="block text-xs text-slate-600">Đồng hành trực tiếp theo nhu cầu vận động</span>
                                </div>
                            </div>
                            <ArrowRight size={16} className="shrink-0 text-[#0e5a74] transition group-hover:translate-x-0.5" />
                        </Link>

                        <button
                            type="button"
                            onClick={() => setFundModalOpen(true)}
                            className="group flex items-center justify-between gap-3 rounded-xl border border-teal-200/80 bg-teal-50/50 px-4 py-3.5 text-left transition hover:border-teal-300 hover:bg-teal-50"
                        >
                            <div className="flex min-w-0 items-center gap-3">
                                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#0f766e] text-white shadow-xs">
                                    <Landmark size={20} />
                                </span>
                                <div className="min-w-0">
                                    <strong className="block text-sm font-bold text-slate-900">Ủng hộ Quỹ &ldquo;Vì người nghèo&rdquo;</strong>
                                    <span className="block text-xs text-slate-600">Xem số tài khoản &amp; mã QR chính thức</span>
                                </div>
                            </div>
                            <ArrowRight size={16} className="shrink-0 text-[#0f766e] transition group-hover:translate-x-0.5" />
                        </button>
                    </div>
                </section>

                {/* Chương trình vận động đang triển khai (Front-and-center for citizens & businesses) */}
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
                            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-50 px-3.5 py-2 text-sm font-semibold !text-[#0f5c6e] ring-1 ring-teal-200/70 hover:bg-teal-100"
                        >
                            <span>Xem tất cả ({programs.length})</span>
                            <ArrowRight size={15} />
                        </Link>
                    </div>
                    {programs.length > 0 ? (
                        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                            {programs.slice(0, 6).map((program) => (
                                <article
                                    key={program.id}
                                    className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/85 bg-white shadow-xs transition hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md"
                                >
                                    <div className="h-1 w-full bg-gradient-to-r from-[#0c3547] via-[#0f766e] to-[#d97706]" aria-hidden="true" />
                                    <div className="flex flex-1 flex-col p-5">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <Tag color="cyan" className="!m-0 !rounded-full !font-semibold">
                                                {getSocialAssistanceCategoryLabel(program.category)}
                                            </Tag>
                                            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                                                <Calendar size={13} />
                                                {dayjs(program.startDate).format("DD/MM/YYYY")} – {dayjs(program.endDate).format("DD/MM/YYYY")}
                                            </span>
                                        </div>
                                        <h3 className="mt-3 line-clamp-2 text-base font-bold text-slate-900 group-hover:text-[#0f5c6e]">
                                            {program.title}
                                        </h3>
                                        <p className="mt-2 line-clamp-3 flex-1 text-sm leading-6 text-slate-600">
                                            {program.publicDescription}
                                        </p>
                                        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                                            <Link href={`${basePath}/chuong-trinh`} className="text-sm font-semibold !text-[#0f5c6e] hover:underline">
                                                Xem chi tiết &amp; văn bản
                                            </Link>
                                            <Link
                                                href={`${basePath}/chuong-trinh#pledge`}
                                                className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-bold !text-[#b91c1c] ring-1 ring-rose-200/80 hover:bg-rose-100"
                                            >
                                                <HandHeart size={14} />
                                                <span>Ủng hộ ngay</span>
                                            </Link>
                                        </div>
                                    </div>
                                </article>
                            ))}
                        </div>
                    ) : (
                        <div className="rounded-2xl border border-stone-200 bg-white py-10">
                            <Empty description="Chưa có chương trình vận động đang công khai" />
                        </div>
                    )}
                </section>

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
                            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-50 px-3.5 py-2 text-sm font-semibold !text-[#0f766e] ring-1 ring-teal-200/80 hover:bg-teal-100"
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
                                    className="flex flex-col rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs transition hover:border-teal-200 hover:shadow-md"
                                >
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="inline-flex items-center gap-1 rounded-md bg-red-50 px-2.5 py-0.5 text-xs font-bold text-[#b91c1c] ring-1 ring-red-200/70">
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
                                    <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-stone-100 pt-3">
                                        {dispatch.files?.length ? (
                                            dispatch.files.slice(0, 2).map((file) => (
                                                <Button
                                                    key={file.uuid}
                                                    size="small"
                                                    type="primary"
                                                    ghost
                                                    loading={openingFileId === file.uuid}
                                                    icon={<Download size={13} />}
                                                    onClick={() => void openDispatchFile(dispatch.id, file.uuid)}
                                                >
                                                    <span className="max-w-[180px] truncate">{file.fileName}</span>
                                                </Button>
                                            ))
                                        ) : (
                                            <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                                                <Paperclip size={12} />
                                                Xem chi tiết tại mục Công văn hỗ trợ
                                            </span>
                                        )}
                                    </div>
                                </article>
                            ))}
                        </div>
                    ) : (
                        <div className="rounded-2xl border border-stone-200 bg-white py-8">
                            <Empty description="Chưa có công văn hỗ trợ nào được công khai" />
                        </div>
                    )}
                </section>

                {/* Filter Toolbar: Year / Program / Dynamic Target Type / Status / Ward / Search */}
                <PublicAssistanceToolbar
                    title="Tra cứu bản đồ đối tượng cần hỗ trợ & an sinh TP. Cần Thơ"
                    subtitle="Lọc trực tiếp theo chương trình vận động, loại đối tượng (cầu, nhà ở, điểm trường...), trạng thái kêu gọi, xã/phường hoặc tìm kiếm"
                    layout="grid"
                >
                    <Input
                        aria-label="Tìm kiếm đối tượng, công trình hoặc hộ dân"
                        allowClear
                        prefix={<Search size={15} className="text-slate-400" />}
                        placeholder="Tìm tên cầu, nhà ở, hộ dân, địa chỉ..."
                        value={searchInput}
                        onChange={(event) => setSearchInput(event.target.value)}
                        onPressEnter={() => setSubmittedSearch(searchInput.trim())}
                    />
                    <Select
                        aria-label="Chương trình vận động"
                        allowClear
                        showSearch
                        optionFilterProp="label"
                        placeholder="Tất cả chương trình vận động"
                        value={programId}
                        options={programs.map((program) => ({ value: program.id, label: program.title }))}
                        onChange={setProgramId}
                    />
                    <Select
                        aria-label="Loại đối tượng cần hỗ trợ"
                        allowClear
                        showSearch
                        optionFilterProp="label"
                        placeholder="Tất cả loại đối tượng"
                        value={selectedTargetType}
                        options={targetTypes.map((type) => ({ value: type, label: type }))}
                        onChange={setSelectedTargetType}
                    />
                    <Select
                        aria-label="Trạng thái kêu gọi"
                        allowClear
                        placeholder="Tất cả trạng thái"
                        value={selectedTargetStatus}
                        options={[
                            { value: "NEEDING_SUPPORT", label: "Đang kêu gọi" },
                            { value: "IN_PROGRESS", label: "Đang triển khai" },
                            { value: "COMPLETED", label: "Đã hoàn thành" }
                        ]}
                        onChange={setSelectedTargetStatus}
                    />
                    <Select
                        aria-label="Địa bàn xã/phường"
                        allowClear
                        showSearch
                        optionFilterProp="label"
                        placeholder="Tất cả xã/phường"
                        value={selectedWard}
                        options={wardSelectOptions}
                        onChange={setSelectedWard}
                    />
                    <Select
                        aria-label="Năm"
                        allowClear
                        placeholder="Tất cả năm"
                        value={selectedYear}
                        options={(overview?.availableYears ?? []).map((year) => ({ value: year, label: `Năm ${year}` }))}
                        onChange={setSelectedYear}
                    />
                    <div className="flex items-center gap-2 lg:ml-auto">
                        <Button type="primary" icon={<Search size={15} />} onClick={() => setSubmittedSearch(searchInput.trim())}>
                            Tìm kiếm
                        </Button>
                        <Button icon={<RotateCcw size={15} />} onClick={handleResetFilters}>
                            Đặt lại
                        </Button>
                    </div>
                </PublicAssistanceToolbar>

                {/* 2D Leaflet Map + Right Interactive Targets & Ward Summary Panel */}
                <section id="ban-do-an-sinh" aria-label="Bản đồ an sinh 2D" className="min-w-0 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-slate-50/70 px-5 py-4">
                        <div className="flex min-w-0 items-center gap-3">
                            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-[#0f5c6e] ring-1 ring-teal-100">
                                <MapPinned size={19} />
                            </span>
                            <div className="min-w-0">
                                <h2 className="truncate text-base font-bold text-slate-900">
                                    Bản đồ số 2D · {selectedWardSummary?.wardName ?? "Thành phố Cần Thơ"}
                                </h2>
                                <p className="text-xs text-slate-500">
                                    Hiển thị {filteredTargets.length} đối tượng cần hỗ trợ — bấm vào ghim trên bản đồ để xem hình ảnh, thông số &amp; chỉ đường
                                </p>
                            </div>
                        </div>
                        <Link
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl !bg-teal-50 px-3.5 text-sm font-semibold !text-[#0f5c6e] ring-1 ring-teal-100 hover:!bg-teal-100"
                            href={`${basePath}/ban-do`}
                        >
                            <span>Mở toàn màn hình</span>
                            <ArrowRight size={15} />
                        </Link>
                    </div>

                    <Spin spinning={loading || overviewLoading}>
                        <div className="grid min-w-0 lg:grid-cols-[minmax(0,1.75fr)_minmax(350px,.95fr)]">
                            <div className="min-w-0 border-b border-slate-200/80 lg:border-b-0 lg:border-r">
                                <PublicResultsMap
                                    features={mapFeatures}
                                    items={visibleMapItems}
                                    targets={filteredTargets}
                                    focusedTargetId={focusedTargetId}
                                    onSelectTarget={(target) => {
                                        setFocusedTargetId(target.id);
                                        setDetailTarget(target);
                                    }}
                                    heightClassName="h-[460px] sm:h-[580px]"
                                />
                            </div>

                            {/* Right Side Panel: Switch between Support Targets List & Ward Summary */}
                            <aside className="flex max-h-[580px] flex-col justify-between bg-slate-50/40 p-4 sm:p-5">
                                <div className="mb-3">
                                    <Segmented
                                        block
                                        value={sidePanelMode}
                                        onChange={(val) => setSidePanelMode(val as "targets" | "ward")}
                                        options={[
                                            { label: `Đối tượng hỗ trợ (${filteredTargets.length})`, value: "targets" },
                                            { label: "Tổng hợp địa bàn", value: "ward" }
                                        ]}
                                    />
                                </div>

                                {sidePanelMode === "targets" ? (
                                    <div className="flex flex-1 flex-col overflow-hidden">
                                        {filteredTargets.length > 0 ? (
                                            <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
                                                {filteredTargets.map((target) => (
                                                    <article
                                                        key={target.id}
                                                        onClick={() => setFocusedTargetId(target.id)}
                                                        className={`cursor-pointer rounded-xl border bg-white p-3 transition hover:border-teal-300 hover:shadow-xs ${
                                                            focusedTargetId === target.id
                                                                ? "border-[#0f5c6e] ring-1 ring-teal-200"
                                                                : "border-slate-200/90"
                                                        }`}
                                                    >
                                                        <div className="flex items-start gap-3">
                                                            {target.coverImageUrl ? (
                                                                // eslint-disable-next-line @next/next/no-img-element
                                                                <img
                                                                    src={target.coverImageUrl}
                                                                    alt={target.name}
                                                                    className="h-16 w-20 shrink-0 rounded-lg border border-slate-200 object-cover"
                                                                />
                                                            ) : (
                                                                <span className="grid h-16 w-20 shrink-0 place-items-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-slate-400">
                                                                    <ImageIcon size={18} />
                                                                </span>
                                                            )}
                                                            <div className="min-w-0 flex-1">
                                                                <div className="flex flex-wrap items-center gap-1">
                                                                    <Tag color="cyan" className="!m-0 text-[11px]">{target.targetType}</Tag>
                                                                    <Tag color={TARGET_STATUS_COLORS[target.status]} className="!m-0 text-[11px]">
                                                                        {TARGET_STATUS_LABELS[target.status]}
                                                                    </Tag>
                                                                </div>
                                                                <h3 className="mt-1 line-clamp-1 text-sm font-bold text-slate-900">
                                                                    {target.name}
                                                                </h3>
                                                                <p className="line-clamp-1 text-xs text-slate-500">
                                                                    <MapPin size={11} className="mr-1 inline text-red-600" />
                                                                    {[target.wardName, target.address].filter(Boolean).join(" · ") || target.programTitle}
                                                                </p>
                                                                <div className="mt-1.5 flex items-center justify-between gap-2">
                                                                    <span className="text-xs font-bold text-[#b91c1c]">
                                                                        {target.estimatedBudget
                                                                            ? `${target.estimatedBudget.toLocaleString("vi-VN")} đ`
                                                                            : target.quantityLabel || "Xem chi tiết"}
                                                                    </span>
                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            setDetailTarget(target);
                                                                        }}
                                                                        className="text-xs font-semibold text-[#0f5c6e] hover:underline"
                                                                    >
                                                                        Chi tiết &amp; ảnh →
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </article>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white p-6">
                                                <Empty description="Chưa có đối tượng hỗ trợ phù hợp bộ lọc" />
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className="flex flex-1 flex-col justify-between overflow-y-auto">
                                        <div className="space-y-4">
                                            <div>
                                                <p className="text-xs font-semibold uppercase tracking-wide text-[#0f5c6e]">
                                                    Thông tin địa bàn
                                                </p>
                                                <h3 className="mt-1 text-lg font-bold text-slate-900">
                                                    {selectedWardSummary?.wardName ?? "Toàn Thành phố Cần Thơ"}
                                                </h3>
                                            </div>

                                            <div className="grid grid-cols-3 gap-2.5">
                                                <div className="rounded-xl border border-rose-100 bg-rose-50/70 p-3">
                                                    <p className="text-[11px] font-medium text-rose-700">Hộ nghèo</p>
                                                    <p className="mt-1 text-xl font-bold text-rose-800">
                                                        {(selectedWardSummary?.poorCount ?? 0).toLocaleString("vi-VN")}
                                                    </p>
                                                </div>
                                                <div className="rounded-xl border border-amber-100 bg-amber-50/70 p-3">
                                                    <p className="text-[11px] font-medium text-amber-700">Cận nghèo</p>
                                                    <p className="mt-1 text-xl font-bold text-amber-800">
                                                        {(selectedWardSummary?.nearPoorCount ?? 0).toLocaleString("vi-VN")}
                                                    </p>
                                                </div>
                                                <div className="rounded-xl border border-purple-100 bg-purple-50/70 p-3">
                                                    <p className="text-[11px] font-medium text-purple-700">Yếu thế</p>
                                                    <p className="mt-1 text-xl font-bold text-purple-800">
                                                        {(selectedWardSummary?.vulnerableCount ?? 0).toLocaleString("vi-VN")}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-2 gap-2.5">
                                                <div className="rounded-xl border border-teal-100 bg-white p-3.5 shadow-xs">
                                                    <p className="text-xs text-slate-500">Đã hỗ trợ</p>
                                                    <p className="mt-1 text-xl font-bold text-teal-700">
                                                        {(selectedWardSummary?.supportedCount ?? 0).toLocaleString("vi-VN")} hộ
                                                    </p>
                                                </div>
                                                <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
                                                    <p className="text-xs text-slate-500">Chưa hỗ trợ</p>
                                                    <p className="mt-1 text-xl font-bold text-slate-800">
                                                        {(selectedWardSummary?.unsupportedCount ?? 0).toLocaleString("vi-VN")} hộ
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="text-xs font-medium text-slate-600">Chương trình đang vận động</span>
                                                    <Tag color="cyan" className="!m-0 font-semibold">
                                                        {(selectedWardSummary?.activeProgramsCount ?? programs.length).toLocaleString("vi-VN")} chương trình
                                                    </Tag>
                                                </div>
                                            </div>

                                            {submittedSearch ? (
                                                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                                                    <p className="mb-2 text-xs font-semibold text-slate-700">
                                                        Kết quả tra cứu hộ dân (đã ẩn thông tin định danh): {(overview?.maskedHouseholds ?? []).length}
                                                    </p>
                                                    {(overview?.maskedHouseholds ?? []).length > 0 ? (
                                                        <div className="max-h-40 space-y-2 overflow-y-auto pr-1">
                                                            {(overview?.maskedHouseholds ?? []).slice(0, 15).map((item) => (
                                                                <div key={item.id} className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs">
                                                                    <div className="flex items-center justify-between gap-2">
                                                                        <span className="font-semibold text-slate-900">{item.fullName}</span>
                                                                        <Tag color={povertyTypeColor(item.povertyType)} className="!m-0">
                                                                            {povertyTypeLabel(item.povertyType)}
                                                                        </Tag>
                                                                    </div>
                                                                    <p className="mt-0.5 text-slate-500">
                                                                        {[item.areaName, item.wardName].filter(Boolean).join(" · ")} ·{" "}
                                                                        {item.supported ? "Đã hỗ trợ" : "Chưa hỗ trợ"}
                                                                    </p>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <p className="text-xs text-slate-500">Không tìm thấy hộ phù hợp.</p>
                                                    )}
                                                </div>
                                            ) : null}
                                        </div>

                                        <div className="mt-4 border-t border-slate-200 pt-3">
                                            <Button
                                                type="primary"
                                                block
                                                size="large"
                                                icon={<Info size={16} />}
                                                onClick={() => setWardDetailModalOpen(true)}
                                            >
                                                Xem tổng hợp chi tiết địa bàn
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </aside>
                        </div>
                    </Spin>
                </section>
            </div>

            {/* Modal: Quỹ Vì người nghèo (Bank & QR + Pledge button) */}
            <Modal
                title='Ủng hộ Quỹ "Vì người nghèo" TP. Cần Thơ'
                open={fundModalOpen}
                onCancel={() => setFundModalOpen(false)}
                footer={
                    <div className="flex flex-wrap justify-end gap-2">
                        <Button onClick={() => setFundModalOpen(false)}>Đóng</Button>
                        <Link href={`${basePath}/chuong-trinh#pledge`}>
                            <Button type="primary" icon={<HandHeart size={15} />}>
                                Đăng ký thông tin ủng hộ
                            </Button>
                        </Link>
                    </div>
                }
                width={560}
            >
                <div className="space-y-4">
                    <Alert
                        type="info"
                        showIcon
                        message="Thông tin chuyển khoản chính thức của Ủy ban MTTQ Việt Nam TP. Cần Thơ"
                    />
                    <dl className="space-y-3 rounded-xl border border-stone-200 bg-stone-50 p-4 text-sm">
                        <div>
                            <dt className="text-xs text-slate-500">Đơn vị thụ hưởng</dt>
                            <dd className="mt-0.5 font-semibold text-slate-900">{overview?.fundAccount.accountName}</dd>
                        </div>
                        <div>
                            <dt className="text-xs text-slate-500">Ngân hàng / Kho bạc</dt>
                            <dd className="mt-0.5 font-medium text-slate-800">{overview?.fundAccount.bankName}</dd>
                        </div>
                        <div>
                            <dt className="text-xs text-slate-500">Số tài khoản</dt>
                            <dd className="mt-0.5">
                                <Typography.Text copyable strong className="font-mono text-base text-teal-700">
                                    {overview?.fundAccount.accountNumber}
                                </Typography.Text>
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs text-slate-500">Nội dung chuyển khoản gợi ý</dt>
                            <dd className="mt-0.5">
                                <Typography.Text copyable className="text-slate-800">
                                    {overview?.fundAccount.transferNote}
                                </Typography.Text>
                            </dd>
                        </div>
                    </dl>
                    {overview?.fundAccount.qrImageUrl ? (
                        <div className="flex flex-col items-center rounded-xl border border-stone-200 bg-white p-4">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={overview.fundAccount.qrImageUrl}
                                alt="Mã QR Quỹ Vì người nghèo"
                                className="max-h-56 w-auto rounded-lg object-contain"
                            />
                            <span className="mt-2 text-xs text-slate-500">Quét mã QR bằng ứng dụng ngân hàng</span>
                        </div>
                    ) : null}
                </div>
            </Modal>

            {/* Modal: Thông tin chi tiết địa bàn */}
            <Modal
                title={`Thông tin chi tiết · ${selectedWardSummary?.wardName ?? "Thành phố Cần Thơ"}`}
                open={wardDetailModalOpen}
                onCancel={() => setWardDetailModalOpen(false)}
                footer={<Button type="primary" onClick={() => setWardDetailModalOpen(false)}>Đóng</Button>}
                width={760}
            >
                <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div className="rounded-lg bg-rose-50 p-3">
                            <p className="text-xs text-rose-700">Hộ nghèo</p>
                            <p className="mt-1 text-lg font-bold text-rose-800">{(selectedWardSummary?.poorCount ?? 0).toLocaleString("vi-VN")}</p>
                        </div>
                        <div className="rounded-lg bg-amber-50 p-3">
                            <p className="text-xs text-amber-700">Cận nghèo</p>
                            <p className="mt-1 text-lg font-bold text-amber-800">{(selectedWardSummary?.nearPoorCount ?? 0).toLocaleString("vi-VN")}</p>
                        </div>
                        <div className="rounded-lg bg-teal-50 p-3">
                            <p className="text-xs text-teal-700">Đã hỗ trợ</p>
                            <p className="mt-1 text-lg font-bold text-teal-800">{(selectedWardSummary?.supportedCount ?? 0).toLocaleString("vi-VN")}</p>
                        </div>
                        <div className="rounded-lg bg-stone-100 p-3">
                            <p className="text-xs text-slate-600">Chưa hỗ trợ</p>
                            <p className="mt-1 text-lg font-bold text-slate-800">{(selectedWardSummary?.unsupportedCount ?? 0).toLocaleString("vi-VN")}</p>
                        </div>
                    </div>

                    <Table
                        rowKey="wardCode"
                        size="small"
                        pagination={{ pageSize: 8, hideOnSinglePage: true }}
                        dataSource={
                            selectedWard
                                ? (overview?.wardSummaries ?? []).filter((w) => w.wardCode === selectedWard)
                                : (overview?.wardSummaries ?? [])
                        }
                        columns={[
                            { title: "Xã / Phường", dataIndex: "wardName", key: "wardName" },
                            { title: "Hộ nghèo", dataIndex: "poorCount", key: "poorCount", align: "right" },
                            { title: "Cận nghèo", dataIndex: "nearPoorCount", key: "nearPoorCount", align: "right" },
                            { title: "Yếu thế", dataIndex: "vulnerableCount", key: "vulnerableCount", align: "right" },
                            { title: "Đã hỗ trợ", dataIndex: "supportedCount", key: "supportedCount", align: "right" },
                            { title: "Chưa hỗ trợ", dataIndex: "unsupportedCount", key: "unsupportedCount", align: "right" }
                        ]}
                    />

                    <div className="flex items-center justify-between rounded-lg border border-red-100 bg-red-50/50 px-4 py-3 text-sm">
                        <span className="flex items-center gap-2 font-medium text-slate-700">
                            <Banknote size={16} className="text-[#b91c1c]" />
                            Tổng kinh phí hỗ trợ đã ghi nhận:
                        </span>
                        <strong className="text-[#b91c1c]">
                            {(overview?.totals.totalSupportAmount ?? 0).toLocaleString("vi-VN")} đ
                        </strong>
                    </div>
                </div>
            </Modal>
            <PublicTargetDetailModal
                slug={slug}
                target={detailTarget}
                open={Boolean(detailTarget)}
                onClose={() => setDetailTarget(null)}
            />
        </PublicAssistanceLayout>
    );
}

function HeroKpiCard({
    icon,
    iconTone,
    label,
    value,
    detailHref
}: {
    icon: React.ReactNode;
    iconTone: string;
    label: string;
    value: string;
    detailHref: string;
}) {
    return (
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/85 bg-white/95 p-4 shadow-md shadow-slate-900/5 backdrop-blur-md transition hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-lg">
            <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600">{label}</span>
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${iconTone}`}>{icon}</span>
            </div>
            <p className="mt-2.5 text-2xl font-extrabold tabular-nums text-slate-900 sm:text-3xl">{value}</p>
            <Link
                href={detailHref}
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold !text-[#0f5c6e] hover:!text-[#0f766e] hover:underline"
            >
                <span>Xem chi tiết</span>
                <ArrowRight size={12} />
            </Link>
        </div>
    );
}
