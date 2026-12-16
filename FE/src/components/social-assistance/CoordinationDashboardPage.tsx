"use client";

import { api, ApiError } from "@/lib/api";
import { endpoints } from "@/lib/endpoints";
import {
    buildSocialAssistanceDashboardQuery,
    getSocialAssistanceCategoryLabel
} from "@/lib/social-assistance-utils";
import type { SocialAssistanceDashboard, SocialAssistanceProgramStatus } from "@/types/social-assistance";
import {
    Alert,
    App,
    Button,
    Empty,
    Input,
    Progress,
    Select,
    Spin,
    Table,
    Tabs,
    Tag
} from "antd";
import type { TableColumnsType } from "antd";
import type { ApexOptions } from "apexcharts";
import dayjs from "dayjs";
import {
    Activity,
    AlertTriangle,
    Award,
    Building2,
    ChartNoAxesCombined,
    CheckCircle2,
    Download,
    FileText,
    FolderHeart,
    HandCoins,
    HeartHandshake,
    MapPin,
    Newspaper,
    RefreshCw,
    RotateCcw,
    Sparkles,
    Target,
    TrendingUp,
    UserRound,
    UsersRound
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { SocialAssistancePage, SocialAssistanceToolbar } from "./SocialAssistanceLayout";

const Chart = dynamic(() => import("react-apexcharts"), { ssr: false });

type DashboardFilters = {
    from?: string;
    to?: string;
    provinceCode?: string;
    wardCode?: string;
    programId?: string;
    requestStatus?: string;
};

type PeriodPreset = "all" | "year" | "quarter" | "month" | "custom";
type ProgramRow = NonNullable<SocialAssistanceDashboard["programOverview"]>[number];
type WardRow = NonNullable<SocialAssistanceDashboard["wardBreakdown"]>[number];
type CategoryRow = NonNullable<NonNullable<SocialAssistanceDashboard["executive"]>["requests"]["byCategory"]>[number];

const PROGRAM_STATUS_META: Record<SocialAssistanceProgramStatus, { label: string; color: string }> = {
    PUBLISHED: { label: "Đang công khai", color: "green" },
    DRAFT: { label: "Bản nháp", color: "default" },
    CLOSED: { label: "Đã kết thúc", color: "orange" }
};

const formatVnd = (amount: number): string => `${Math.round(amount).toLocaleString("vi-VN")} đ`;

const formatCompactVnd = (amount: number): string => {
    if (!Number.isFinite(amount) || amount === 0) return "0 đ";
    if (amount >= 1_000_000_000) {
        const val = amount / 1_000_000_000;
        return `${val.toLocaleString("vi-VN", { maximumFractionDigits: 2 })} tỷ đ`;
    }
    if (amount >= 1_000_000) {
        const val = amount / 1_000_000;
        return `${val.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tr đ`;
    }
    return `${Math.round(amount).toLocaleString("vi-VN")} đ`;
};

const buildPresetDates = (preset: Exclude<PeriodPreset, "custom">): { from?: string; to?: string } => {
    const now = dayjs();
    if (preset === "all") return { from: undefined, to: undefined };
    if (preset === "year") {
        return {
            from: now.startOf("year").format("YYYY-MM-DD"),
            to: now.endOf("year").format("YYYY-MM-DD")
        };
    }
    if (preset === "quarter") {
        const quarterStartMonth = Math.floor(now.month() / 3) * 3;
        const start = now.month(quarterStartMonth).startOf("month");
        const end = start.add(2, "month").endOf("month");
        return {
            from: start.format("YYYY-MM-DD"),
            to: end.format("YYYY-MM-DD")
        };
    }
    return {
        from: now.startOf("month").format("YYYY-MM-DD"),
        to: now.endOf("month").format("YYYY-MM-DD")
    };
};

function ExecutiveKpiCard({
    label,
    value,
    subtext,
    accent,
    icon: Icon,
    badge,
    progressPercent
}: {
    label: string;
    value: string;
    subtext: string;
    accent: "red" | "orange" | "amber" | "emerald" | "sky" | "teal";
    icon: typeof FolderHeart;
    badge?: string;
    progressPercent?: number;
}) {
    const toneStyles = {
        red: {
            border: "border-rose-200/80",
            iconBg: "bg-rose-50 text-[#b91c1c] ring-rose-200/80",
            value: "text-[#991b1b]",
            badge: "bg-rose-50 text-rose-700"
        },
        orange: {
            border: "border-orange-200/80",
            iconBg: "bg-orange-50 text-[#b93815] ring-orange-200/80",
            value: "text-[#9a2810]",
            badge: "bg-orange-50 text-[#b93815]"
        },
        amber: {
            border: "border-amber-200/80",
            iconBg: "bg-amber-50 text-amber-700 ring-amber-200/80",
            value: "text-amber-800",
            badge: "bg-amber-50 text-amber-800"
        },
        emerald: {
            border: "border-emerald-200/80",
            iconBg: "bg-emerald-50 text-emerald-700 ring-emerald-200/80",
            value: "text-emerald-800",
            badge: "bg-emerald-50 text-emerald-700"
        },
        sky: {
            border: "border-sky-200/80",
            iconBg: "bg-sky-50 text-sky-700 ring-sky-200/80",
            value: "text-sky-900",
            badge: "bg-sky-50 text-sky-700"
        },
        teal: {
            border: "border-teal-200/80",
            iconBg: "bg-teal-50 text-teal-700 ring-teal-200/80",
            value: "text-teal-900",
            badge: "bg-teal-50 text-teal-700"
        }
    }[accent];

    return (
        <div
            className={`flex min-w-0 flex-col justify-between rounded-2xl border ${toneStyles.border} bg-white p-4 shadow-xs transition hover:shadow-sm`}
        >
            <div className="flex items-start justify-between gap-2">
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ring-1 ${toneStyles.iconBg}`}>
                    <Icon size={19} />
                </span>
                {badge ? (
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${toneStyles.badge}`}>
                        {badge}
                    </span>
                ) : null}
            </div>
            <div className="mt-3 min-w-0">
                <p className="text-xs font-semibold text-slate-500">{label}</p>
                <p className={`mt-1 break-words text-xl font-extrabold tracking-tight sm:text-2xl ${toneStyles.value}`}>
                    {value}
                </p>
                {typeof progressPercent === "number" ? (
                    <div className="mt-2">
                        <Progress
                            percent={progressPercent}
                            size="small"
                            showInfo={false}
                            strokeColor={progressPercent >= 100 ? "#15803d" : "#b93815"}
                            railColor="#f1f5f9"
                        />
                    </div>
                ) : null}
                <p className="mt-1.5 text-xs leading-4 text-slate-500">{subtext}</p>
            </div>
        </div>
    );
}

export default function CoordinationDashboardPage() {
    const { message } = App.useApp();
    const [periodPreset, setPeriodPreset] = useState<PeriodPreset>("all");
    const [filters, setFilters] = useState<DashboardFilters>({});
    const [data, setData] = useState<SocialAssistanceDashboard | null>(null);
    const [loading, setLoading] = useState(true);
    const [exporting, setExporting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const loadDashboard = useCallback(async (nextFilters: DashboardFilters) => {
        setLoading(true);
        setError(null);
        const query = buildSocialAssistanceDashboardQuery(nextFilters);
        try {
            const result = await api.get<SocialAssistanceDashboard>(
                query ? `${endpoints.socialAssistance.dashboard}?${query}` : endpoints.socialAssistance.dashboard
            );
            setData(result);
        } catch (loadError: unknown) {
            setError(loadError instanceof ApiError ? loadError.message : "Không thể tải dữ liệu báo cáo tổng quan.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadDashboard(filters);
    }, [filters, loadDashboard]);

    const applyPreset = (preset: Exclude<PeriodPreset, "custom">) => {
        setPeriodPreset(preset);
        const dates = buildPresetDates(preset);
        setFilters((prev) => ({ ...prev, from: dates.from, to: dates.to }));
    };

    const handleReset = () => {
        setPeriodPreset("all");
        setFilters({});
    };

    const summary = data?.summary;
    const exec = data?.executive;
    const programOverview = useMemo(() => data?.programOverview ?? [], [data?.programOverview]);
    const wardBreakdown = useMemo(() => data?.wardBreakdown ?? [], [data?.wardBreakdown]);
    const monthlyTrend = useMemo(() => data?.monthlyTrend ?? [], [data?.monthlyTrend]);
    const wardOptions = useMemo(() => data?.wardOptions ?? [], [data?.wardOptions]);
    const isWardScoped = data?.scopeMeta?.level === "WARD";

    const scopeSubtitle = isWardScoped
        ? `Phạm vi địa bàn xã/phường (${wardOptions.map((w) => w.name).join(", ") || "Cấp cơ sở"})`
        : "Phạm vi toàn Thành phố Cần Thơ (103 xã, phường)";

    // Chart 1: Program Budget vs Pledged vs Received
    const chartPrograms = useMemo(
        () => programOverview.slice(0, 10),
        [programOverview]
    );
    const programChartOptions = useMemo<ApexOptions>(
        () => ({
            chart: { type: "bar", toolbar: { show: false }, fontFamily: "inherit" },
            plotOptions: {
                bar: {
                    horizontal: true,
                    borderRadius: 4,
                    barHeight: "68%"
                }
            },
            colors: ["#94a3b8", "#f59e0b", "#15803d"],
            dataLabels: { enabled: false },
            grid: { borderColor: "#f1f5f9", strokeDashArray: 4 },
            xaxis: {
                categories: chartPrograms.map((p) => (p.title.length > 34 ? `${p.title.slice(0, 34)}…` : p.title)),
                labels: {
                    formatter: (val) => formatCompactVnd(Number(val)),
                    style: { colors: "#64748b", fontSize: "11px" }
                }
            },
            yaxis: {
                labels: {
                    maxWidth: 210,
                    style: { colors: "#334155", fontSize: "12px", fontWeight: 600 }
                }
            },
            legend: { position: "top", horizontalAlign: "right", fontSize: "12px", labels: { colors: "#334155" } },
            tooltip: {
                y: { formatter: (val) => formatVnd(val) }
            }
        }),
        [chartPrograms]
    );
    const programChartSeries = useMemo(
        () => [
            { name: "Nhu cầu dự kiến", data: chartPrograms.map((p) => p.estimatedBudget) },
            { name: "Đã cam kết", data: chartPrograms.map((p) => p.pledgedCashAmount) },
            { name: "Đã tiếp nhận", data: chartPrograms.map((p) => p.receivedCashAmount) }
        ],
        [chartPrograms]
    );

    // Chart 2: Requests Status Donut
    const requestDonutData = useMemo(() => {
        if (!exec) return { labels: [], series: [], colors: [] };
        const entries = [
            { label: "Mới tiếp nhận", value: exec.requests.received, color: "#f59e0b" },
            { label: "Đang xác minh", value: exec.requests.inReview, color: "#0284c7" },
            { label: "Cần bổ sung", value: exec.requests.needsInformation, color: "#f97316" },
            { label: "Đã xác minh", value: exec.requests.verified, color: "#0d9488" },
            { label: "Đã hỗ trợ", value: exec.requests.supported, color: "#15803d" },
            { label: "Từ chối", value: exec.requests.rejected, color: "#dc2626" }
        ].filter((item) => item.value > 0);
        return {
            labels: entries.map((e) => e.label),
            series: entries.map((e) => e.value),
            colors: entries.map((e) => e.color)
        };
    }, [exec]);

    const requestDonutOptions = useMemo<ApexOptions>(
        () => ({
            chart: { type: "donut", fontFamily: "inherit" },
            labels: requestDonutData.labels,
            colors: requestDonutData.colors,
            legend: { position: "bottom", fontSize: "12px", labels: { colors: "#334155" } },
            dataLabels: { enabled: true, formatter: (val: number) => `${Math.round(val)}%` },
            plotOptions: {
                pie: {
                    donut: {
                        size: "64%",
                        labels: {
                            show: true,
                            total: {
                                show: true,
                                label: "Tổng hồ sơ",
                                fontSize: "12px",
                                color: "#64748b",
                                formatter: () => String(exec?.requests.total ?? 0)
                            }
                        }
                    }
                }
            }
        }),
        [exec?.requests.total, requestDonutData]
    );

    // Chart 3: Monthly Trend (Requests + Cash Raised)
    const trendChartOptions = useMemo<ApexOptions>(
        () => ({
            chart: { type: "line", toolbar: { show: false }, fontFamily: "inherit" },
            stroke: { width: [0, 0, 3], curve: "smooth" },
            plotOptions: { bar: { columnWidth: "44%", borderRadius: 4 } },
            colors: ["#b93815", "#15803d", "#0284c7"],
            grid: { borderColor: "#f1f5f9", strokeDashArray: 4 },
            xaxis: {
                categories: monthlyTrend.map((m) => m.label),
                labels: { style: { colors: "#475569", fontSize: "11px" } }
            },
            yaxis: [
                {
                    title: { text: "Số hồ sơ yêu cầu", style: { color: "#64748b", fontSize: "11px" } },
                    labels: { formatter: (val) => `${Math.round(val)}`, style: { colors: "#64748b" } }
                },
                {
                    opposite: true,
                    title: { text: "Kinh phí tiếp nhận (VNĐ)", style: { color: "#0284c7", fontSize: "11px" } },
                    labels: { formatter: (val) => formatCompactVnd(val), style: { colors: "#0284c7" } }
                }
            ],
            legend: { position: "top", horizontalAlign: "right", fontSize: "12px" },
            tooltip: {
                shared: true,
                y: {
                    formatter: (val, opts) => (opts.seriesIndex === 2 ? formatVnd(val) : `${Math.round(val)} hồ sơ`)
                }
            }
        }),
        [monthlyTrend]
    );

    const trendChartSeries = useMemo(
        () => [
            { name: "Yêu cầu tiếp nhận", type: "column", data: monthlyTrend.map((m) => m.requestsCount) },
            { name: "Yêu cầu đã hỗ trợ", type: "column", data: monthlyTrend.map((m) => m.supportedRequestsCount) },
            { name: "Kinh phí tiếp nhận", type: "line", data: monthlyTrend.map((m) => m.receivedCashAmount) }
        ],
        [monthlyTrend]
    );

    // Export multi-sheet Excel report for leadership briefing
    const handleExportExcel = async () => {
        if (!data || !exec) return;
        setExporting(true);
        try {
            const XLSX = await import("xlsx-js-style");
            const wb = XLSX.utils.book_new();

            const kpiRows = [
                ["BÁO CÁO TỔNG QUAN AN SINH XÃ HỘI — PHỤC VỤ CHỈ ĐẠO ĐIỀU HÀNH"],
                [`Phạm vi: ${scopeSubtitle}`],
                [`Thời gian xuất báo cáo: ${dayjs().format("DD/MM/YYYY HH:mm")}`],
                [`Kỳ lọc: ${filters.from || "Từ đầu"} đến ${filters.to || "Hiện tại"}`],
                [],
                ["Nhóm chỉ tiêu", "Chỉ tiêu", "Giá trị", "Ghi chú"],
                ["Chương trình", "Tổng số chương trình vận động", exec.programs.total, `${exec.programs.published} đang công khai, ${exec.programs.featured} nổi bật`],
                ["Đối tượng", "Tổng đối tượng cần hỗ trợ", exec.targets.total, `${exec.targets.needingSupport} đang kêu gọi, ${exec.targets.inProgress} đang triển khai, ${exec.targets.completed} hoàn thành`],
                ["Kinh phí", "Tổng nhu cầu kinh phí dự kiến (VNĐ)", exec.targets.estimatedBudget, "Tổng hợp từ các đối tượng cần hỗ trợ"],
                ["Tài trợ", "Tổng lượt đăng ký ủng hộ", exec.pledges.totalCount, `${exec.pledges.organizationCount} tổ chức/DN, ${exec.pledges.individualCount} cá nhân`],
                ["Tài trợ", "Tổng tiền mặt đã cam kết (VNĐ)", exec.pledges.pledgedCashAmount, `${exec.pledges.cashCount} lượt tiền mặt, ${exec.pledges.inKindCount} lượt hiện vật`],
                ["Tài trợ", "Tổng tiền mặt đã tiếp nhận / đối soát (VNĐ)", exec.pledges.receivedCashAmount, `Đạt ${exec.pledges.fundingRatePercent}% nhu cầu dự kiến`],
                ["Yêu cầu hỗ trợ", "Tổng yêu cầu hỗ trợ cộng đồng", exec.requests.total, `${exec.requests.backlog} đang chờ xử lý, ${exec.requests.verified} đã xác minh, ${exec.requests.supported} đã hỗ trợ`],
                ["Yêu cầu hỗ trợ", "Kinh phí đã hỗ trợ trực tiếp (VNĐ)", exec.requests.directSupportAmount, `Ủng hộ liên kết hồ sơ: ${formatVnd(exec.requests.linkedPledgeCashAmount)}`],
                ["Truyền thông", "Công văn hỗ trợ đã công khai", exec.communications.dispatchesPublished, `Tổng ${exec.communications.dispatchesTotal} công văn`],
                ["Truyền thông", "Tin bài triển khai đã công khai", exec.communications.newsPublished, `Tổng ${exec.communications.newsTotal} tin bài`]
            ];
            const wsKpi = XLSX.utils.aoa_to_sheet(kpiRows);
            wsKpi["!cols"] = [{ wch: 18 }, { wch: 40 }, { wch: 22 }, { wch: 46 }];
            XLSX.utils.book_append_sheet(wb, wsKpi, "Tong_quan_KPI");

            const progRows = [
                ["STT", "Chương trình vận động", "Lĩnh vực", "Trạng thái", "Nổi bật", "Thời gian", "Số đối tượng", "Hoàn thành", "Nhu cầu kinh phí (VNĐ)", "Cam kết (VNĐ)", "Đã tiếp nhận (VNĐ)", "Tiến độ (%)", "Hiện vật (lượt)", "Công văn", "Tin triển khai"],
                ...programOverview.map((p, idx) => [
                    idx + 1,
                    p.title,
                    getSocialAssistanceCategoryLabel(p.category),
                    PROGRAM_STATUS_META[p.status]?.label ?? p.status,
                    p.isFeatured ? "Có" : "Không",
                    `${p.startDate} - ${p.endDate}`,
                    p.targetCount,
                    p.completedTargetCount,
                    p.estimatedBudget,
                    p.pledgedCashAmount,
                    p.receivedCashAmount,
                    p.fundingProgressPercent,
                    p.inKindPledgeCount,
                    p.dispatchCount,
                    p.newsCount
                ])
            ];
            const wsProg = XLSX.utils.aoa_to_sheet(progRows);
            wsProg["!cols"] = [{ wch: 5 }, { wch: 42 }, { wch: 18 }, { wch: 16 }, { wch: 9 }, { wch: 22 }, { wch: 12 }, { wch: 12 }, { wch: 20 }, { wch: 18 }, { wch: 18 }, { wch: 12 }, { wch: 14 }, { wch: 10 }, { wch: 12 }];
            XLSX.utils.book_append_sheet(wb, wsProg, "Chuong_trinh");

            const wardRows = [
                ["STT", "Mã xã/phường", "Tên xã/phường", "Đối tượng cần hỗ trợ", "Nhu cầu kinh phí (VNĐ)", "Yêu cầu tiếp nhận", "Chờ xử lý", "Đã xác minh", "Đã hỗ trợ", "Kinh phí hỗ trợ trực tiếp (VNĐ)", "Ủng hộ liên kết (VNĐ)"],
                ...wardBreakdown.map((w, idx) => [
                    idx + 1,
                    w.wardCode,
                    w.wardName,
                    w.targetCount,
                    w.targetEstimatedBudget,
                    w.requestsTotal,
                    w.requestsBacklog,
                    w.requestsVerified,
                    w.requestsSupported,
                    w.directSupportAmount,
                    w.linkedPledgeAmount
                ])
            ];
            const wsWard = XLSX.utils.aoa_to_sheet(wardRows);
            wsWard["!cols"] = [{ wch: 5 }, { wch: 14 }, { wch: 26 }, { wch: 18 }, { wch: 22 }, { wch: 16 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 24 }, { wch: 20 }];
            XLSX.utils.book_append_sheet(wb, wsWard, "Theo_Xa_Phuong");

            const donorRows = [
                ["STT", "Đơn vị / Nhà hảo tâm", "Phân loại", "Số lượt đăng ký", "Cam kết tiền mặt (VNĐ)", "Đã tiếp nhận (VNĐ)", "Lượt hiện vật"],
                ...exec.pledges.topDonors.map((d, idx) => [
                    idx + 1,
                    d.donorName,
                    d.donorType === "ORGANIZATION" ? "Tổ chức / Doanh nghiệp" : "Cá nhân",
                    d.pledgeCount,
                    d.pledgedCashAmount,
                    d.receivedCashAmount,
                    d.inKindCount
                ])
            ];
            const wsDonors = XLSX.utils.aoa_to_sheet(donorRows);
            wsDonors["!cols"] = [{ wch: 5 }, { wch: 36 }, { wch: 24 }, { wch: 16 }, { wch: 22 }, { wch: 22 }, { wch: 14 }];
            XLSX.utils.book_append_sheet(wb, wsDonors, "Nha_tai_tro");

            const fileName = `bao-cao-tong-quan-an-sinh-${dayjs().format("YYYY-MM-DD")}.xlsx`;
            XLSX.writeFile(wb, fileName);
            message.success(`Đã xuất báo cáo Excel: ${fileName}`);
        } catch {
            message.error("Không thể xuất tệp Excel lúc này.");
        } finally {
            setExporting(false);
        }
    };

    const programColumns: TableColumnsType<ProgramRow> = [
        {
            title: "Chương trình vận động",
            dataIndex: "title",
            key: "title",
            width: 280,
            render: (title, row) => (
                <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                        {row.isFeatured ? (
                            <Tag color="gold" className="!m-0 text-[11px] font-semibold">
                                ★ Nổi bật
                            </Tag>
                        ) : null}
                        <Tag color={PROGRAM_STATUS_META[row.status]?.color ?? "default"} className="!m-0 text-[11px]">
                            {PROGRAM_STATUS_META[row.status]?.label ?? row.status}
                        </Tag>
                    </div>
                    <p className="!m-0 font-semibold text-slate-900">{title}</p>
                    <p className="!m-0 text-xs text-slate-500">
                        {getSocialAssistanceCategoryLabel(row.category)} · {dayjs(row.startDate).format("DD/MM/YYYY")} –{" "}
                        {dayjs(row.endDate).format("DD/MM/YYYY")}
                    </p>
                </div>
            )
        },
        {
            title: "Đối tượng",
            key: "targets",
            width: 115,
            align: "right",
            render: (_, row) => (
                <div className="text-right">
                    <div className="font-bold text-slate-900">{row.targetCount.toLocaleString("vi-VN")}</div>
                    <div className="text-[11px] text-emerald-700">{row.completedTargetCount} hoàn thành</div>
                </div>
            )
        },
        {
            title: "Nhu cầu dự kiến",
            dataIndex: "estimatedBudget",
            key: "estimatedBudget",
            width: 145,
            align: "right",
            render: (val: number) => <span className="font-semibold text-slate-800">{formatVnd(val)}</span>
        },
        {
            title: "Cam kết / Tiếp nhận",
            key: "funding",
            width: 210,
            render: (_, row) => (
                <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-emerald-700">{formatCompactVnd(row.receivedCashAmount)}</span>
                        <span className="text-slate-500">Cam kết: {formatCompactVnd(row.pledgedCashAmount)}</span>
                    </div>
                    <Progress
                        percent={row.fundingProgressPercent}
                        size="small"
                        strokeColor={row.fundingProgressPercent >= 100 ? "#15803d" : "#b93815"}
                        railColor="#e2e8f0"
                    />
                    <div className="text-[11px] text-slate-500">
                        {row.confirmedPledgeCount}/{row.pledgeCount} lượt đã nhận
                        {row.inKindPledgeCount > 0 ? ` · ${row.inKindPledgeCount} hiện vật` : ""}
                    </div>
                </div>
            )
        },
        {
            title: "Văn bản & Tin tức",
            key: "docs",
            width: 130,
            align: "center",
            render: (_, row) => (
                <div className="flex flex-wrap justify-center gap-1">
                    <Tag color="cyan" className="!m-0 text-[11px]">{row.dispatchCount} CV</Tag>
                    <Tag color="orange" className="!m-0 text-[11px]">{row.newsCount} Tin</Tag>
                </div>
            )
        }
    ];

    const wardColumns: TableColumnsType<WardRow> = [
        {
            title: "Xã / Phường",
            dataIndex: "wardName",
            key: "wardName",
            width: 200,
            render: (name: string, row) => (
                <div>
                    <div className="font-semibold text-slate-900">{name}</div>
                    <div className="text-[11px] text-slate-400">Mã: {row.wardCode}</div>
                </div>
            )
        },
        {
            title: "Đối tượng kêu gọi",
            dataIndex: "targetCount",
            key: "targetCount",
            width: 120,
            align: "right",
            render: (val: number) => <span className="font-semibold text-slate-800">{val.toLocaleString("vi-VN")}</span>
        },
        {
            title: "Nhu cầu kinh phí",
            dataIndex: "targetEstimatedBudget",
            key: "targetEstimatedBudget",
            width: 150,
            align: "right",
            render: (val: number) => <span className="font-medium text-amber-800">{formatVnd(val)}</span>
        },
        {
            title: "Yêu cầu hỗ trợ",
            dataIndex: "requestsTotal",
            key: "requestsTotal",
            width: 110,
            align: "right",
            render: (val: number) => <span className="font-bold text-slate-900">{val.toLocaleString("vi-VN")}</span>
        },
        {
            title: "Chờ xử lý",
            dataIndex: "requestsBacklog",
            key: "requestsBacklog",
            width: 95,
            align: "right",
            render: (val: number) =>
                val > 0 ? <Tag color="orange" className="!m-0 font-semibold">{val}</Tag> : <span className="text-slate-400">0</span>
        },
        {
            title: "Đã xác minh",
            dataIndex: "requestsVerified",
            key: "requestsVerified",
            width: 100,
            align: "right",
            render: (val: number) => <span className="font-semibold text-cyan-700">{val}</span>
        },
        {
            title: "Đã hỗ trợ",
            dataIndex: "requestsSupported",
            key: "requestsSupported",
            width: 95,
            align: "right",
            render: (val: number) => <span className="font-semibold text-emerald-700">{val}</span>
        },
        {
            title: "Hỗ trợ trực tiếp",
            dataIndex: "directSupportAmount",
            key: "directSupportAmount",
            width: 150,
            align: "right",
            render: (val: number) => <span className="font-semibold text-emerald-800">{formatVnd(val)}</span>
        }
    ];

    const categoryColumns: TableColumnsType<CategoryRow> = [
        {
            title: "Nhóm nhu cầu hỗ trợ",
            dataIndex: "category",
            key: "category",
            render: (cat: string) => <span className="font-semibold text-slate-900">{getSocialAssistanceCategoryLabel(cat)}</span>
        },
        { title: "Tổng yêu cầu", dataIndex: "total", key: "total", align: "right" },
        {
            title: "Chờ xử lý",
            dataIndex: "backlog",
            key: "backlog",
            align: "right",
            render: (val: number) => (val > 0 ? <Tag color="orange" className="!m-0">{val}</Tag> : 0)
        },
        { title: "Đã xác minh", dataIndex: "verified", key: "verified", align: "right" },
        {
            title: "Đã hỗ trợ",
            dataIndex: "supported",
            key: "supported",
            align: "right",
            render: (val: number) => <span className="font-semibold text-emerald-700">{val}</span>
        },
        {
            title: "Tỷ lệ xử lý",
            key: "rate",
            width: 180,
            render: (_, row) => {
                const pct = row.total > 0 ? Math.round(((row.verified + row.supported) / row.total) * 100) : 0;
                return <Progress percent={pct} size="small" strokeColor="#15803d" />;
            }
        }
    ];

    return (
        <SocialAssistancePage
            title="Báo cáo tổng quan An sinh xã hội"
            icon={ChartNoAxesCombined}
            actions={
                <>
                    <Button
                        type="primary"
                        icon={<Download size={15} />}
                        loading={exporting}
                        disabled={!exec}
                        onClick={() => void handleExportExcel()}
                    >
                        Xuất báo cáo Excel
                    </Button>
                    {!isWardScoped ? (
                        <Link href="/an-sinh/chuong-trinh">
                            <Button icon={<FolderHeart size={15} />}>Chương trình</Button>
                        </Link>
                    ) : null}
                    <Link href="/an-sinh/tiep-nhan">
                        <Button icon={<UsersRound size={15} />}>Yêu cầu hỗ trợ</Button>
                    </Link>
                    <Button
                        icon={<RefreshCw size={15} />}
                        onClick={() => void loadDashboard(filters)}
                        loading={loading}
                    >
                        Làm mới
                    </Button>
                </>
            }
        >
            {/* Scope Banner + Filter Bar */}
            <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-gradient-to-r from-[#fff8f4] via-white to-[#fffbeb] px-4 py-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-700">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-2.5 py-1 text-[#9a2810] ring-1 ring-orange-200/80">
                            <MapPin size={13} />
                            {scopeSubtitle}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-500">Cập nhật theo dữ liệu thực tế phục vụ chỉ đạo điều hành</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                        {(
                            [
                                { key: "all", label: "Tất cả" },
                                { key: "year", label: `Năm ${dayjs().year()}` },
                                { key: "quarter", label: "Quý này" },
                                { key: "month", label: "Tháng này" }
                            ] as const
                        ).map((item) => (
                            <button
                                key={item.key}
                                type="button"
                                onClick={() => applyPreset(item.key)}
                                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                                    periodPreset === item.key
                                        ? "bg-[#b93815] text-white shadow-xs"
                                        : "bg-slate-100 text-slate-600 hover:bg-orange-50 hover:text-[#b93815]"
                                }`}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>
                </div>

                <SocialAssistanceToolbar title="Bộ lọc chỉ đạo điều hành">
                    <label className="grid w-full gap-1 text-xs font-medium text-slate-600 sm:w-40">
                        Từ ngày
                        <Input
                            type="date"
                            value={filters.from ?? ""}
                            onChange={(e) => {
                                setPeriodPreset("custom");
                                setFilters((prev) => ({ ...prev, from: e.target.value || undefined }));
                            }}
                        />
                    </label>
                    <label className="grid w-full gap-1 text-xs font-medium text-slate-600 sm:w-40">
                        Đến ngày
                        <Input
                            type="date"
                            value={filters.to ?? ""}
                            onChange={(e) => {
                                setPeriodPreset("custom");
                                setFilters((prev) => ({ ...prev, to: e.target.value || undefined }));
                            }}
                        />
                    </label>
                    <Select
                        allowClear
                        showSearch
                        optionFilterProp="label"
                        aria-label="Xã/phường"
                        className="min-w-48"
                        placeholder={isWardScoped ? "Địa bàn của đơn vị" : "Tất cả 103 xã/phường"}
                        value={filters.wardCode}
                        options={wardOptions.map((w) => ({ value: w.code, label: w.name }))}
                        onChange={(value) => setFilters((prev) => ({ ...prev, wardCode: value || undefined }))}
                    />
                    <Select
                        allowClear
                        showSearch
                        optionFilterProp="label"
                        aria-label="Chương trình vận động"
                        className="min-w-56"
                        placeholder="Tất cả chương trình"
                        value={filters.programId}
                        options={(data?.programOptions ?? []).map((p) => ({ value: p.id, label: p.title }))}
                        onChange={(value) => setFilters((prev) => ({ ...prev, programId: value || undefined }))}
                    />
                    <Select
                        allowClear
                        aria-label="Trạng thái yêu cầu"
                        className="min-w-44"
                        placeholder="Mọi trạng thái hồ sơ"
                        value={filters.requestStatus}
                        options={[
                            { value: "RECEIVED", label: "Mới tiếp nhận" },
                            { value: "IN_REVIEW", label: "Đang xác minh" },
                            { value: "NEEDS_INFORMATION", label: "Cần bổ sung" },
                            { value: "VERIFIED", label: "Đã xác minh" },
                            { value: "SUPPORTED", label: "Đã hỗ trợ" },
                            { value: "REJECTED", label: "Từ chối" }
                        ]}
                        onChange={(value) => setFilters((prev) => ({ ...prev, requestStatus: value || undefined }))}
                    />
                    <Button icon={<RotateCcw size={14} />} onClick={handleReset}>
                        Đặt lại
                    </Button>
                </SocialAssistanceToolbar>
            </div>

            {error ? <Alert type="error" showIcon message={error} /> : null}

            <Spin spinning={loading}>
                {exec && summary ? (
                    <div className="space-y-5">
                        {/* 6 Executive KPI Cards */}
                        <section
                            aria-label="Chỉ số tổng quan điều hành"
                            className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
                        >
                            <ExecutiveKpiCard
                                label="Chương trình vận động"
                                value={exec.programs.total.toLocaleString("vi-VN")}
                                subtext={`${exec.programs.published} công khai · ${exec.programs.draft} nháp · ${exec.programs.closed} kết thúc`}
                                badge={exec.programs.featured > 0 ? `★ ${exec.programs.featured} nổi bật` : undefined}
                                accent="orange"
                                icon={FolderHeart}
                            />
                            <ExecutiveKpiCard
                                label="Đối tượng cần hỗ trợ"
                                value={exec.targets.total.toLocaleString("vi-VN")}
                                subtext={`${exec.targets.needingSupport} kêu gọi · ${exec.targets.inProgress} triển khai · ${exec.targets.completed} hoàn thành`}
                                accent="red"
                                icon={Target}
                            />
                            <ExecutiveKpiCard
                                label="Tổng nhu cầu kinh phí"
                                value={formatCompactVnd(exec.targets.estimatedBudget)}
                                subtext={formatVnd(exec.targets.estimatedBudget)}
                                accent="amber"
                                icon={HandCoins}
                            />
                            <ExecutiveKpiCard
                                label="Kinh phí đã tiếp nhận"
                                value={formatCompactVnd(exec.pledges.receivedCashAmount)}
                                subtext={`Cam kết: ${formatCompactVnd(exec.pledges.pledgedCashAmount)} (${exec.pledges.totalCount} lượt)`}
                                badge={`Đạt ${exec.pledges.fundingRatePercent}%`}
                                progressPercent={exec.pledges.fundingRatePercent}
                                accent="emerald"
                                icon={TrendingUp}
                            />
                            <ExecutiveKpiCard
                                label="Yêu cầu hỗ trợ dân sinh"
                                value={exec.requests.total.toLocaleString("vi-VN")}
                                subtext={`${exec.requests.verified} đã xác minh · ${exec.requests.supported} đã hỗ trợ · ${exec.requests.backlog} chờ xử lý`}
                                badge={`${exec.requests.completionRatePercent}% xử lý`}
                                accent="sky"
                                icon={HeartHandshake}
                            />
                            <ExecutiveKpiCard
                                label={isWardScoped ? "Hỗ trợ trực tiếp" : "Công văn & Tin tức"}
                                value={
                                    isWardScoped
                                        ? formatCompactVnd(exec.requests.directSupportAmount)
                                        : `${exec.communications.dispatchesPublished} CV · ${exec.communications.newsPublished} Tin`
                                }
                                subtext={
                                    isWardScoped
                                        ? `Ủng hộ liên kết: ${formatCompactVnd(exec.requests.linkedPledgeCashAmount)}`
                                        : `Tổng ${exec.communications.dispatchesTotal} công văn & ${exec.communications.newsTotal} tin bài`
                                }
                                accent="teal"
                                icon={isWardScoped ? Award : FileText}
                            />
                        </section>

                        {/* Actionable Executive Status Strip */}
                        <section className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-orange-200/70 bg-gradient-to-r from-orange-50/70 via-white to-amber-50/50 px-4 py-3">
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#9a2810]">
                                <Sparkles size={14} />
                                Điểm nhấn chỉ đạo:
                            </span>
                            <Link href="/an-sinh/tiep-nhan">
                                <Tag color={exec.requests.backlog > 0 ? "orange" : "green"} className="!m-0 cursor-pointer px-2.5 py-1 text-xs font-semibold">
                                    <Activity size={13} className="mr-1 inline" />
                                    Hồ sơ chờ xác minh/xử lý: {exec.requests.backlog}
                                </Tag>
                            </Link>
                            {!isWardScoped ? (
                                <Link href="/an-sinh/tai-tro">
                                    <Tag color={exec.pledges.pendingCount > 0 ? "gold" : "green"} className="!m-0 cursor-pointer px-2.5 py-1 text-xs font-semibold">
                                        <HandCoins size={13} className="mr-1 inline" />
                                        Đăng ký ủng hộ chờ duyệt: {exec.pledges.pendingCount}
                                    </Tag>
                                </Link>
                            ) : null}
                            {summary.duplicateReviewCount > 0 ? (
                                <Link href="/an-sinh/tiep-nhan">
                                    <Tag color="red" className="!m-0 cursor-pointer px-2.5 py-1 text-xs font-semibold">
                                        <AlertTriangle size={13} className="mr-1 inline" />
                                        Cần đối chiếu trùng SĐT: {summary.duplicateReviewCount}
                                    </Tag>
                                </Link>
                            ) : null}
                            <Tag color="cyan" className="!m-0 px-2.5 py-1 text-xs font-semibold">
                                <CheckCircle2 size={13} className="mr-1 inline" />
                                Hỗ trợ trực tiếp cộng đồng: {formatVnd(exec.requests.directSupportAmount)}
                            </Tag>
                            {exec.pledges.inKindCount > 0 ? (
                                <Tag color="purple" className="!m-0 px-2.5 py-1 text-xs font-semibold">
                                    Ủng hộ hiện vật: {exec.pledges.inKindCount} lượt
                                </Tag>
                            ) : null}
                        </section>

                        {/* Row 1 Charts: Program Funding Progress + Requests/Targets Structure */}
                        <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-12">
                            <section className="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs xl:col-span-7">
                                <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                                    <div>
                                        <h2 className="!m-0 text-base font-bold text-slate-900">
                                            So sánh Nhu cầu kinh phí &amp; Tiến độ vận động theo Chương trình
                                        </h2>
                                        <p className="mt-0.5 text-xs text-slate-500">
                                            Đối chiếu tổng nhu cầu kinh phí từ các đối tượng cần hỗ trợ với số tiền cam kết và thực tế đã tiếp nhận
                                        </p>
                                    </div>
                                    <Tag color="volcano" className="!m-0 font-semibold">
                                        {chartPrograms.length} chương trình
                                    </Tag>
                                </div>
                                {chartPrograms.length > 0 ? (
                                    <Chart
                                        type="bar"
                                        height={Math.max(290, chartPrograms.length * 52)}
                                        options={programChartOptions}
                                        series={programChartSeries}
                                    />
                                ) : (
                                    <Empty description="Chưa có số liệu chương trình trong kỳ lọc" className="py-10" />
                                )}
                            </section>

                            <section className="flex min-w-0 flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs xl:col-span-5">
                                <div>
                                    <h2 className="!m-0 text-base font-bold text-slate-900">
                                        Trạng thái xử lý Yêu cầu hỗ trợ cộng đồng
                                    </h2>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                        Tỷ trọng các hồ sơ từ khâu tiếp nhận, xác minh đến đã hỗ trợ
                                    </p>
                                    <div className="mt-3">
                                        {requestDonutData.series.length > 0 ? (
                                            <Chart
                                                type="donut"
                                                height={240}
                                                options={requestDonutOptions}
                                                series={requestDonutData.series}
                                            />
                                        ) : (
                                            <Empty description="Chưa có yêu cầu hỗ trợ trong kỳ" className="py-6" />
                                        )}
                                    </div>
                                </div>

                                <div className="border-t border-slate-100 pt-3.5">
                                    <div className="mb-2 flex items-center justify-between">
                                        <h3 className="!m-0 text-xs font-bold uppercase tracking-wide text-slate-600">
                                            Phân loại đối tượng cần hỗ trợ ({exec.targets.total})
                                        </h3>
                                        <span className="text-xs font-semibold text-amber-800">
                                            {formatCompactVnd(exec.targets.estimatedBudget)}
                                        </span>
                                    </div>
                                    {exec.targets.byType.length > 0 ? (
                                        <div className="space-y-2">
                                            {exec.targets.byType.slice(0, 5).map((item) => {
                                                const share = exec.targets.total > 0 ? Math.round((item.count / exec.targets.total) * 100) : 0;
                                                return (
                                                    <div key={item.type} className="space-y-0.5">
                                                        <div className="flex items-center justify-between text-xs">
                                                            <span className="font-semibold text-slate-800">{item.type}</span>
                                                            <span className="text-slate-500">
                                                                <strong className="text-slate-900">{item.count}</strong> điểm ·{" "}
                                                                {formatCompactVnd(item.estimatedBudget)}
                                                            </span>
                                                        </div>
                                                        <Progress
                                                            percent={share}
                                                            size="small"
                                                            showInfo={false}
                                                            strokeColor="#b93815"
                                                            railColor="#f1f5f9"
                                                        />
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <p className="text-xs text-slate-400">Chưa có đối tượng cần hỗ trợ trong phạm vi lọc.</p>
                                    )}
                                </div>
                            </section>
                        </div>

                        {/* Row 2 Charts: Monthly Trend + Sponsorship & Top Donors */}
                        <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-12">
                            <section className="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs xl:col-span-7">
                                <div className="mb-3">
                                    <h2 className="!m-0 text-base font-bold text-slate-900">
                                        Diễn biến Yêu cầu hỗ trợ &amp; Kinh phí vận động theo Tháng
                                    </h2>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                        Theo dõi nhịp độ tiếp nhận hồ sơ cộng đồng, hoàn thành hỗ trợ và dòng tiền tiếp nhận qua từng tháng
                                    </p>
                                </div>
                                {monthlyTrend.length > 0 ? (
                                    <Chart
                                        type="line"
                                        height={295}
                                        options={trendChartOptions}
                                        series={trendChartSeries}
                                    />
                                ) : (
                                    <Empty description="Chưa có dữ liệu chuỗi thời gian theo tháng" className="py-10" />
                                )}
                            </section>

                            <section className="flex min-w-0 flex-col gap-3.5 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs xl:col-span-5">
                                <div>
                                    <h2 className="!m-0 text-base font-bold text-slate-900">
                                        Cơ cấu Tài trợ &amp; Đơn vị đồng hành tiêu biểu
                                    </h2>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                        Phân loại nguồn lực xã hội hóa từ doanh nghiệp, tổ chức và nhà hảo tâm
                                    </p>
                                </div>

                                <div className="grid grid-cols-2 gap-2.5">
                                    <div className="rounded-xl border border-orange-100 bg-orange-50/50 p-3">
                                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#9a2810]">
                                            <Building2 size={14} />
                                            Tổ chức / Doanh nghiệp
                                        </div>
                                        <p className="mt-1 text-lg font-extrabold text-slate-900">
                                            {exec.pledges.organizationCount} <span className="text-xs font-medium text-slate-500">lượt</span>
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-sky-100 bg-sky-50/50 p-3">
                                        <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-800">
                                            <UserRound size={14} />
                                            Cá nhân / Nhà hảo tâm
                                        </div>
                                        <p className="mt-1 text-lg font-extrabold text-slate-900">
                                            {exec.pledges.individualCount} <span className="text-xs font-medium text-slate-500">lượt</span>
                                        </p>
                                    </div>
                                </div>

                                <div className="min-h-0 flex-1">
                                    <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                                        Đơn vị / Nhà hảo tâm đóng góp nổi bật
                                    </p>
                                    {exec.pledges.topDonors.length > 0 ? (
                                        <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
                                            {exec.pledges.topDonors.map((donor, idx) => (
                                                <div
                                                    key={`${donor.donorType}-${donor.donorName}-${idx}`}
                                                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2"
                                                >
                                                    <div className="flex min-w-0 items-center gap-2.5">
                                                        <span
                                                            className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${
                                                                idx === 0
                                                                    ? "bg-amber-400 text-amber-950"
                                                                    : idx === 1
                                                                        ? "bg-slate-300 text-slate-800"
                                                                        : idx === 2
                                                                            ? "bg-orange-200 text-orange-900"
                                                                            : "bg-slate-100 text-slate-600"
                                                            }`}
                                                        >
                                                            {idx + 1}
                                                        </span>
                                                        <div className="min-w-0">
                                                            <p className="!m-0 truncate text-xs font-bold text-slate-900">
                                                                {donor.donorName}
                                                            </p>
                                                            <p className="!m-0 text-[11px] text-slate-500">
                                                                {donor.donorType === "ORGANIZATION" ? "Tổ chức/DN" : "Cá nhân"} ·{" "}
                                                                {donor.pledgeCount} lượt
                                                                {donor.inKindCount > 0 ? ` (${donor.inKindCount} hiện vật)` : ""}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <div className="shrink-0 text-right">
                                                        <div className="text-xs font-extrabold text-emerald-700">
                                                            {formatCompactVnd(donor.receivedCashAmount)}
                                                        </div>
                                                        {donor.pledgedCashAmount > donor.receivedCashAmount ? (
                                                            <div className="text-[10.5px] text-slate-400">
                                                                CK: {formatCompactVnd(donor.pledgedCashAmount)}
                                                            </div>
                                                        ) : null}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <Empty description="Chưa có lượt tài trợ được ghi nhận" image={Empty.PRESENTED_IMAGE_SIMPLE} />
                                    )}
                                </div>
                            </section>
                        </div>

                        {/* Row 3: Detailed Leadership Tables */}
                        <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
                            <Tabs
                                defaultActiveKey="programs"
                                items={[
                                    {
                                        key: "programs",
                                        label: (
                                            <span className="inline-flex items-center gap-1.5 font-semibold">
                                                <FolderHeart size={15} />
                                                Tổng hợp Chương trình ({programOverview.length})
                                            </span>
                                        ),
                                        children: (
                                            <Table<ProgramRow>
                                                rowKey="id"
                                                columns={programColumns}
                                                dataSource={programOverview}
                                                pagination={{ pageSize: 8, showSizeChanger: false }}
                                                scroll={{ x: 860 }}
                                                size="middle"
                                                locale={{ emptyText: <Empty description="Chưa có chương trình vận động" /> }}
                                            />
                                        )
                                    },
                                    {
                                        key: "wards",
                                        label: (
                                            <span className="inline-flex items-center gap-1.5 font-semibold">
                                                <MapPin size={15} />
                                                Tổng hợp theo Xã / Phường ({wardBreakdown.length})
                                            </span>
                                        ),
                                        children: (
                                            <Table<WardRow>
                                                rowKey="wardCode"
                                                columns={wardColumns}
                                                dataSource={wardBreakdown}
                                                pagination={{ pageSize: 10, showSizeChanger: false }}
                                                scroll={{ x: 960 }}
                                                size="middle"
                                                locale={{ emptyText: <Empty description="Chưa có phát sinh theo địa bàn" /> }}
                                            />
                                        )
                                    },
                                    {
                                        key: "categories",
                                        label: (
                                            <span className="inline-flex items-center gap-1.5 font-semibold">
                                                <Newspaper size={15} />
                                                Cơ cấu Yêu cầu theo Nhóm nhu cầu ({exec.requests.byCategory.length})
                                            </span>
                                        ),
                                        children: (
                                            <Table<CategoryRow>
                                                rowKey="category"
                                                columns={categoryColumns}
                                                dataSource={exec.requests.byCategory}
                                                pagination={false}
                                                scroll={{ x: 640 }}
                                                size="middle"
                                                locale={{ emptyText: <Empty description="Chưa có yêu cầu hỗ trợ" /> }}
                                            />
                                        )
                                    }
                                ]}
                            />
                        </section>
                    </div>
                ) : !loading && !error ? (
                    <Empty description="Chưa có dữ liệu báo cáo tổng quan trong kỳ đã chọn" />
                ) : null}
            </Spin>
        </SocialAssistancePage>
    );
}
