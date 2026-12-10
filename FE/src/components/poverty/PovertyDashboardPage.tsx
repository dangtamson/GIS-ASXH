"use client";

import { api, ApiError } from "@/lib/api";
import { endpoints } from "@/lib/endpoints";
import type { PovertyArea, PovertyDashboard, WardOption } from "@/types/poverty";
import { formatNumber } from "@/components/poverty/poverty-utils";
import { formatCurrency } from "@/components/poverty/poverty-support-utils";
import {
    buildHouseholdManageHref,
    buildPovertyDashboardQuery,
    DEFAULT_CANTHO_PROVINCE_CODE,
    DEFAULT_CANTHO_PROVINCE_NAME,
    resolveDashboardTopChartData,
} from "@/components/poverty/poverty-location-utils";
import { type DashboardTrendMode, resolveDefaultDashboardTrendYear } from "@/components/poverty/command-dashboard/poverty-trend-utils";
import { TitleSpace } from "@/components/controller";
import { App, Empty, Select, Spin } from "antd";
import type { ApexOptions } from "apexcharts";
import { Activity, ArrowUpRight, Banknote, HandHeart, Home, UsersRound } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import YearlyTrendPanel from "@/components/poverty/command-dashboard/YearlyTrendPanel";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

type StatCardProps = {
    label: string;
    value: number | string;
    helper: string;
    icon: ReactNode;
    onClick?: () => void;
    tone: {
        card: string;
        icon: string;
        value: string;
        accent: string;
    };
};

function StatCard({ label, value, helper, icon, onClick, tone }: StatCardProps) {
    const formattedValue = typeof value === "number" ? formatNumber(value) : value;
    const interactiveClass = onClick
        ? "cursor-pointer transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40"
        : "";

    const content = (
        <>
            <div className={`absolute right-0 top-0 h-20 w-20 translate-x-7 -translate-y-7 rounded-full ${tone.accent}`} />
            <div className="relative flex items-start justify-between gap-3">
                <div className="min-w-0 text-left">
                    <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-medium text-gray-600">{label}</p>
                        {onClick ? <ArrowUpRight size={14} className="shrink-0 text-gray-400" /> : null}
                    </div>
                    <p className={`mt-2 break-words text-3xl font-semibold ${tone.value}`}>{formattedValue}</p>
                    <p className="mt-2 line-clamp-2 text-xs text-gray-500">{helper}</p>
                </div>
                <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${tone.icon}`}>
                    {icon}
                </span>
            </div>
        </>
    );

    if (onClick) {
        return (
            <button
                type="button"
                onClick={onClick}
                className={`relative block w-full min-w-0 overflow-hidden rounded-lg border p-5 text-left ${tone.card} ${interactiveClass}`}
            >
                {content}
            </button>
        );
    }

    return (
        <div className={`relative min-w-0 overflow-hidden rounded-lg border p-5 ${tone.card}`}>
            {content}
        </div>
    );
}

function ChartPanel({
    title,
    description,
    children,
    className = "",
}: {
    title: string;
    description: string;
    children: ReactNode;
    className?: string;
}) {
    return (
        <div className={`min-w-0 overflow-hidden rounded-lg border border-gray-200 bg-white p-5 shadow-sm ${className}`}>
            <div className="mb-4 min-w-0">
                <h3 className="text-base font-semibold text-gray-900">{title}</h3>
                <p className="mt-1 text-sm text-gray-500">{description}</p>
            </div>
            <div className="min-w-0">
                {children}
            </div>
        </div>
    );
}

export default function PovertyDashboardPage() {
    const router = useRouter();
    const { notification } = App.useApp();
    const [data, setData] = useState<PovertyDashboard>({});
    const [wardOptions, setWardOptions] = useState<WardOption[]>([]);
    const [areaOptions, setAreaOptions] = useState<PovertyArea[]>([]);
    const [selectedWardCode, setSelectedWardCode] = useState<string>();
    const [selectedAreaId, setSelectedAreaId] = useState<string>();
    const [loading, setLoading] = useState(false);
    const [trendMode, setTrendMode] = useState<DashboardTrendMode>("yearly");
    const [selectedTrendYear, setSelectedTrendYear] = useState<number>();
    const latestDashboardRequestId = useRef(0);

    const isWardLockedToSingleOption = wardOptions.length === 1;

    const loadData = useCallback(async () => {
        const requestId = ++latestDashboardRequestId.current;
        setLoading(true);
        try {
            const query = buildPovertyDashboardQuery({
                provinceCode: DEFAULT_CANTHO_PROVINCE_CODE,
                wardCode: selectedWardCode,
                areaId: selectedAreaId,
            });
            const result = await api.get<PovertyDashboard>(
                query ? `${endpoints.poverty.dashboard}?${query}` : endpoints.poverty.dashboard
            );
            if (requestId !== latestDashboardRequestId.current) {
                return;
            }
            setData(result);
        } catch (error) {
            if (requestId !== latestDashboardRequestId.current) {
                return;
            }
            notification.error({
                message: "Không thể tải dashboard hộ nghèo",
                description: error instanceof ApiError ? error.message : "Vui lòng thử lại",
            });
        } finally {
            if (requestId === latestDashboardRequestId.current) {
                setLoading(false);
            }
        }
    }, [notification, selectedAreaId, selectedWardCode]);

    const loadWards = useCallback(async () => {
        try {
            const result = await api.get<{ items?: WardOption[] }>(
                endpoints.poverty.locationWards(DEFAULT_CANTHO_PROVINCE_CODE)
            );
            const items = result.items ?? [];
            setWardOptions(items);
            setSelectedWardCode((current) => {
                if (current && items.some((item) => item.code === current)) {
                    return current;
                }
                return items.length === 1 ? items[0]?.code : undefined;
            });
        } catch (error) {
            notification.error({
                message: "Không thể tải danh sách xã/phường",
                description: error instanceof ApiError ? error.message : "Vui lòng thử lại",
            });
        }
    }, [notification]);

    const loadAreas = useCallback(async (wardCode: string) => {
        try {
            const result = await api.get<{ items?: PovertyArea[] }>(
                endpoints.poverty.locationAreas(wardCode)
            );
            const items = result.items ?? [];
            setAreaOptions(items);
            setSelectedAreaId((current) => (current && items.some((item) => item.id === current) ? current : undefined));
        } catch (error) {
            notification.error({
                message: "Không thể tải danh sách ấp/khu vực",
                description: error instanceof ApiError ? error.message : "Vui lòng thử lại",
            });
        }
    }, [notification]);

    useEffect(() => {
        void loadWards();
    }, [loadWards]);

    useEffect(() => {
        if (!selectedWardCode) {
            setAreaOptions([]);
            setSelectedAreaId(undefined);
            return;
        }
        void loadAreas(selectedWardCode);
    }, [loadAreas, selectedWardCode]);

    useEffect(() => {
        void loadData();
    }, [loadData]);

    useEffect(() => {
        const defaultYear = resolveDefaultDashboardTrendYear(data.trendAvailableYears, data.monthlyTrendByYear);

        setSelectedTrendYear((current) => {
            if (!defaultYear) {
                return undefined;
            }

            const availableYears = data.trendAvailableYears ?? [];
            if (current && availableYears.includes(current)) {
                return current;
            }

            return defaultYear;
        });
    }, [data.monthlyTrendByYear, data.trendAvailableYears]);

    const poorCount = Number(data.totals?.poor ?? 0);
    const nearPoorCount = Number(data.totals?.nearPoor ?? 0);
    const vulnerableCount = Number(data.totals?.vulnerable ?? 0);
    const includeVulnerableSlice = vulnerableCount > 0;
    const ratioSeries = includeVulnerableSlice ? [poorCount, nearPoorCount, vulnerableCount] : [poorCount, nearPoorCount];
    const totalRatioHouseholds = poorCount + nearPoorCount + (includeVulnerableSlice ? vulnerableCount : 0);

    const ratioOptions: ApexOptions = useMemo(() => ({
        labels: includeVulnerableSlice
            ? ["Hộ nghèo", "Hộ cận nghèo", "Hộ khó khăn, yếu thế"]
            : ["Hộ nghèo", "Hộ cận nghèo"],
        colors: includeVulnerableSlice ? ["#e63946", "#f77f00", "#7c3aed"] : ["#e63946", "#f77f00"],
        legend: {
            position: "bottom",
            fontSize: "12px",
            labels: { colors: "#4b5563", useSeriesColors: false },
            markers: { size: 7 },
        },
        chart: { toolbar: { show: false }, fontFamily: "Outfit, sans-serif" },
        dataLabels: { enabled: false },
        states: {
            hover: { filter: { type: "darken", value: 0.15 } },
            active: { filter: { type: "darken", value: 0.15 } },
        },
        plotOptions: {
            pie: {
                donut: {
                    size: "68%",
                    background: "transparent",
                    labels: {
                        show: true,
                        total: {
                            show: true,
                            label: "Tổng",
                            fontSize: "14px",
                            fontWeight: 600,
                            color: "#1f2937",
                            formatter: (w) => {
                                const totals = (w?.globals?.seriesTotals ?? []) as number[];
                                const sum = totals.reduce((acc, value) => acc + Number(value ?? 0), 0);
                                return formatNumber(sum || totalRatioHouseholds);
                            },
                        },
                    },
                },
            },
        },
        stroke: { width: 2, colors: ["white"] },
        tooltip: {
            theme: "light",
            fillSeriesColor: false,
        },
    }), [includeVulnerableSlice, totalRatioHouseholds]);

    const topChartData = useMemo(() => resolveDashboardTopChartData(data), [data]);

    const areaOptionsChart: ApexOptions = useMemo(() => ({
        chart: {
            type: "bar",
            stacked: true,
            toolbar: { show: false },
            fontFamily: "Outfit, sans-serif",
        },
        colors: ["#e63946", "#f77f00"],
        plotOptions: {
            bar: {
                borderRadius: 4,
                horizontal: true,
                barHeight: "60%",
                dataLabels: {
                    total: {
                        enabled: true,
                        offsetX: 6,
                        style: {
                            fontSize: "12px",
                            fontWeight: 600,
                            color: "#1f2937",
                        },
                    },
                },
            },
        },
        xaxis: { categories: topChartData.categories },
        dataLabels: {
            enabled: true,
            formatter: (value: number) => (Number(value) > 0 ? formatNumber(Number(value)) : ""),
            style: {
                fontSize: "11px",
                fontWeight: 600,
                colors: ["#ffffff"],
            },
        },
        legend: {
            position: "top",
            horizontalAlign: "left",
            fontSize: "12px",
            labels: { colors: "#4b5563" },
        },
        grid: { borderColor: "#eef2f7" },
        tooltip: {
            shared: true,
            intersect: false,
            theme: "light",
        },
    }), [topChartData.categories]);

    const overviewYearLabel = data.overview?.year ? `năm ${data.overview.year}` : "năm đang chọn";

    const handleDrilldown = useCallback((povertyType?: "POOR" | "NEAR_POOR") => {
        router.push(
            buildHouseholdManageHref({
                povertyType,
                wardCode: selectedWardCode,
                areaId: selectedAreaId,
            })
        );
    }, [router, selectedAreaId, selectedWardCode]);

    return (
        <div className="min-w-0 space-y-5">
            <TitleSpace title="Dashboard hộ nghèo" />
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
                <Select
                    disabled
                    value={DEFAULT_CANTHO_PROVINCE_CODE}
                    options={[{ value: DEFAULT_CANTHO_PROVINCE_CODE, label: DEFAULT_CANTHO_PROVINCE_NAME }]}
                    className="min-w-[220px]"
                    aria-label="Tỉnh/Thành phố"
                />
                <Select
                    allowClear={!isWardLockedToSingleOption}
                    showSearch
                    optionFilterProp="label"
                    value={selectedWardCode}
                    options={wardOptions.map((item) => ({
                        value: item.code,
                        label: item.fullName || item.name,
                    }))}
                    placeholder="Tất cả xã/phường"
                    className="min-w-[240px]"
                    disabled={isWardLockedToSingleOption}
                    onChange={(value) => {
                        setSelectedWardCode(value);
                        setSelectedAreaId(undefined);
                    }}
                />
                <Select
                    allowClear
                    showSearch
                    optionFilterProp="label"
                    value={selectedAreaId}
                    options={areaOptions.map((item) => ({
                        value: item.id,
                        label: item.name,
                    }))}
                    placeholder="Tất cả ấp/khu vực"
                    className="min-w-[240px]"
                    disabled={!selectedWardCode}
                    onChange={setSelectedAreaId}
                />
            </div>
            <Spin spinning={loading}>
                <div className="grid min-w-0 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
                    <StatCard
                        label="Tổng số hộ (toàn địa bàn)"
                        value={Number(data.overview?.totalHouseholds ?? 0)}
                        helper={`Theo thông tin chung ${overviewYearLabel}`}
                        icon={<Home size={21} />}
                        tone={{
                            card: "border-sky-100 bg-sky-50/70",
                            icon: "bg-sky-600 text-white",
                            value: "text-sky-700",
                            accent: "bg-sky-200/60",
                        }}
                    />
                    <StatCard
                        label="Tổng số nhân khẩu"
                        value={Number(data.overview?.totalMembers ?? 0)}
                        helper={`Theo thông tin chung ${overviewYearLabel}`}
                        icon={<UsersRound size={21} />}
                        tone={{
                            card: "border-indigo-100 bg-indigo-50/70",
                            icon: "bg-indigo-600 text-white",
                            value: "text-indigo-700",
                            accent: "bg-indigo-200/60",
                        }}
                    />
                    <StatCard
                        label="Tổng hộ nghèo/cận nghèo"
                        value={Number(data.totals?.total ?? 0)}
                        helper="Nhấn để xem danh sách hộ nghèo và cận nghèo"
                        icon={<Home size={21} />}
                        onClick={() => handleDrilldown(undefined)}
                        tone={{
                            card: "border-blue-100 bg-blue-50/70",
                            icon: "bg-blue-600 text-white",
                            value: "text-blue-700",
                            accent: "bg-blue-200/60",
                        }}
                    />
                    <StatCard
                        label="Hộ nghèo"
                        value={poorCount}
                        helper="Nhấn để lọc danh sách hộ nghèo"
                        icon={<UsersRound size={21} />}
                        onClick={() => handleDrilldown("POOR")}
                        tone={{
                            card: "border-red-100 bg-red-50/70",
                            icon: "bg-red-600 text-white",
                            value: "text-red-700",
                            accent: "bg-red-200/60",
                        }}
                    />
                    <StatCard
                        label="Hộ cận nghèo"
                        value={nearPoorCount}
                        helper="Nhấn để lọc danh sách hộ cận nghèo"
                        icon={<Activity size={21} />}
                        onClick={() => handleDrilldown("NEAR_POOR")}
                        tone={{
                            card: "border-amber-100 bg-amber-50/80",
                            icon: "bg-amber-500 text-white",
                            value: "text-amber-700",
                            accent: "bg-amber-200/70",
                        }}
                    />
                </div>
                <div className="mt-5 grid min-w-0 gap-4 xl:grid-cols-5">
                    <ChartPanel title="Tỷ lệ loại hộ" description="So sánh cơ cấu hộ nghèo, hộ cận nghèo và hộ yếu thế" className="sm:col-span-2 sm:grid-cols-2 xl:grid-cols-4">
                        <div className="flex min-h-[300px] min-w-0 items-center justify-center">
                            {totalRatioHouseholds > 0 ? (
                                <div className="w-full">
                                    <Chart
                                        key={`ratio-${poorCount}-${nearPoorCount}-${vulnerableCount}`}
                                        options={ratioOptions}
                                        series={ratioSeries}
                                        type="donut"
                                        height={300}
                                    />
                                </div>
                            ) : (
                                <Empty description="Chưa có dữ liệu hộ nghèo/cận nghèo theo bộ lọc" />
                            )}
                        </div>
                    </ChartPanel>
                    <div className="rounded-lg border border-emerald-100 bg-emerald-50/40 p-4 shadow-sm xl:grid-cols-4 sm:col-span-1">
                        <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-1">
                            <StatCard
                                label="Chương trình ASXH đang triển khai"
                                value={Number(data.socialAssistanceSummary?.activeProgramsCount ?? 0)}
                                helper="Các chương trình an sinh xã hội đã công bố và đang hoạt động"
                                icon={<HandHeart size={21} />}
                                onClick={() => router.push("/an-sinh/chuong-trinh")}
                                tone={{
                                    card: "border-emerald-100 bg-emerald-50/80",
                                    icon: "bg-emerald-600 text-white",
                                    value: "text-emerald-700",
                                    accent: "bg-emerald-200/70",
                                }}
                            />
                            <StatCard
                                label="Số hộ dân được hỗ trợ"
                                value={Number(data.socialAssistanceSummary?.supportedHouseholdsCount ?? 0)}
                                helper="Số hộ nghèo, cận nghèo, yếu thế đã tiếp nhận hỗ trợ trên địa bàn"
                                icon={<UsersRound size={21} />}
                                tone={{
                                    card: "border-teal-100 bg-teal-50/80",
                                    icon: "bg-teal-600 text-white",
                                    value: "text-teal-700",
                                    accent: "bg-teal-200/70",
                                }}
                            />
                            <StatCard
                                label="Tổng số tiền hỗ trợ"
                                value={formatCurrency(data.socialAssistanceSummary?.totalSupportAmount ?? 0)}
                                helper="Tổng kinh phí hỗ trợ đã ghi nhận theo bộ lọc địa bàn"
                                icon={<Banknote size={21} />}
                                tone={{
                                    card: "border-cyan-100 bg-cyan-50/80",
                                    icon: "bg-cyan-600 text-white",
                                    value: "text-cyan-700",
                                    accent: "bg-cyan-200/70",
                                }}
                            />
                        </div>
                    </div>
                    <YearlyTrendPanel
                        className="sm:col-span-2 xl:grid-cols-6"
                        yearlyData={data.yearlyTrend}
                        monthlyData={data.monthlyTrendByYear}
                        availableYears={data.trendAvailableYears}
                        mode={trendMode}
                        selectedYear={selectedTrendYear}
                        onModeChange={setTrendMode}
                        onSelectedYearChange={setSelectedTrendYear}
                    />
                </div>
                <div className="mt-5 grid min-w-0 gap-4">
                    <ChartPanel title={topChartData.title} description={topChartData.description} className="">
                        <div className="min-h-[360px] min-w-0">
                            {topChartData.categories.length > 0 ? (
                                <Chart
                                    key={`top-${topChartData.level}-${topChartData.categories.join("|")}`}
                                    options={areaOptionsChart}
                                    series={[
                                        { name: "Hộ nghèo", data: topChartData.poorSeries },
                                        { name: "Hộ cận nghèo", data: topChartData.nearPoorSeries },
                                    ]}
                                    type="bar"
                                    height={360}
                                />
                            ) : (
                                <div className="flex min-h-[360px] items-center justify-center">
                                    <Empty description="Chưa có dữ liệu thống kê theo địa bàn" />
                                </div>
                            )}
                        </div>
                    </ChartPanel>
                </div>
            </Spin>
        </div>
    );
}
