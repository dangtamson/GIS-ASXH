"use client";

import canThoBoundaryGeoJson from "@/components/poverty/command-dashboard/data/cantho.json";
import { endpoints } from "@/lib/endpoints";
import { publicApiGet } from "@/lib/public-api";
import { getSocialAssistanceCategoryLabel } from "@/lib/social-assistance-utils";
import { povertyTypeColor, povertyTypeLabel } from "@/components/poverty/poverty-utils";
import type {
    PublicPortalOverviewResponse,
    SocialAssistanceProgram,
    SocialAssistancePublicMapItem
} from "@/types/social-assistance";
import { Alert, Button, Empty, Input, Modal, Select, Spin, Table, Tag, Typography } from "antd";
import type { FeatureCollection, Geometry } from "geojson";
import {
    ArrowRight,
    Banknote,
    CheckCircle2,
    FolderHeart,
    HandHeart,
    HeartHandshake,
    Info,
    Landmark,
    MapPinned,
    RotateCcw,
    Search,
    UsersRound
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PublicAssistanceLayout, PublicAssistanceToolbar } from "./SocialAssistanceLayout";

const PublicResultsMap = dynamic(() => import("./PublicResultsLeafletMap"), { ssr: false });
type BoundaryProperties = { adcode?: number; name?: string; parent?: { adcode?: number }; center?: number[] };
type ListResponse<T> = { items: T[] };
const WARD_BOUNDARIES = canThoBoundaryGeoJson as FeatureCollection<Geometry, BoundaryProperties>;
const WARD_NAMES = new Map(
    WARD_BOUNDARIES.features.map((feature) => [String(feature.properties?.adcode ?? ""), feature.properties?.name ?? ""])
);

export default function PublicPortalHomePage({ slug }: { slug: string }) {
    const [programs, setPrograms] = useState<SocialAssistanceProgram[]>([]);
    const [mapItems, setMapItems] = useState<SocialAssistancePublicMapItem[]>([]);
    const [overview, setOverview] = useState<PublicPortalOverviewResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [overviewLoading, setOverviewLoading] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);

    const [selectedYear, setSelectedYear] = useState<number>();
    const [programId, setProgramId] = useState<string>();
    const [selectedWard, setSelectedWard] = useState<string>();
    const [searchInput, setSearchInput] = useState("");
    const [submittedSearch, setSubmittedSearch] = useState("");

    const [fundModalOpen, setFundModalOpen] = useState(false);
    const [wardDetailModalOpen, setWardDetailModalOpen] = useState(false);

    const basePath = `/an-sinh/${encodeURIComponent(slug)}`;

    const loadInitial = useCallback(async () => {
        setLoading(true);
        setLoadError(null);
        try {
            const [programsRes, mapRes, overviewRes] = await Promise.allSettled([
                publicApiGet<ListResponse<SocialAssistanceProgram>>(endpoints.socialAssistance.publicPrograms(slug)),
                publicApiGet<ListResponse<SocialAssistancePublicMapItem>>(endpoints.socialAssistance.publicMap(slug)),
                publicApiGet<PublicPortalOverviewResponse>(endpoints.socialAssistance.publicOverview(slug))
            ]);
            if (programsRes.status === "fulfilled") setPrograms(programsRes.value.items ?? []);
            if (mapRes.status === "fulfilled") setMapItems(mapRes.value.items ?? []);
            if (overviewRes.status === "fulfilled") setOverview(overviewRes.value);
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

    const visibleMapItems = useMemo(() => {
        const filtered = mapItems.filter((item) =>
            (!programId || item.programId === programId)
            && (!selectedWard || item.wardCode === selectedWard)
        );
        if (filtered.length > 0) return filtered;

        // Synthesize choropleth intensities from real wardSummaries when public results batches are empty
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

    const handleResetFilters = () => {
        setSelectedYear(undefined);
        setProgramId(undefined);
        setSelectedWard(undefined);
        setSearchInput("");
        setSubmittedSearch("");
    };

    return (
        <PublicAssistanceLayout slug={slug} title="Bản đồ an sinh xã hội số" hidePageHeader>
            <div className="space-y-6">
                {loadError ? <Alert type="warning" showIcon message={loadError} className="!rounded-xl" /> : null}

                {/* Hero KPI Overview */}
                <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#081c4c] via-[#113a8c] to-[#0b6673] p-6 text-white shadow-xl shadow-blue-950/15 sm:p-8">
                    <div className="relative z-10 space-y-6">
                        <div className="max-w-3xl space-y-2">
                            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl lg:text-4xl">
                                Bản đồ an sinh xã hội số
                            </h1>
                            <p className="text-sm leading-6 text-sky-100/90 sm:text-base">
                                Nền tảng số kết nối nhu cầu hộ nghèo, cận nghèo, hộ khó khăn yếu thế với các chương trình an sinh xã hội đang triển khai tại Thành phố Cần Thơ.
                            </p>
                        </div>

                        <div aria-label="Tổng quan nhanh" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                            <HeroKpiCard
                                icon={<UsersRound size={18} />}
                                label="Hộ nghèo"
                                value={(overview?.totals.poor ?? 0).toLocaleString("vi-VN")}
                                detailHref="#ban-do-an-sinh"
                            />
                            <HeroKpiCard
                                icon={<UsersRound size={18} />}
                                label="Cận nghèo & yếu thế"
                                value={((overview?.totals.nearPoor ?? 0) + (overview?.totals.vulnerable ?? 0)).toLocaleString("vi-VN")}
                                detailHref="#ban-do-an-sinh"
                            />
                            <HeroKpiCard
                                icon={<CheckCircle2 size={18} />}
                                label="Số hộ được hỗ trợ"
                                value={(overview?.totals.supportedCount ?? 0).toLocaleString("vi-VN")}
                                detailHref={`${basePath}/ban-do`}
                            />
                            <HeroKpiCard
                                icon={<FolderHeart size={18} />}
                                label="Chương trình đang triển khai"
                                value={(overview?.totals.activeProgramsCount ?? programs.length).toLocaleString("vi-VN")}
                                detailHref={`${basePath}/chuong-trinh`}
                            />
                        </div>
                    </div>
                </section>

                {/* 2-Way Support Action Banner with 3 Primary Buttons */}
                <section aria-label="Kết nối hỗ trợ hai chiều" className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h2 className="text-base font-bold text-slate-900">Kết nối nguồn lực an sinh hai chiều</h2>
                            <p className="text-xs text-slate-500">
                                Người dân gửi đề nghị hỗ trợ hoặc doanh nghiệp, mạnh thường quân đăng ký đồng hành cùng Quỹ &ldquo;Vì người nghèo&rdquo;.
                            </p>
                        </div>
                    </div>
                    <div className="grid gap-3 md:grid-cols-3">
                        <Link
                            href={`${basePath}/dang-ky?source=WEBSITE`}
                            className="group flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/75 px-4 py-3.5 transition hover:border-rose-300 hover:bg-rose-50"
                        >
                            <div className="flex min-w-0 items-center gap-3">
                                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-rose-600 text-white">
                                    <HeartHandshake size={20} />
                                </span>
                                <div className="min-w-0">
                                    <strong className="block text-sm font-bold text-rose-950">Đề nghị hỗ trợ khó khăn</strong>
                                    <span className="block text-xs text-rose-800/80">Gửi yêu cầu khảo sát, trợ giúp khẩn cấp</span>
                                </div>
                            </div>
                            <ArrowRight size={16} className="shrink-0 text-rose-600 transition group-hover:translate-x-0.5" />
                        </Link>

                        <Link
                            href={`${basePath}/chuong-trinh#pledge`}
                            className="group flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/75 px-4 py-3.5 transition hover:border-blue-300 hover:bg-blue-50"
                        >
                            <div className="flex min-w-0 items-center gap-3">
                                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#11409a] text-white">
                                    <HandHeart size={20} />
                                </span>
                                <div className="min-w-0">
                                    <strong className="block text-sm font-bold text-blue-950">Đăng ký ủng hộ Chương trình ASXH</strong>
                                    <span className="block text-xs text-blue-800/80">Đồng hành trực tiếp theo từng chương trình</span>
                                </div>
                            </div>
                            <ArrowRight size={16} className="shrink-0 text-[#11409a] transition group-hover:translate-x-0.5" />
                        </Link>

                        <button
                            type="button"
                            onClick={() => setFundModalOpen(true)}
                            className="group flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/75 px-4 py-3.5 text-left transition hover:border-emerald-300 hover:bg-emerald-50"
                        >
                            <div className="flex min-w-0 items-center gap-3">
                                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-600 text-white">
                                    <Landmark size={20} />
                                </span>
                                <div className="min-w-0">
                                    <strong className="block text-sm font-bold text-emerald-950">Ủng hộ quỹ &ldquo;Vì người nghèo&rdquo;</strong>
                                    <span className="block text-xs text-emerald-800/80">Xem số tài khoản &amp; mã QR chính thức</span>
                                </div>
                            </div>
                            <ArrowRight size={16} className="shrink-0 text-emerald-600 transition group-hover:translate-x-0.5" />
                        </button>
                    </div>
                </section>

                {/* Filter Toolbar: Year / Program / Ward / Household Search */}
                <PublicAssistanceToolbar
                    title="Tra cứu bản đồ an sinh xã hội"
                    subtitle="Lọc dữ liệu theo năm, chương trình ASXH đang triển khai, địa bàn xã/phường hoặc tra cứu hộ dân"
                    layout="grid"
                >
                    <Select
                        aria-label="Năm"
                        allowClear
                        placeholder="Tất cả năm"
                        value={selectedYear}
                        options={(overview?.availableYears ?? []).map((year) => ({ value: year, label: `Năm ${year}` }))}
                        onChange={setSelectedYear}
                    />
                    <Select
                        aria-label="Chương trình ASXH"
                        allowClear
                        showSearch
                        optionFilterProp="label"
                        placeholder="Tất cả chương trình ASXH"
                        value={programId}
                        options={programs.map((program) => ({ value: program.id, label: program.title }))}
                        onChange={setProgramId}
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
                    <Input
                        aria-label="Tìm kiếm hộ dân"
                        allowClear
                        prefix={<Search size={15} className="text-slate-400" />}
                        placeholder="Tìm tên hộ dân, ấp/khu vực..."
                        value={searchInput}
                        onChange={(event) => setSearchInput(event.target.value)}
                        onPressEnter={() => setSubmittedSearch(searchInput.trim())}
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

                {/* 2D Leaflet Map + Right Ward Summary Panel */}
                <section id="ban-do-an-sinh" aria-label="Bản đồ an sinh 2D" className="min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-slate-50/70 px-5 py-4">
                        <div className="flex min-w-0 items-center gap-3">
                            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-[#11409a] ring-1 ring-blue-100">
                                <MapPinned size={19} />
                            </span>
                            <div className="min-w-0">
                                <h2 className="truncate text-base font-bold text-slate-900">
                                    Bản đồ số 2D · {selectedWardSummary?.wardName ?? "Thành phố Cần Thơ"}
                                </h2>
                                <p className="text-xs text-slate-500">Bấm chọn địa bàn xã/phường để xem tổng hợp tình hình hỗ trợ</p>
                            </div>
                        </div>
                        <Link
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl !bg-blue-50 px-3.5 text-sm font-semibold !text-[#11409a] ring-1 ring-blue-100 hover:!bg-blue-100"
                            href={`${basePath}/ban-do`}
                        >
                            <span>Mở toàn màn hình</span>
                            <ArrowRight size={15} />
                        </Link>
                    </div>

                    <Spin spinning={loading || overviewLoading}>
                        <div className="grid min-w-0 lg:grid-cols-[minmax(0,1.75fr)_minmax(340px,.9fr)]">
                            <div className="min-w-0 border-b border-slate-200/80 lg:border-b-0 lg:border-r">
                                <PublicResultsMap features={mapFeatures} items={visibleMapItems} heightClassName="h-[440px] sm:h-[540px]" />
                            </div>

                            {/* Right Ward Summary Panel */}
                            <aside className="flex flex-col justify-between bg-slate-50/40 p-5">
                                <div className="space-y-4">
                                    <div>
                                        <p className="text-xs font-semibold uppercase tracking-wide text-[#11409a]">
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

                                    <div className="rounded-xl border border-blue-100 bg-white p-3.5 shadow-xs">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-medium text-slate-600">Chương trình ASXH đang triển khai</span>
                                            <Tag color="blue" className="!m-0 font-semibold">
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
                                                <div className="max-h-44 space-y-2 overflow-y-auto pr-1">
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

                                <div className="mt-4 pt-3 border-t border-slate-200">
                                    <Button
                                        type="primary"
                                        block
                                        size="large"
                                        icon={<Info size={16} />}
                                        onClick={() => setWardDetailModalOpen(true)}
                                    >
                                        Thông tin chi tiết
                                    </Button>
                                </div>
                            </aside>
                        </div>
                    </Spin>
                </section>

                {/* Chương trình đang triển khai */}
                <section aria-label="Chương trình đang triển khai" className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-bold text-slate-900">Chương trình đang triển khai</h2>
                            <p className="text-sm text-slate-500">Các chương trình an sinh xã hội công khai tiếp nhận ủng hộ và hỗ trợ người dân</p>
                        </div>
                        <Link
                            href={`${basePath}/chuong-trinh`}
                            className="inline-flex items-center gap-1.5 text-sm font-semibold !text-[#11409a] hover:underline"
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
                                    className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-blue-200 hover:shadow-md"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <Tag color="green" className="!m-0">{getSocialAssistanceCategoryLabel(program.category)}</Tag>
                                        <span className="text-xs font-medium text-emerald-700">Đang triển khai</span>
                                    </div>
                                    <h3 className="mt-3 line-clamp-2 text-base font-bold text-slate-900">{program.title}</h3>
                                    <p className="mt-2 line-clamp-3 flex-1 text-sm text-slate-600">{program.publicDescription}</p>
                                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                                        <Link href={`${basePath}/chuong-trinh`} className="text-sm font-semibold !text-[#11409a] hover:underline">
                                            Xem chi tiết &amp; văn bản
                                        </Link>
                                        <Link href={`${basePath}/chuong-trinh#pledge`} className="text-sm font-semibold !text-emerald-700 hover:underline">
                                            Đăng ký ủng hộ
                                        </Link>
                                    </div>
                                </article>
                            ))}
                        </div>
                    ) : (
                        <div className="rounded-2xl border border-slate-200 bg-white py-10">
                            <Empty description="Chưa có chương trình đang triển khai" />
                        </div>
                    )}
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
                    <dl className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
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
                                <Typography.Text copyable strong className="font-mono text-base text-emerald-700">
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
                        <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white p-4">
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

                    <div className="flex items-center justify-between rounded-lg border border-blue-100 bg-blue-50/50 px-4 py-3 text-sm">
                        <span className="flex items-center gap-2 font-medium text-slate-700">
                            <Banknote size={16} className="text-[#11409a]" />
                            Tổng kinh phí hỗ trợ đã ghi nhận:
                        </span>
                        <strong className="text-[#11409a]">
                            {(overview?.totals.totalSupportAmount ?? 0).toLocaleString("vi-VN")} đ
                        </strong>
                    </div>
                </div>
            </Modal>
        </PublicAssistanceLayout>
    );
}

function HeroKpiCard({
    icon,
    label,
    value,
    detailHref
}: {
    icon: React.ReactNode;
    label: string;
    value: string;
    detailHref: string;
}) {
    return (
        <div className="flex flex-col justify-between rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md">
            <div className="flex items-center justify-between gap-2 text-sky-100">
                <span className="text-xs font-medium">{label}</span>
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-white/15">{icon}</span>
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-white sm:text-3xl">{value}</p>
            <Link
                href={detailHref}
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold !text-sky-200 hover:!text-white hover:underline"
            >
                <span>Xem chi tiết</span>
                <ArrowRight size={12} />
            </Link>
        </div>
    );
}
