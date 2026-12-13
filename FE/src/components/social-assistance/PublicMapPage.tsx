"use client";

import canThoBoundaryGeoJson from "@/components/poverty/command-dashboard/data/cantho.json";
import { povertyTypeColor, povertyTypeLabel } from "@/components/poverty/poverty-utils";
import { endpoints } from "@/lib/endpoints";
import { publicApiGet } from "@/lib/public-api";
import {
    DEFAULT_TARGET_TYPE_PRESETS,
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
import { Alert, Button, Empty, Input, Modal, Segmented, Select, Spin, Table, Tag } from "antd";
import type { FeatureCollection, Geometry } from "geojson";
import {
    Banknote,
    ImageIcon,
    Info,
    MapPin,
    MapPinned,
    PanelRightClose,
    PanelRightOpen,
    RotateCcw
} from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PublicAssistanceLayout } from "./SocialAssistanceLayout";
import PublicTargetDetailModal from "./PublicTargetDetailModal";

const ResultsMap = dynamic(() => import("./PublicResultsLeafletMap"), { ssr: false });
type WardProperties = { adcode?: number; name?: string; parent?: { adcode?: number } };
const FULL_CANTHO_BOUNDARIES = canThoBoundaryGeoJson as FeatureCollection<Geometry, WardProperties>;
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
    const [focusedTargetId, setFocusedTargetId] = useState<string | null>(null);
    const [detailTarget, setDetailTarget] = useState<SocialAssistanceProgramTarget | null>(null);
    const [wardDetailModalOpen, setWardDetailModalOpen] = useState(false);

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
        if (!loading) {
            void loadFilteredOverview();
        }
    }, [loadFilteredOverview, loading]);

    const allTargetTypeOptions = useMemo(() => {
        const set = new Set<string>(["Cầu", "Nhà ở", ...targetTypes]);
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
        >
            <div className="min-w-0 space-y-4">
                {error ? <Alert type="error" showIcon message={error} className="!rounded-xl" /> : null}

                {/* Structured 2-Tier Map Search & Filter Bar */}
                <section
                    aria-label="Bộ lọc bản đồ số TP. Cần Thơ"
                    className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-xs"
                >
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
                        <div className="sm:col-span-2 lg:col-span-4">
                            <Input.Search
                                aria-label="Tìm kiếm đối tượng, công trình hoặc hộ dân"
                                allowClear
                                enterButton="Tìm"
                                placeholder="Tìm tên cầu, nhà ở, hộ dân, địa chỉ..."
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                                onSearch={(val) => setSubmittedSearch(val.trim())}
                            />
                        </div>
                        <div className="lg:col-span-3">
                            <Select
                                aria-label="Chương trình vận động"
                                allowClear
                                showSearch
                                optionFilterProp="label"
                                className="w-full"
                                placeholder="Tất cả chương trình vận động"
                                value={programId}
                                options={programs.map((p) => ({ value: p.id, label: p.title }))}
                                onChange={setProgramId}
                            />
                        </div>
                        <div className="lg:col-span-2">
                            <Select
                                aria-label="Loại đối tượng"
                                allowClear
                                showSearch
                                optionFilterProp="label"
                                className="w-full"
                                placeholder="Loại đối tượng"
                                value={targetType}
                                options={allTargetTypeOptions}
                                onChange={setTargetType}
                            />
                        </div>
                        <div className="lg:col-span-3">
                            <Select
                                aria-label="Xã / Phường"
                                allowClear
                                showSearch
                                optionFilterProp="label"
                                className="w-full"
                                placeholder="Toàn TP. Cần Thơ (chọn xã/phường)"
                                value={wardCode}
                                options={CANTHO_WARDS.map((w) => ({ value: w.code, label: w.name }))}
                                onChange={setWardCode}
                            />
                        </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <Select
                                aria-label="Trạng thái"
                                allowClear
                                size="middle"
                                className="!w-40"
                                placeholder="Mọi trạng thái"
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
                                size="middle"
                                className="!w-32"
                                placeholder="Mọi năm"
                                value={selectedYear}
                                options={(overview?.availableYears ?? []).map((year) => ({ value: year, label: `Năm ${year}` }))}
                                onChange={setSelectedYear}
                            />
                            <span className="hidden rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-[#0f5c6e] ring-1 ring-teal-100 sm:inline-flex">
                                {filteredTargets.length} đối tượng trên bản đồ
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button icon={<RotateCcw size={15} />} onClick={handleReset}>
                                Đặt lại
                            </Button>
                            <Button
                                icon={panelOpen ? <PanelRightClose size={15} /> : <PanelRightOpen size={15} />}
                                onClick={() => setPanelOpen((prev) => !prev)}
                                title={panelOpen ? "Thu gọn bảng bên để xem bản đồ rộng hơn" : "Mở bảng danh sách & tổng hợp địa bàn"}
                            >
                                {panelOpen ? "Mở rộng bản đồ" : "Hiện danh sách"}
                            </Button>
                        </div>
                    </div>
                </section>

                {/* Spacious Dedicated Full-City Map + Collapsible Side Panel */}
                <Spin spinning={loading || overviewLoading}>
                    <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-slate-50/75 px-4 py-3 sm:px-5">
                            <div className="flex min-w-0 items-center gap-2.5">
                                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-teal-50 text-[#0f5c6e] ring-1 ring-teal-100">
                                    <MapPinned size={18} />
                                </span>
                                <div className="min-w-0">
                                    <h1 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                                        Bản đồ số TP. Cần Thơ · {selectedWardSummary?.wardName ?? "Toàn Thành phố Cần Thơ"}
                                    </h1>
                                    <p className="text-xs text-slate-500">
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
                            className={`grid min-w-0 ${
                                panelOpen ? "lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_410px]" : "grid-cols-1"
                            }`}
                        >
                            {/* Always pass FULL_CANTHO_BOUNDARIES so full Cần Thơ city map stays visible! */}
                            <div className={`min-w-0 ${panelOpen ? "border-b border-slate-200 lg:border-b-0 lg:border-r" : ""}`}>
                                <ResultsMap
                                    features={FULL_CANTHO_BOUNDARIES}
                                    items={fullCityMapItems}
                                    targets={filteredTargets}
                                    focusedTargetId={focusedTargetId}
                                    highlightedWardCode={wardCode ?? null}
                                    onFocusTarget={(target) => setFocusedTargetId(target.id)}
                                    onSelectTarget={(target) => setDetailTarget(target)}
                                    onSelectWard={(clickedCode) => {
                                        setWardCode((prev) => (prev === clickedCode ? undefined : clickedCode));
                                        setSideTab("ward");
                                        setPanelOpen(true);
                                    }}
                                    heightClassName="h-[calc(100vh-250px)] min-h-[580px]"
                                />
                            </div>

                            {panelOpen ? (
                                <aside className="flex max-h-[calc(100vh-235px)] min-h-[580px] flex-col bg-slate-50/40 p-4">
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
                                                                    : "border-slate-200"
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
                                                                    <div className="flex flex-wrap gap-1">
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
                                                                                : target.quantityLabel || ""}
                                                                        </span>
                                                                        <button
                                                                            type="button"
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                setDetailTarget(target);
                                                                            }}
                                                                            className="text-xs font-semibold text-[#0f5c6e] hover:underline"
                                                                        >
                                                                            Xem chi tiết →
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
                                        <div className="flex flex-1 flex-col justify-between overflow-y-auto pr-0.5">
                                            <div className="space-y-4">
                                                <div>
                                                    <p className="text-xs font-semibold uppercase tracking-wide text-[#0f5c6e]">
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
                                                    Bảng tổng hợp tất cả xã/phường
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                </aside>
                            ) : null}
                        </div>
                    </section>
                </Spin>
            </div>

            <PublicTargetDetailModal
                slug={slug}
                target={detailTarget}
                open={Boolean(detailTarget)}
                onClose={() => setDetailTarget(null)}
            />

            <Modal
                title={`Tổng hợp địa bàn · ${selectedWardSummary?.wardName ?? "Toàn Thành phố Cần Thơ"}`}
                open={wardDetailModalOpen}
                onCancel={() => setWardDetailModalOpen(false)}
                footer={<Button type="primary" onClick={() => setWardDetailModalOpen(false)}>Đóng</Button>}
                width={780}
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

                    <div className="flex items-center justify-between rounded-lg border border-teal-100 bg-teal-50/50 px-4 py-3 text-sm">
                        <span className="flex items-center gap-2 font-medium text-slate-700">
                            <Banknote size={16} className="text-[#0f5c6e]" />
                            Tổng kinh phí hỗ trợ đã ghi nhận:
                        </span>
                        <strong className="text-[#0f5c6e]">
                            {(overview?.totals.totalSupportAmount ?? 0).toLocaleString("vi-VN")} đ
                        </strong>
                    </div>
                </div>
            </Modal>
        </PublicAssistanceLayout>
    );
}
