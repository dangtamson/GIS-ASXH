"use client";

import canThoBoundaryGeoJson from "@/components/poverty/command-dashboard/data/cantho.json";
import { povertyTypeColor, povertyTypeLabel } from "@/components/poverty/poverty-utils";
import { endpoints } from "@/lib/endpoints";
import { publicApiGet } from "@/lib/public-api";
import {
    DEFAULT_TARGET_TYPE_PRESETS,
    resolveTargetCoverImage,
    TARGET_STATUS_COLORS,
    TARGET_STATUS_LABELS
} from "@/lib/social-assistance-target-import";
import type {
    PublicPortalOverviewResponse,
    SocialAssistanceProgram,
    SocialAssistanceProgramTarget,
    SocialAssistancePublicMapItem,
    SocialAssistanceTargetStatus
} from "@/types/social-assistance";
import { Alert, Button, Drawer, Empty, Input, Modal, Segmented, Select, Spin, Table, Tag } from "antd";
import type { FeatureCollection, Geometry } from "geojson";
import {
    Banknote,
    ChevronDown,
    ChevronUp,
    Info,
    List,
    MapPin,
    MapPinned,
    PanelRightClose,
    PanelRightOpen,
    RotateCcw,
    SlidersHorizontal
} from "lucide-react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PublicAssistanceLayout } from "./SocialAssistanceLayout";

const ResultsMap = dynamic(() => import("./PublicResultsLeafletMap"), { ssr: false });
type WardProperties = { adcode?: number; name?: string; parent?: { adcode?: number } };
const FULL_CANTHO_BOUNDARIES = canThoBoundaryGeoJson as FeatureCollection<Geometry, WardProperties>;
const PUBLIC_MAP_FIT_PADDING: [number, number] = [28, 44];
const WARD_NAMES = new Map(
    FULL_CANTHO_BOUNDARIES.features.map((feature) => [
        String(feature.properties?.adcode ?? ""),
        String(feature.properties?.name ?? "")
    ])
);
const CANTHO_WARDS = FULL_CANTHO_BOUNDARIES.features
    .map((feature) => ({
        code: String(feature.properties?.adcode ?? ""),
        name: String(feature.properties?.name ?? "")
    }))
    .filter((w) => w.code && w.name)
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));

export default function PublicMapPage({ slug }: { slug: string }) {
    const searchParams = useSearchParams();
    const initialTargetId = searchParams.get("targetId") || null;

    const [programs, setPrograms] = useState<SocialAssistanceProgram[]>([]);
    const [targets, setTargets] = useState<SocialAssistanceProgramTarget[]>([]);
    const [targetTypes, setTargetTypes] = useState<string[]>([]);
    const [mapItems, setMapItems] = useState<SocialAssistancePublicMapItem[]>([]);
    const [overview, setOverview] = useState<PublicPortalOverviewResponse | null>(null);
    const [loadedSlug, setLoadedSlug] = useState<string | null>(null);
    const [overviewLoading, setOverviewLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [searchInput, setSearchInput] = useState("");
    const [submittedSearch, setSubmittedSearch] = useState("");
    const [programId, setProgramId] = useState<string>();
    const [targetType, setTargetType] = useState<string>();
    const [statusFilter, setStatusFilter] = useState<SocialAssistanceTargetStatus>();
    const [wardCode, setWardCode] = useState<string>();
    const [selectedYear, setSelectedYear] = useState<number>();

    const [sideTab, setSideTab] = useState<"targets" | "ward">("targets");
    const [panelOpen, setPanelOpen] = useState(true);
    const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
    const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
    const [focusedTargetId, setFocusedTargetId] = useState<string | null>(initialTargetId);
    const [wardDetailModalOpen, setWardDetailModalOpen] = useState(false);
    const hasHydratedOverviewRef = useRef(false);

    const loading = loadedSlug !== slug;

    useEffect(() => {
        let active = true;
        void Promise.allSettled([
            publicApiGet<{ items: SocialAssistanceProgram[] }>(endpoints.socialAssistance.publicPrograms(slug)),
            publicApiGet<{ items: SocialAssistanceProgramTarget[]; targetTypes?: string[] }>(
                endpoints.socialAssistance.publicTargets(slug)
            ),
            publicApiGet<{ items: SocialAssistancePublicMapItem[] }>(endpoints.socialAssistance.publicMap(slug)),
            publicApiGet<PublicPortalOverviewResponse>(endpoints.socialAssistance.publicOverview(slug))
        ]).then(([programsRes, targetsRes, mapRes, overviewRes]) => {
            if (!active) return;
            if (programsRes.status === "fulfilled") setPrograms(programsRes.value.items ?? []);
            if (targetsRes.status === "fulfilled") {
                setTargets(targetsRes.value.items ?? []);
                setTargetTypes(targetsRes.value.targetTypes ?? []);
            }
            if (mapRes.status === "fulfilled") setMapItems(mapRes.value.items ?? []);
            if (overviewRes.status === "fulfilled") setOverview(overviewRes.value);
            if (
                programsRes.status === "rejected"
                && targetsRes.status === "rejected"
                && mapRes.status === "rejected"
                && overviewRes.status === "rejected"
            ) {
                setError("Không thể tải dữ liệu bản đồ công khai.");
            } else {
                setError(null);
            }
            setLoadedSlug(slug);
        });
        return () => { active = false; };
    }, [slug]);

    const loadFilteredOverview = useCallback(async () => {
        setOverviewLoading(true);
        try {
            const result = await publicApiGet<PublicPortalOverviewResponse>(
                endpoints.socialAssistance.publicOverview(slug, {
                    year: selectedYear,
                    wardCode,
                    programId,
                    search: submittedSearch || undefined
                })
            );
            setOverview(result);
        } catch {
            // Keep previous overview state
        } finally {
            setOverviewLoading(false);
        }
    }, [programId, selectedYear, slug, submittedSearch, wardCode]);

    useEffect(() => {
        if (loading) return;
        if (!hasHydratedOverviewRef.current) {
            hasHydratedOverviewRef.current = true;
            return;
        }
        void loadFilteredOverview();
    }, [loadFilteredOverview, loading]);

    const allTargetTypeOptions = useMemo(() => {
        const set = new Set<string>(["Cầu", "Nhà ở", "Yêu cầu hỗ trợ", ...targetTypes]);
        if (targetTypes.length === 0) {
            for (const preset of DEFAULT_TARGET_TYPE_PRESETS.slice(0, 4)) set.add(preset);
        }
        return [...set].map((value) => ({ value, label: value }));
    }, [targetTypes]);

    const filteredTargets = useMemo(() => {
        const keyword = (submittedSearch || searchInput).trim().toLocaleLowerCase("vi");
        return targets.filter((t) => {
            if (programId && t.programId !== programId) return false;
            if (targetType && t.targetType !== targetType) return false;
            if (statusFilter && t.status !== statusFilter) return false;
            if (wardCode && t.wardCode !== wardCode) return false;
            if (!keyword) return true;
            const customText = Object.entries(t.customFields ?? {}).flat().join(" ");
            return `${t.name} ${t.targetType} ${t.wardName ?? ""} ${t.address ?? ""} ${t.programTitle ?? ""} ${t.description ?? ""} ${customText}`
                .toLocaleLowerCase("vi")
                .includes(keyword);
        });
    }, [programId, searchInput, statusFilter, submittedSearch, targetType, targets, wardCode]);

    // Always synthesize choropleth intensity across ALL wards of Cần Thơ so the full city map renders richly
    const fullCityMapItems = useMemo(() => {
        const filtered = mapItems.filter((item) => !programId || item.programId === programId);
        if (filtered.length > 0) return filtered;
        return (overview?.wardSummaries ?? []).map((ward) => ({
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
    }, [mapItems, overview?.wardSummaries, programId, selectedYear]);

    const selectedWardSummary = useMemo(() => {
        if (!overview) return null;
        if (wardCode) {
            return (
                overview.wardSummaries.find((w) => w.wardCode === wardCode) ?? {
                    wardCode,
                    wardName: WARD_NAMES.get(wardCode) || `Xã/phường ${wardCode}`,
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
    }, [overview, wardCode]);

    const activeFilterCount = [programId, targetType, wardCode, statusFilter, selectedYear].filter(Boolean).length;

    const handleReset = () => {
        setSearchInput("");
        setSubmittedSearch("");
        setProgramId(undefined);
        setTargetType(undefined);
        setStatusFilter(undefined);
        setWardCode(undefined);
        setSelectedYear(undefined);
        setFocusedTargetId(null);
    };

    return (
        <PublicAssistanceLayout
            slug={slug}
            title="Bản đồ số An sinh Xã hội TP. Cần Thơ"
            hidePageHeader
            viewportLocked
        >
            <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2.5">
                {error ? <Alert type="error" showIcon message={error} className="shrink-0 !rounded-xl" /> : null}

                {/* Single-Row Map Search & Collapsible Mobile Filter Bar */}
                <section
                    aria-label="Bộ lọc bản đồ số TP. Cần Thơ"
                    className="shrink-0 rounded-2xl border border-orange-200/70 bg-white px-3 py-2 shadow-xs"
                >
                    <div className="flex flex-col lg:flex-row lg:flex-nowrap lg:items-center lg:gap-2">
                        {/* Always-visible search input + mobile expand button */}
                        <div className="flex w-full items-center gap-2 lg:min-w-[210px] lg:flex-1">
                            <div className="min-w-0 flex-1">
                                <Input.Search
                                    aria-label="Tìm kiếm đối tượng, công trình hoặc hộ dân"
                                    allowClear
                                    enterButton="Tìm"
                                    placeholder="Tìm cầu, nhà ở, hộ dân, địa chỉ..."
                                    value={searchInput}
                                    onChange={(e) => setSearchInput(e.target.value)}
                                    onSearch={(val) => setSubmittedSearch(val.trim())}
                                />
                            </div>
                            <button
                                type="button"
                                aria-expanded={mobileFiltersOpen}
                                aria-label={mobileFiltersOpen ? "Thu gọn bộ lọc" : "Mở rộng bộ lọc"}
                                onClick={() => setMobileFiltersOpen((prev) => !prev)}
                                className={`inline-flex h-[42px] shrink-0 items-center gap-1.5 rounded-[10px] border px-3 text-xs font-semibold transition-colors lg:hidden ${
                                    mobileFiltersOpen || activeFilterCount > 0
                                        ? "border-[#b93815] bg-orange-50 text-[#b93815]"
                                        : "border-slate-300 bg-white text-slate-700 hover:border-[#b93815] hover:text-[#b93815]"
                                }`}
                            >
                                <SlidersHorizontal size={15} />
                                <span>Lọc</span>
                                {activeFilterCount > 0 ? (
                                    <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#b93815] px-1 text-[10px] font-bold text-white">
                                        {activeFilterCount}
                                    </span>
                                ) : null}
                                {mobileFiltersOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                            </button>
                        </div>

                        {/* Collapsible extra filters on mobile; always inline on desktop */}
                        <div
                            className={`${
                                mobileFiltersOpen
                                    ? "mt-2.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5"
                                    : "hidden"
                            } lg:contents`}
                        >
                            <Select
                                aria-label="Chương trình vận động"
                                allowClear
                                showSearch
                                optionFilterProp="label"
                                className="!w-[calc(50%-4px)] sm:!w-44 xl:!w-52 shrink-0"
                                placeholder="Chương trình"
                                value={programId}
                                options={programs.map((p) => ({ value: p.id, label: p.title }))}
                                onChange={setProgramId}
                            />
                            <Select
                                aria-label="Loại đối tượng"
                                allowClear
                                showSearch
                                optionFilterProp="label"
                                className="!w-[calc(50%-4px)] sm:!w-36 xl:!w-40 shrink-0"
                                placeholder="Loại đối tượng"
                                value={targetType}
                                options={allTargetTypeOptions}
                                onChange={setTargetType}
                            />
                            <Select
                                aria-label="Xã / Phường"
                                allowClear
                                showSearch
                                optionFilterProp="label"
                                className="!w-[calc(50%-4px)] sm:!w-40 xl:!w-44 shrink-0"
                                placeholder="Toàn TP. Cần Thơ"
                                value={wardCode}
                                options={CANTHO_WARDS.map((w) => ({ value: w.code, label: w.name }))}
                                onChange={setWardCode}
                            />
                            <Select
                                aria-label="Trạng thái"
                                allowClear
                                className="!w-[calc(50%-4px)] sm:!w-34 xl:!w-36 shrink-0"
                                placeholder="Trạng thái"
                                value={statusFilter}
                                options={[
                                    { value: "NEEDING_SUPPORT", label: "Đang kêu gọi" },
                                    { value: "IN_PROGRESS", label: "Đang triển khai" },
                                    { value: "COMPLETED", label: "Đã hoàn thành" }
                                ]}
                                onChange={setStatusFilter}
                            />
                            <Select
                                aria-label="Năm"
                                allowClear
                                className="!w-[calc(50%-4px)] sm:!w-28 shrink-0"
                                placeholder="Năm"
                                value={selectedYear}
                                options={(overview?.availableYears ?? []).map((year) => ({ value: year, label: `${year}` }))}
                                onChange={setSelectedYear}
                            />
                            <div className="flex items-center gap-2 lg:contents">
                                <Button
                                    icon={<RotateCcw size={14} />}
                                    onClick={handleReset}
                                    title="Đặt lại bộ lọc"
                                    className="shrink-0"
                                >
                                    <span className="lg:hidden 2xl:inline">Đặt lại</span>
                                </Button>
                                <Button
                                    icon={panelOpen ? <PanelRightClose size={14} /> : <PanelRightOpen size={14} />}
                                    onClick={() => setPanelOpen((prev) => !prev)}
                                    title={panelOpen ? "Thu gọn bảng bên để xem bản đồ rộng hơn" : "Mở bảng danh sách & tổng hợp địa bàn"}
                                    className="!hidden shrink-0 lg:!inline-flex"
                                >
                                    <span className="xl:inline">{panelOpen ? "Rộng bản đồ" : "Hiện danh sách"}</span>
                                </Button>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Viewport-Fitted Full-City Map Card + Collapsible Side Panel */}
                <section className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
                    {loading || overviewLoading ? (
                        <div className="pointer-events-none absolute inset-0 z-[500] flex items-center justify-center bg-white/45 backdrop-blur-[1px]">
                            <Spin size="large" />
                        </div>
                    ) : null}

                    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-slate-50/75 px-4 py-2 sm:px-5">
                        <div className="flex min-w-0 items-center gap-2.5">
                            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-orange-50 text-[#b93815] ring-1 ring-orange-200/80">
                                <MapPinned size={17} />
                            </span>
                            <div className="min-w-0">
                                <h1 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                                    Bản đồ số TP. Cần Thơ · {selectedWardSummary?.wardName ?? "Toàn Thành phố Cần Thơ"}
                                </h1>
                                <p className="hidden text-xs text-slate-500 xl:block">
                                    Bật/tắt từng lớp đối tượng (Cầu, Nhà ở...) ngay góc trái bản đồ · Bấm từng xã/phường hoặc điểm ghim để xem chi tiết
                                </p>
                            </div>
                        </div>
                        {wardCode ? (
                            <Button size="small" onClick={() => setWardCode(undefined)}>
                                Xem toàn TP. Cần Thơ
                            </Button>
                        ) : null}
                    </div>

                    <div
                        className={`grid min-h-0 min-w-0 flex-1 ${
                            panelOpen ? "lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_410px]" : "grid-cols-1"
                        }`}
                    >
                        {/* Always pass FULL_CANTHO_BOUNDARIES so full Cần Thơ city map stays visible! */}
                        <div className={`relative h-full min-h-0 min-w-0 ${panelOpen ? "lg:border-r lg:border-slate-200" : ""}`}>
                            <ResultsMap
                                features={FULL_CANTHO_BOUNDARIES}
                                items={fullCityMapItems}
                                targets={filteredTargets}
                                focusedTargetId={focusedTargetId}
                                highlightedWardCode={wardCode ?? null}
                                publicSlug={slug}
                                onFocusTarget={(target) => setFocusedTargetId(target.id)}
                                onSelectWard={(clickedCode) => {
                                    setWardCode((prev) => (prev === clickedCode ? undefined : clickedCode));
                                    setSideTab("ward");
                                    if (typeof window !== "undefined" && window.innerWidth < 1024) {
                                        setMobileSheetOpen(true);
                                    } else {
                                        setPanelOpen(true);
                                    }
                                }}
                                heightClassName="h-full w-full"
                                fitPadding={PUBLIC_MAP_FIT_PADDING}
                                boundsPadRatio={0.12}
                                initialZoomOffset={0}
                            />

                            {/* Mobile Floating Button inside Map to open Bottom Sheet List */}
                            <button
                                type="button"
                                onClick={() => setMobileSheetOpen(true)}
                                className="absolute bottom-3.5 left-3 z-[450] inline-flex items-center gap-2 rounded-full border border-orange-200/90 !bg-white/95 px-4 py-2 text-xs font-bold text-[#7c1d12] shadow-lg shadow-slate-900/15 backdrop-blur-md transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b93815] active:scale-95 lg:hidden"
                                aria-label="Mở danh sách đối tượng hỗ trợ và tổng hợp địa bàn"
                            >
                                <List size={15} className="text-[#b93815]" />
                                <span>Danh sách</span>
                                <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[#b93815] px-1.5 py-0.5 text-[10.5px] font-extrabold leading-none text-white">
                                    {filteredTargets.length}
                                </span>
                                <ChevronUp size={14} className="text-slate-500" />
                            </button>
                        </div>

                        {panelOpen ? (
                            <aside className="hidden h-full min-h-0 flex-col overflow-hidden bg-slate-50/40 p-3.5 lg:flex">
                                    <div className="mb-3">
                                        <Segmented
                                            block
                                            value={sideTab}
                                            onChange={(val) => setSideTab(val as "targets" | "ward")}
                                            options={[
                                                { label: `Đối tượng hỗ trợ (${filteredTargets.length})`, value: "targets" },
                                                { label: "Tổng hợp địa bàn", value: "ward" }
                                            ]}
                                        />
                                    </div>

                                    {sideTab === "targets" ? (
                                        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                                            {filteredTargets.length > 0 ? (
                                                <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
                                                    {filteredTargets.map((target) => (
                                                        <article
                                                            key={target.id}
                                                            onClick={() => setFocusedTargetId(target.id)}
                                                            className={`cursor-pointer rounded-xl border bg-white p-3 transition hover:border-orange-300 hover:shadow-xs ${
                                                                focusedTargetId === target.id
                                                                    ? "border-[#b93815] ring-1 ring-orange-200"
                                                                    : "border-slate-200"
                                                            }`}
                                                        >
                                                            <div className="flex items-start gap-3">
                                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                                <img
                                                                    src={resolveTargetCoverImage(target)}
                                                                    alt={target.name}
                                                                    className="h-16 w-20 shrink-0 rounded-lg border border-slate-200 object-cover"
                                                                />
                                                                <div className="min-w-0 flex-1">
                                                                    <div className="flex flex-wrap gap-1">
                                                                        <Tag color="cyan" className="!m-0 text-[11px]">{target.targetType}</Tag>
                                                                        <Tag color={TARGET_STATUS_COLORS[target.status]} className="!m-0 text-[11px]">
                                                                            {target.sourceKind === "REQUEST"
                                                                                ? (target.requestStatus === "SUPPORTED"
                                                                                    ? "Đã hỗ trợ"
                                                                                    : target.requestStatus === "VERIFIED"
                                                                                        ? "Đã xác minh"
                                                                                        : "Đang xác minh")
                                                                                : TARGET_STATUS_LABELS[target.status]}
                                                                        </Tag>
                                                                    </div>
                                                                    <h3 className="mt-1 line-clamp-1 text-sm font-bold text-slate-900">
                                                                        {target.name}
                                                                    </h3>
                                                                    <p className="line-clamp-1 text-xs text-slate-500">
                                                                        <MapPin size={11} className="mr-1 inline text-red-600" />
                                                                        {target.address && target.wardName && target.address.includes(target.wardName)
                                                                            ? target.address
                                                                            : [target.wardName, target.address].filter(Boolean).join(" · ") || target.programTitle}
                                                                    </p>
                                                                    <div className="mt-1.5 flex items-center justify-between gap-2">
                                                                        <span className="text-xs font-bold text-[#b91c1c]">
                                                                            {target.estimatedBudget
                                                                                ? `${target.estimatedBudget.toLocaleString("vi-VN")} đ`
                                                                                : target.quantityLabel || ""}
                                                                        </span>
                                                                        <span className="text-xs font-semibold text-[#b93815]">
                                                                            Xem trên bản đồ →
                                                                        </span>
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
                                        <div className="flex min-h-0 flex-1 flex-col justify-between overflow-y-auto pr-0.5">
                                            <div className="space-y-4">
                                                <div>
                                                    <p className="text-xs font-semibold uppercase tracking-wide text-[#b93815]">
                                                        Tổng hợp địa bàn TP. Cần Thơ
                                                    </p>
                                                    <h3 className="mt-1 text-lg font-bold text-slate-900">
                                                        {selectedWardSummary?.wardName ?? "Toàn Thành phố Cần Thơ"}
                                                    </h3>
                                                    <p className="mt-0.5 text-xs text-slate-500">
                                                        Bấm vào bất kỳ xã/phường nào trên bản đồ thành phố để xem số liệu riêng của địa bàn đó.
                                                    </p>
                                                </div>

                                                <div className="grid grid-cols-3 gap-2">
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
                                                    <div className="rounded-xl border border-emerald-100 bg-white p-3.5 shadow-xs">
                                                        <p className="text-xs text-slate-500">Đã hỗ trợ</p>
                                                        <p className="mt-1 text-xl font-bold text-emerald-700">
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
                                                        <Tag color="volcano" className="!m-0 font-semibold">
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
                                                    Bảng tổng hợp tất cả xã/phường
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                </aside>
                            ) : null}
                        </div>
                    </section>
            </div>

            {/* Mobile Bottom Sheet for Target List & Ward Summary */}
            <Drawer
                placement="bottom"
                open={mobileSheetOpen}
                onClose={() => setMobileSheetOpen(false)}
                size="76vh"
                zIndex={1160}
                closable
                title={
                    <div className="flex flex-col items-center">
                        <span className="mb-2 h-1.5 w-10 rounded-full bg-slate-300" aria-hidden="true" />
                        <span className="text-sm font-bold text-slate-900">
                            Danh sách &amp; Tổng hợp địa bàn
                        </span>
                    </div>
                }
                styles={{
                    wrapper: { borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: "hidden" },
                    header: { padding: "10px 16px 10px", borderBottom: "1px solid #f1f5f9" },
                    body: { padding: "12px 14px 20px", display: "flex", flexDirection: "column", backgroundColor: "#f8fafc" }
                }}
            >
                <div className="mb-3 shrink-0">
                    <Segmented
                        block
                        value={sideTab}
                        onChange={(val) => setSideTab(val as "targets" | "ward")}
                        options={[
                            { label: `Đối tượng (${filteredTargets.length})`, value: "targets" },
                            { label: "Tổng hợp địa bàn", value: "ward" }
                        ]}
                    />
                </div>

                {sideTab === "targets" ? (
                    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                        {filteredTargets.length > 0 ? (
                            <div className="flex-1 space-y-2.5 overflow-y-auto pr-0.5">
                                {filteredTargets.map((target) => (
                                    <article
                                        key={target.id}
                                        onClick={() => {
                                            setFocusedTargetId(target.id);
                                            setMobileSheetOpen(false);
                                        }}
                                        className={`cursor-pointer rounded-xl border bg-white p-3 transition active:scale-[0.99] ${
                                            focusedTargetId === target.id
                                                ? "border-[#b93815] ring-1 ring-orange-200"
                                                : "border-slate-200"
                                        }`}
                                    >
                                        <div className="flex items-start gap-3">
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img
                                                src={resolveTargetCoverImage(target)}
                                                alt={target.name}
                                                className="h-16 w-20 shrink-0 rounded-lg border border-slate-200 object-cover"
                                            />
                                            <div className="min-w-0 flex-1">
                                                <div className="flex flex-wrap gap-1">
                                                    <Tag color="cyan" className="!m-0 text-[11px]">{target.targetType}</Tag>
                                                    <Tag color={TARGET_STATUS_COLORS[target.status]} className="!m-0 text-[11px]">
                                                        {target.sourceKind === "REQUEST"
                                                            ? (target.requestStatus === "SUPPORTED"
                                                                ? "Đã hỗ trợ"
                                                                : target.requestStatus === "VERIFIED"
                                                                    ? "Đã xác minh"
                                                                    : "Đang xác minh")
                                                            : TARGET_STATUS_LABELS[target.status]}
                                                    </Tag>
                                                </div>
                                                <h3 className="mt-1 line-clamp-1 text-sm font-bold text-slate-900">
                                                    {target.name}
                                                </h3>
                                                <p className="line-clamp-1 text-xs text-slate-500">
                                                    <MapPin size={11} className="mr-1 inline text-red-600" />
                                                    {target.address && target.wardName && target.address.includes(target.wardName)
                                                        ? target.address
                                                        : [target.wardName, target.address].filter(Boolean).join(" · ") || target.programTitle}
                                                </p>
                                                <div className="mt-1.5 flex items-center justify-between gap-2">
                                                    <span className="text-xs font-bold text-[#b91c1c]">
                                                        {target.estimatedBudget
                                                            ? `${target.estimatedBudget.toLocaleString("vi-VN")} đ`
                                                            : target.quantityLabel || ""}
                                                    </span>
                                                    <span className="text-xs font-semibold text-[#b93815]">
                                                        Xem trên bản đồ →
                                                    </span>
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
                    <div className="flex min-h-0 flex-1 flex-col justify-between overflow-y-auto pr-0.5">
                        <div className="space-y-3.5">
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-[#b93815]">
                                    Tổng hợp địa bàn TP. Cần Thơ
                                </p>
                                <h3 className="mt-0.5 text-base font-bold text-slate-900">
                                    {selectedWardSummary?.wardName ?? "Toàn Thành phố Cần Thơ"}
                                </h3>
                            </div>

                            <div className="grid grid-cols-3 gap-2">
                                <div className="rounded-xl border border-rose-100 bg-rose-50/70 p-2.5">
                                    <p className="text-[11px] font-medium text-rose-700">Hộ nghèo</p>
                                    <p className="mt-0.5 text-lg font-bold text-rose-800">
                                        {(selectedWardSummary?.poorCount ?? 0).toLocaleString("vi-VN")}
                                    </p>
                                </div>
                                <div className="rounded-xl border border-amber-100 bg-amber-50/70 p-2.5">
                                    <p className="text-[11px] font-medium text-amber-700">Cận nghèo</p>
                                    <p className="mt-0.5 text-lg font-bold text-amber-800">
                                        {(selectedWardSummary?.nearPoorCount ?? 0).toLocaleString("vi-VN")}
                                    </p>
                                </div>
                                <div className="rounded-xl border border-purple-100 bg-purple-50/70 p-2.5">
                                    <p className="text-[11px] font-medium text-purple-700">Yếu thế</p>
                                    <p className="mt-0.5 text-lg font-bold text-purple-800">
                                        {(selectedWardSummary?.vulnerableCount ?? 0).toLocaleString("vi-VN")}
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2.5">
                                <div className="rounded-xl border border-emerald-100 bg-white p-3 shadow-xs">
                                    <p className="text-xs text-slate-500">Đã hỗ trợ</p>
                                    <p className="mt-0.5 text-lg font-bold text-emerald-700">
                                        {(selectedWardSummary?.supportedCount ?? 0).toLocaleString("vi-VN")} hộ
                                    </p>
                                </div>
                                <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
                                    <p className="text-xs text-slate-500">Chưa hỗ trợ</p>
                                    <p className="mt-0.5 text-lg font-bold text-slate-800">
                                        {(selectedWardSummary?.unsupportedCount ?? 0).toLocaleString("vi-VN")} hộ
                                    </p>
                                </div>
                            </div>

                            <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-medium text-slate-600">Chương trình đang vận động</span>
                                    <Tag color="volcano" className="!m-0 font-semibold">
                                        {(selectedWardSummary?.activeProgramsCount ?? programs.length).toLocaleString("vi-VN")} chương trình
                                    </Tag>
                                </div>
                            </div>
                        </div>

                        <div className="mt-4 border-t border-slate-200 pt-3">
                            <Button
                                type="primary"
                                block
                                size="large"
                                icon={<Info size={16} />}
                                onClick={() => {
                                    setMobileSheetOpen(false);
                                    setWardDetailModalOpen(true);
                                }}
                            >
                                Bảng tổng hợp tất cả xã/phường
                            </Button>
                        </div>
                    </div>
                )}
            </Drawer>

            <Modal
                title={`Tổng hợp địa bàn · ${selectedWardSummary?.wardName ?? "Toàn Thành phố Cần Thơ"}`}
                open={wardDetailModalOpen}
                onCancel={() => setWardDetailModalOpen(false)}
                footer={<Button type="primary" onClick={() => setWardDetailModalOpen(false)}>Đóng</Button>}
                width={780}
                zIndex={1200}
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
                        <div className="rounded-lg bg-emerald-50 p-3">
                            <p className="text-xs text-emerald-700">Đã hỗ trợ</p>
                            <p className="mt-1 text-lg font-bold text-emerald-800">{(selectedWardSummary?.supportedCount ?? 0).toLocaleString("vi-VN")}</p>
                        </div>
                        <div className="rounded-lg bg-slate-100 p-3">
                            <p className="text-xs text-slate-600">Chưa hỗ trợ</p>
                            <p className="mt-1 text-lg font-bold text-slate-800">{(selectedWardSummary?.unsupportedCount ?? 0).toLocaleString("vi-VN")}</p>
                        </div>
                    </div>

                    <Table
                        rowKey="wardCode"
                        size="small"
                        pagination={{ pageSize: 10, hideOnSinglePage: true }}
                        dataSource={
                            wardCode
                                ? (overview?.wardSummaries ?? []).filter((w) => w.wardCode === wardCode)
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

                    <div className="flex items-center justify-between rounded-lg border border-orange-200/70 bg-orange-50/50 px-4 py-3 text-sm">
                        <span className="flex items-center gap-2 font-medium text-slate-700">
                            <Banknote size={16} className="text-[#b93815]" />
                            Tổng kinh phí hỗ trợ đã ghi nhận:
                        </span>
                        <strong className="text-[#b93815]">
                            {(overview?.totals.totalSupportAmount ?? 0).toLocaleString("vi-VN")} đ
                        </strong>
                    </div>
                </div>
            </Modal>
        </PublicAssistanceLayout>
    );
}
