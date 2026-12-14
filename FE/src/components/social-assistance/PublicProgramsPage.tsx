"use client";

import canThoBoundaryGeoJson from "@/components/poverty/command-dashboard/data/cantho.json";
import { endpoints } from "@/lib/endpoints";
import { publicApiGet } from "@/lib/public-api";
import { getSocialAssistanceCategoryLabel } from "@/lib/social-assistance-utils";
import type {
    SocialAssistanceProgram,
    SocialAssistanceProgramTarget
} from "@/types/social-assistance";
import { Alert, Button, Empty, Input, Pagination, Segmented, Select, Spin, Tag } from "antd";
import type { FeatureCollection, Geometry } from "geojson";
import dayjs from "dayjs";
import {
    ArrowRight,
    Banknote,
    Calendar,
    Eye,
    FileText,
    FolderHeart,
    HandCoins,
    MapPin,
    MapPinned,
    Newspaper,
    RotateCcw,
    Search,
    SlidersHorizontal,
    Star,
    Target,
    X
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { PublicAssistanceLayout } from "./SocialAssistanceLayout";

type Props = { slug: string };
type ProgramResponse = { items: SocialAssistanceProgram[] };
type BoundaryProperties = { adcode?: number; name?: string; parent?: { adcode?: number } };
const WARD_BOUNDARIES = canThoBoundaryGeoJson as FeatureCollection<Geometry, BoundaryProperties>;
const WARD_NAMES = new Map(
    WARD_BOUNDARIES.features.map((feature) => [
        String(feature.properties?.adcode ?? ""),
        String(feature.properties?.name ?? "")
    ])
);

export default function PublicProgramsPage({ slug }: Props) {
    const [programs, setPrograms] = useState<SocialAssistanceProgram[]>([]);
    const [targets, setTargets] = useState<SocialAssistanceProgramTarget[]>([]);
    const [targetTypes, setTargetTypes] = useState<string[]>([]);
    const [loadedSlug, setLoadedSlug] = useState<string | null>(null);
    const [programLoadError, setProgramLoadError] = useState<string | null>(null);

    const [search, setSearch] = useState("");
    const [categoryFilter, setCategoryFilter] = useState<string>();
    const [selectedTargetType, setSelectedTargetType] = useState<string>();
    const [selectedWard, setSelectedWard] = useState<string>();
    const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
    const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(6);
    const listTopRef = useRef<HTMLDivElement | null>(null);

    const loading = loadedSlug !== slug;
    const basePath = `/an-sinh/${encodeURIComponent(slug)}`;

    useEffect(() => {
        let active = true;
        void Promise.allSettled([
            publicApiGet<ProgramResponse>(endpoints.socialAssistance.publicPrograms(slug)),
            publicApiGet<{ items: SocialAssistanceProgramTarget[]; targetTypes?: string[] }>(
                endpoints.socialAssistance.publicTargets(slug)
            )
        ]).then(([programResult, targetsResult]) => {
            if (!active) return;
            if (programResult.status === "fulfilled") {
                setPrograms(programResult.value.items ?? []);
                setProgramLoadError(null);
            } else {
                setProgramLoadError(
                    programResult.reason instanceof Error ? programResult.reason.message : "Không thể tải chương trình."
                );
            }
            if (targetsResult.status === "fulfilled") {
                setTargets(targetsResult.value.items ?? []);
                setTargetTypes(targetsResult.value.targetTypes ?? []);
            }
            setLoadedSlug(slug);
        });
        return () => { active = false; };
    }, [slug]);

    const categoryOptions = useMemo(
        () =>
            [...new Set(programs.map((program) => program.category))].map((category) => ({
                value: category,
                label: getSocialAssistanceCategoryLabel(category)
            })),
        [programs]
    );

    const wardOptions = useMemo(() => {
        const codes = new Set<string>();
        for (const target of targets) if (target.wardCode) codes.add(target.wardCode);
        return [...codes]
            .map((code) => ({ value: code, label: WARD_NAMES.get(code) || `Xã/phường ${code}` }))
            .sort((a, b) => a.label.localeCompare(b.label, "vi"));
    }, [targets]);

    const visiblePrograms = useMemo(() => {
        const keyword = search.trim().toLocaleLowerCase("vi");
        return programs
            .filter((program) => {
                if (categoryFilter && program.category !== categoryFilter) return false;
                const programTargets = targets.filter((t) => t.programId === program.id);
                if (selectedTargetType && !programTargets.some((t) => t.targetType === selectedTargetType)) {
                    return false;
                }
                if (selectedWard && !programTargets.some((t) => t.wardCode === selectedWard)) {
                    return false;
                }
                if (!keyword) return true;
                const targetText = programTargets.map((t) => `${t.name} ${t.targetType} ${t.address ?? ""}`).join(" ");
                return `${program.title} ${program.publicDescription} ${program.eligibilitySummary} ${targetText}`
                    .toLocaleLowerCase("vi")
                    .includes(keyword);
            })
            .sort((a, b) => Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured)));
    }, [categoryFilter, programs, search, selectedTargetType, selectedWard, targets]);

    const visibleProgramIds = useMemo(
        () => new Set(visiblePrograms.map((p) => p.id)),
        [visiblePrograms]
    );

    const totalPages = Math.max(1, Math.ceil(visiblePrograms.length / pageSize));
    const safeCurrentPage = Math.min(currentPage, totalPages);
    const paginatedPrograms = useMemo(() => {
        const start = (safeCurrentPage - 1) * pageSize;
        return visiblePrograms.slice(start, start + pageSize);
    }, [visiblePrograms, safeCurrentPage, pageSize]);

    const visibleTargets = useMemo(
        () => targets.filter((t) => visibleProgramIds.has(t.programId)),
        [targets, visibleProgramIds]
    );

    const liveFundraising = useMemo(() => {
        let totalEstimatedBudget = 0;
        let totalRaisedAmount = 0;
        let confirmedPledgeCount = 0;
        for (const program of visiblePrograms) {
            const pTargets = visibleTargets.filter((t) => t.programId === program.id);
            const targetBudget = program.targetEstimatedBudget
                ?? pTargets.reduce((sum, t) => sum + (t.estimatedBudget ?? 0), 0);
            const pledgeAmount = program.confirmedPledgeAmount ?? 0;
            totalEstimatedBudget += targetBudget;
            totalRaisedAmount += pledgeAmount;
            confirmedPledgeCount += program.confirmedPledgeCount ?? 0;
        }
        return {
            programCount: visiblePrograms.length,
            targetCount: visibleTargets.length,
            totalEstimatedBudget,
            totalRaisedAmount,
            confirmedPledgeCount
        };
    }, [visiblePrograms, visibleTargets]);

    const activeFilterCount =
        Number(Boolean(categoryFilter)) +
        Number(Boolean(selectedTargetType)) +
        Number(Boolean(selectedWard));

    return (
        <PublicAssistanceLayout
            slug={slug}
            title="Chương trình vận động an sinh xã hội"
            hidePageHeader
        >
            <div className="space-y-3 sm:space-y-6">
                {/* Unified Bronze-Drum Banner Card (compact on mobile with inline stats, full on tablet/desktop) */}
                <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#57180f] via-[#8c2814] to-[#bd4418] px-4 py-3.5 text-white shadow-md shadow-orange-950/15 sm:px-6 sm:py-5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src="/images/cantho/trong-dong.webp"
                        alt=""
                        aria-hidden="true"
                        width={352}
                        height={352}
                        loading="lazy"
                        decoding="async"
                        className="pointer-events-none absolute -right-10 top-1/2 h-44 w-44 -translate-y-1/2 select-none object-contain opacity-[0.28] brightness-150 sm:-right-12 sm:h-88 sm:w-88 sm:opacity-[0.30]"
                    />

                    <div className="relative z-10 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4">
                        <div className="flex items-center justify-between gap-2.5 sm:block sm:space-y-1">
                            <div className="min-w-0">
                                <p className="!m-0 text-[10px] font-semibold uppercase tracking-wider text-amber-200 sm:text-xs">
                                    Chung tay vì cộng đồng TP. Cần Thơ
                                </p>
                                <h1 className="!m-0 mt-0.5 truncate text-base font-bold text-white sm:text-xl">
                                    Chương trình vận động an sinh xã hội
                                </h1>
                                <p className="!m-0 mt-1 hidden text-sm text-slate-100/90 sm:block">
                                    Chọn chương trình để xem danh sách đối tượng cần hỗ trợ, văn bản chính thức hoặc chuyển sang trang đăng ký ủng hộ riêng.
                                </p>
                            </div>
                            <Link
                                href={`${basePath}/ung-ho`}
                                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl !bg-white px-3 py-1.5 text-xs font-bold !text-[#7c1d12] shadow-sm transition active:scale-[0.98] sm:hidden"
                            >
                                <HandCoins size={14} className="text-[#c81e1e]" />
                                <span>Ủng hộ</span>
                            </Link>
                        </div>

                        {/* Mobile compact single-row stats inside the card */}
                        <div className="flex flex-nowrap items-center justify-between gap-2 overflow-x-auto whitespace-nowrap border-t border-white/15 pt-2 text-[10.5px] text-amber-100/95 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:hidden">
                            <span className="shrink-0">
                                <strong className="font-bold text-white">{liveFundraising.programCount}</strong> chương trình
                            </span>
                            <span className="shrink-0 text-white/35">·</span>
                            <span className="shrink-0">
                                <strong className="font-bold text-white">{liveFundraising.targetCount}</strong> đối tượng
                            </span>
                            <span className="shrink-0 text-white/35">·</span>
                            <span className="shrink-0">
                                Nhu cầu{" "}
                                <strong className="font-bold text-white">
                                    {formatCurrency(liveFundraising.totalEstimatedBudget)}
                                </strong>
                            </span>
                            <span className="shrink-0 text-white/35">·</span>
                            <span className="shrink-0">
                                Vận động{" "}
                                <strong className="font-bold text-amber-200">
                                    {formatCurrency(liveFundraising.totalRaisedAmount)}
                                </strong>
                            </span>
                        </div>

                        {/* Desktop / Tablet action buttons */}
                        <div className="hidden flex-wrap gap-2.5 sm:flex">
                            <Link
                                href={`${basePath}/ban-do`}
                                className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold !text-white ring-1 ring-white/25 backdrop-blur-xs transition hover:bg-white/25"
                            >
                                <MapPinned size={16} />
                                <span>Xem trên Bản đồ số</span>
                            </Link>
                            <Link
                                href={`${basePath}/ung-ho`}
                                className="inline-flex items-center gap-2 rounded-xl !bg-white px-4 py-2.5 text-sm font-bold !text-[#7c1d12] shadow-md transition hover:!bg-amber-50"
                            >
                                <HandCoins size={16} className="text-[#c81e1e]" />
                                <span>Đăng ký ủng hộ ngay</span>
                            </Link>
                        </div>
                    </div>
                </section>

                {/* Desktop / Tablet 4 KPI Cards */}
                <section aria-label="Tổng quan chương trình" className="hidden grid-cols-2 gap-3.5 sm:grid lg:grid-cols-4">
                    <ProgramMetric
                        icon={<FolderHeart size={18} />}
                        iconTone="bg-orange-50 text-[#b93815] ring-orange-200/70"
                        label="Chương trình đang vận động"
                        value={liveFundraising.programCount.toLocaleString("vi-VN")}
                        detail="Đang tiếp nhận ủng hộ"
                        tone="text-[#b93815]"
                    />
                    <ProgramMetric
                        icon={<MapPin size={18} />}
                        iconTone="bg-rose-50 text-[#b91c1c] ring-rose-100"
                        label="Đối tượng cần hỗ trợ"
                        value={liveFundraising.targetCount.toLocaleString("vi-VN")}
                        detail="Công trình, hộ dân cần trợ giúp"
                        tone="text-[#b91c1c]"
                    />
                    <ProgramMetric
                        icon={<Target size={18} />}
                        iconTone="bg-amber-50 text-amber-700 ring-amber-100"
                        label="Tổng nhu cầu kinh phí"
                        value={formatCurrency(liveFundraising.totalEstimatedBudget)}
                        detail="Tổng hợp từ các đối tượng kêu gọi"
                        tone="text-slate-900"
                    />
                    <ProgramMetric
                        icon={<Banknote size={18} />}
                        iconTone="bg-emerald-50 text-emerald-700 ring-emerald-100"
                        label="Kinh phí đã vận động"
                        value={formatCurrency(liveFundraising.totalRaisedAmount)}
                        detail={
                            liveFundraising.confirmedPledgeCount > 0
                                ? `Gồm ${liveFundraising.confirmedPledgeCount} lượt ủng hộ đã tiếp nhận`
                                : "Từ đối tượng & ủng hộ đã tiếp nhận"
                        }
                        tone="text-emerald-700"
                    />
                </section>

                {/* Responsive Filter Bar (Single compact row on mobile, collapsible extra filters) */}
                <section aria-label="Lọc chương trình" className="rounded-2xl border border-slate-200/85 bg-white p-3 shadow-xs sm:p-4">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
                        <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-4">
                            <Input
                                aria-label="Tìm chương trình"
                                prefix={<Search size={15} className="text-slate-400" />}
                                allowClear
                                placeholder="Tìm chương trình, đối tượng..."
                                value={search}
                                onChange={(e) => {
                                    setSearch(e.target.value);
                                    setCurrentPage(1);
                                }}
                            />
                            <Button
                                type={mobileFiltersOpen || activeFilterCount > 0 ? "primary" : "default"}
                                ghost={activeFilterCount > 0 && !mobileFiltersOpen}
                                icon={mobileFiltersOpen ? <X size={15} /> : <SlidersHorizontal size={15} />}
                                onClick={() => setMobileFiltersOpen((prev) => !prev)}
                                className="shrink-0 sm:!hidden"
                                aria-expanded={mobileFiltersOpen}
                                aria-label="Mở bộ lọc nâng cao"
                            >
                                Lọc{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
                            </Button>
                        </div>

                        <div className={`${mobileFiltersOpen ? "block" : "hidden"} sm:block lg:col-span-3`}>
                            <Select
                                aria-label="Lĩnh vực hỗ trợ"
                                allowClear
                                className="w-full"
                                placeholder="Tất cả lĩnh vực"
                                value={categoryFilter}
                                options={categoryOptions}
                                onChange={(val) => {
                                    setCategoryFilter(val);
                                    setCurrentPage(1);
                                }}
                            />
                        </div>
                        <div className={`${mobileFiltersOpen ? "block" : "hidden"} sm:block lg:col-span-2`}>
                            <Select
                                aria-label="Loại đối tượng hỗ trợ"
                                allowClear
                                showSearch
                                optionFilterProp="label"
                                className="w-full"
                                placeholder="Loại đối tượng"
                                value={selectedTargetType}
                                options={targetTypes.map((t) => ({ value: t, label: t }))}
                                onChange={(val) => {
                                    setSelectedTargetType(val);
                                    setCurrentPage(1);
                                }}
                            />
                        </div>
                        <div className={`${mobileFiltersOpen ? "block" : "hidden"} sm:block lg:col-span-3`}>
                            <Select
                                aria-label="Địa bàn xã/phường"
                                allowClear
                                showSearch
                                optionFilterProp="label"
                                className="w-full"
                                placeholder="Tất cả xã/phường"
                                value={selectedWard}
                                options={wardOptions}
                                onChange={(val) => {
                                    setSelectedWard(val);
                                    setCurrentPage(1);
                                }}
                            />
                        </div>
                    </div>

                    <div
                        className={`${
                            mobileFiltersOpen || activeFilterCount > 0 || Boolean(search) ? "mt-2.5 flex border-t border-slate-100 pt-2.5" : "hidden"
                        } flex-wrap items-center justify-between gap-2 sm:mt-3 sm:flex sm:border-t sm:border-slate-100 sm:pt-3`}
                    >
                        <span className="inline-flex items-center rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-[#b93815] ring-1 ring-orange-200/70">
                            Hiển thị {visiblePrograms.length} / {programs.length} chương trình
                        </span>
                        <div className="flex items-center gap-2">
                            <div className="hidden md:block">
                                <Segmented
                                    aria-label="Kiểu hiển thị"
                                    value={viewMode}
                                    options={[
                                        { value: "cards", label: "Lưới thẻ" },
                                        { value: "table", label: "Danh sách" }
                                    ]}
                                    onChange={(val) => setViewMode(val as "cards" | "table")}
                                />
                            </div>
                            <Button
                                size="small"
                                icon={<RotateCcw size={14} />}
                                onClick={() => {
                                    setSearch("");
                                    setCategoryFilter(undefined);
                                    setSelectedTargetType(undefined);
                                    setSelectedWard(undefined);
                                    setCurrentPage(1);
                                }}
                            >
                                Đặt lại
                            </Button>
                        </div>
                    </div>
                </section>

                <div ref={listTopRef} className="scroll-mt-24">
                    <Spin spinning={loading}>
                        {programLoadError ? (
                            <Alert
                                type="error"
                                showIcon
                                message="Không thể tải danh sách chương trình"
                                description={programLoadError}
                                className="!rounded-xl"
                            />
                        ) : visiblePrograms.length === 0 ? (
                            <div className="rounded-2xl border border-slate-200/80 bg-white py-14">
                                <Empty description="Không có chương trình phù hợp với bộ lọc" />
                            </div>
                        ) : (
                            <div className="space-y-5">
                                <div className={viewMode === "cards" ? "grid gap-5 md:grid-cols-2 lg:grid-cols-3" : "space-y-4"}>
                                    {paginatedPrograms.map((program) => {
                                        const programTargets = targets.filter((t) => t.programId === program.id);
                                        const detailUrl = `${basePath}/chuong-trinh/${encodeURIComponent(program.id)}`;
                                        const pledgeUrl = `${basePath}/ung-ho?programId=${encodeURIComponent(program.id)}`;
                                        const featured = Boolean(program.isFeatured);
                                        return (
                                            <article
                                                key={program.id}
                                                className={`group relative flex min-w-0 cursor-pointer flex-col overflow-hidden rounded-2xl border shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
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
                                                            <Tag color="cyan" className="!m-0 !rounded-full !font-semibold">
                                                                {getSocialAssistanceCategoryLabel(program.category)}
                                                            </Tag>
                                                        </div>
                                                        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                                                            <Calendar size={13} />
                                                            {dayjs(program.startDate).format("DD/MM/YYYY")} – {dayjs(program.endDate).format("DD/MM/YYYY")}
                                                        </span>
                                                    </div>

                                            <Link href={detailUrl} className="mt-3 block after:absolute after:inset-0 focus:outline-none">
                                                <h3 className="text-base font-bold leading-snug text-slate-900 transition-colors group-hover:text-[#b93815]">
                                                    {program.title}
                                                </h3>
                                            </Link>

                                            {programTargets.length > 0 || (program.linkedDispatches?.length ?? 0) > 0 || (program.newsCount ?? 0) > 0 ? (
                                                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                                    {programTargets.length > 0 ? (
                                                        <span className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-[#b91c1c]">
                                                            <MapPin size={12} />
                                                            {programTargets.length} đối tượng cần hỗ trợ
                                                        </span>
                                                    ) : null}
                                                    {(program.linkedDispatches?.length ?? 0) > 0 ? (
                                                        <span className="inline-flex items-center gap-1 rounded-lg bg-orange-50 px-2.5 py-1 text-xs font-semibold text-[#b93815] ring-1 ring-orange-200/70">
                                                            <FileText size={12} />
                                                            {program.linkedDispatches!.length} công văn đính kèm
                                                        </span>
                                                    ) : null}
                                                    {(program.newsCount ?? 0) > 0 ? (
                                                        <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200/70">
                                                            <Newspaper size={12} />
                                                            {program.newsCount} tin triển khai
                                                        </span>
                                                    ) : null}
                                                </div>
                                            ) : null}

                                            <p className="mt-2.5 line-clamp-3 flex-1 text-sm leading-6 text-slate-600">
                                                {program.publicDescription}
                                            </p>

                                            {(program.targetEstimatedBudget ?? 0) > 0 || (program.confirmedPledgeAmount ?? 0) > 0 ? (
                                                <div className="mt-3 rounded-xl border border-orange-100 bg-orange-50/40 px-3 py-2 text-xs">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="text-slate-600">
                                                            Đã tiếp nhận:{" "}
                                                            <strong className="text-emerald-700">
                                                                {formatCurrency(program.confirmedPledgeAmount ?? 0)}
                                                            </strong>
                                                        </span>
                                                        {(program.targetEstimatedBudget ?? 0) > 0 ? (
                                                            <span className="text-slate-500">
                                                                Dự kiến: <strong className="text-slate-800">{formatCurrency(program.targetEstimatedBudget ?? 0)}</strong>
                                                            </span>
                                                        ) : null}
                                                    </div>
                                                    {(program.targetEstimatedBudget ?? 0) > 0 ? (() => {
                                                        const pct = Math.round(((program.confirmedPledgeAmount ?? 0) / (program.targetEstimatedBudget ?? 1)) * 100);
                                                        const fillClass = pct >= 100 ? "bg-emerald-500" : pct >= 60 ? "bg-[#0f766e]" : pct >= 25 ? "bg-amber-500" : pct > 0 ? "bg-orange-500" : "bg-slate-300";
                                                        return (
                                                            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                                                                <div
                                                                    className={`h-full rounded-full transition-all ${fillClass}`}
                                                                    style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                                                                />
                                                            </div>
                                                        );
                                                    })() : null}
                                                </div>
                                            ) : null}

                                            <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs leading-5 ring-1 ring-slate-200/60">
                                                <span className="font-semibold text-slate-700">Đối tượng thụ hưởng: </span>
                                                <span className="text-slate-600">{program.eligibilitySummary}</span>
                                            </div>

                                            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                                                <Link
                                                    href={detailUrl}
                                                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold !text-slate-800 transition hover:border-orange-200 hover:bg-orange-50 hover:!text-[#b93815]"
                                                >
                                                    <Eye size={14} />
                                                    <span>Xem chi tiết</span>
                                                    <ArrowRight size={13} />
                                                </Link>
                                                <Link
                                                    href={pledgeUrl}
                                                    className="relative z-10 inline-flex items-center gap-1.5 rounded-xl !bg-[#c81e1e] px-3.5 py-2 text-xs font-bold !text-white shadow-sm shadow-red-900/20 transition hover:!bg-[#a61818] hover:shadow-md"
                                                >
                                                    <HandCoins size={14} />
                                                    <span>Đăng ký ủng hộ</span>
                                                </Link>
                                            </div>
                                        </div>
                                    </article>
                                    );
                                })}
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/85 bg-white px-4 py-3 shadow-xs">
                                    <span className="text-xs font-medium text-slate-500">
                                        Hiển thị{" "}
                                        <strong className="text-slate-800">
                                            {(safeCurrentPage - 1) * pageSize + 1}–
                                            {Math.min(safeCurrentPage * pageSize, visiblePrograms.length)}
                                        </strong>{" "}
                                        trong tổng số <strong className="text-slate-800">{visiblePrograms.length}</strong> chương trình
                                    </span>
                                    <Pagination
                                        current={safeCurrentPage}
                                        pageSize={pageSize}
                                        total={visiblePrograms.length}
                                        showSizeChanger
                                        pageSizeOptions={["6", "12", "18", "24"]}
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
                        )}
                    </Spin>
                </div>
            </div>
        </PublicAssistanceLayout>
    );
}

function ProgramMetric({
    icon,
    iconTone,
    label,
    value,
    detail,
    tone
}: {
    icon?: ReactNode;
    iconTone?: string;
    label: string;
    value: string;
    detail: string;
    tone: string;
}) {
    return (
        <article className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
            <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-500">{label}</p>
                {icon ? (
                    <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ring-1 ${iconTone ?? "bg-slate-50 text-slate-600 ring-slate-200"}`}>
                        {icon}
                    </span>
                ) : null}
            </div>
            <p className={`mt-2.5 break-words text-xl font-bold tabular-nums sm:text-2xl ${tone}`}>{value}</p>
            <p className="mt-1 text-xs text-slate-500">{detail}</p>
        </article>
    );
}

function formatCurrency(value: number): string {
    return new Intl.NumberFormat("vi-VN", {
        style: "currency",
        currency: "VND",
        notation: "compact",
        maximumFractionDigits: 1
    }).format(value);
}
