"use client";

import canThoBoundaryGeoJson from "@/components/poverty/command-dashboard/data/cantho.json";
import { endpoints } from "@/lib/endpoints";
import { publicApiGet } from "@/lib/public-api";
import { getSocialAssistanceCategoryLabel } from "@/lib/social-assistance-utils";
import type {
    SocialAssistanceProgram,
    SocialAssistanceProgramTarget
} from "@/types/social-assistance";
import { Alert, Button, Empty, Input, Segmented, Select, Spin, Tag } from "antd";
import type { FeatureCollection, Geometry } from "geojson";
import dayjs from "dayjs";
import {
    ArrowRight,
    Banknote,
    Calendar,
    Eye,
    FolderHeart,
    HandCoins,
    MapPin,
    MapPinned,
    RotateCcw,
    Search,
    Target
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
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
        return programs.filter((program) => {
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
        });
    }, [categoryFilter, programs, search, selectedTargetType, selectedWard, targets]);

    const visibleProgramIds = useMemo(
        () => new Set(visiblePrograms.map((p) => p.id)),
        [visiblePrograms]
    );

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
            const targetRaised = program.targetRaisedAmount
                ?? pTargets.reduce((sum, t) => sum + (t.raisedAmount ?? 0), 0);
            const pledgeAmount = program.confirmedPledgeAmount ?? 0;
            totalEstimatedBudget += targetBudget;
            totalRaisedAmount += program.totalRaisedAmount ?? (targetRaised + pledgeAmount);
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

    return (
        <PublicAssistanceLayout
            slug={slug}
            title="Chương trình vận động an sinh xã hội"
            badge="Ủy ban MTTQ Việt Nam TP. Cần Thơ"
            subtitle="Danh sách các chương trình vận động đang công khai — bấm vào từng chương trình để xem chi tiết đối tượng, văn bản hoặc đăng ký ủng hộ."
        >
            <div className="space-y-6">
                <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#0c3547] via-[#0f5c6e] to-[#0f766e] p-5 text-white shadow-md shadow-slate-900/10 sm:px-6">
                    <div className="space-y-1">
                        <p className="text-xs font-semibold uppercase tracking-wider text-amber-200">
                            Chung tay vì cộng đồng TP. Cần Thơ
                        </p>
                        <h2 className="text-lg font-bold text-white sm:text-xl">
                            Các chương trình vận động đang tiếp nhận ủng hộ
                        </h2>
                        <p className="text-sm text-slate-100/90">
                            Chọn chương trình để xem danh sách đối tượng cần hỗ trợ, văn bản chính thức hoặc chuyển sang trang đăng ký ủng hộ riêng.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                        <Link
                            href={`${basePath}/ban-do`}
                            className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold !text-white ring-1 ring-white/25 transition hover:bg-white/25"
                        >
                            <MapPinned size={16} />
                            <span>Xem trên Bản đồ số</span>
                        </Link>
                        <Link
                            href={`${basePath}/ung-ho`}
                            className="inline-flex items-center gap-2 rounded-xl !bg-white px-4 py-2.5 text-sm font-bold !text-[#0c3547] shadow-md transition hover:!bg-amber-50"
                        >
                            <HandCoins size={16} className="text-[#c81e1e]" />
                            <span>Đăng ký ủng hộ ngay</span>
                        </Link>
                    </div>
                </section>

                <section aria-label="Tổng quan chương trình" className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
                    <ProgramMetric
                        icon={<FolderHeart size={18} />}
                        iconTone="bg-teal-50 text-[#0f5c6e] ring-teal-100"
                        label="Chương trình đang vận động"
                        value={liveFundraising.programCount.toLocaleString("vi-VN")}
                        detail="Đang tiếp nhận ủng hộ"
                        tone="text-[#0f5c6e]"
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

                {/* Clean 12-Col Filter Bar */}
                <section aria-label="Lọc chương trình" className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-xs">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
                        <div className="sm:col-span-2 lg:col-span-4">
                            <Input
                                aria-label="Tìm chương trình"
                                prefix={<Search size={15} className="text-slate-400" />}
                                allowClear
                                placeholder="Tìm chương trình, đối tượng cần hỗ trợ..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                        <div className="lg:col-span-3">
                            <Select
                                aria-label="Lĩnh vực hỗ trợ"
                                allowClear
                                className="w-full"
                                placeholder="Tất cả lĩnh vực"
                                value={categoryFilter}
                                options={categoryOptions}
                                onChange={setCategoryFilter}
                            />
                        </div>
                        <div className="lg:col-span-2">
                            <Select
                                aria-label="Loại đối tượng hỗ trợ"
                                allowClear
                                showSearch
                                optionFilterProp="label"
                                className="w-full"
                                placeholder="Loại đối tượng"
                                value={selectedTargetType}
                                options={targetTypes.map((t) => ({ value: t, label: t }))}
                                onChange={setSelectedTargetType}
                            />
                        </div>
                        <div className="lg:col-span-3">
                            <Select
                                aria-label="Địa bàn xã/phường"
                                allowClear
                                showSearch
                                optionFilterProp="label"
                                className="w-full"
                                placeholder="Tất cả xã/phường"
                                value={selectedWard}
                                options={wardOptions}
                                onChange={setSelectedWard}
                            />
                        </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        <span className="inline-flex items-center rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-[#0f5c6e] ring-1 ring-teal-100">
                            Hiển thị {visiblePrograms.length} / {programs.length} chương trình
                        </span>
                        <div className="flex items-center gap-2">
                            <Segmented
                                aria-label="Kiểu hiển thị"
                                value={viewMode}
                                options={[
                                    { value: "cards", label: "Lưới thẻ" },
                                    { value: "table", label: "Danh sách" }
                                ]}
                                onChange={(val) => setViewMode(val as "cards" | "table")}
                            />
                            <Button
                                icon={<RotateCcw size={15} />}
                                onClick={() => {
                                    setSearch("");
                                    setCategoryFilter(undefined);
                                    setSelectedTargetType(undefined);
                                    setSelectedWard(undefined);
                                }}
                            >
                                Đặt lại
                            </Button>
                        </div>
                    </div>
                </section>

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
                        <div className={viewMode === "cards" ? "grid gap-5 md:grid-cols-2 lg:grid-cols-3" : "space-y-4"}>
                            {visiblePrograms.map((program) => {
                                const programTargets = targets.filter((t) => t.programId === program.id);
                                const detailUrl = `${basePath}/chuong-trinh/${encodeURIComponent(program.id)}`;
                                const pledgeUrl = `${basePath}/ung-ho?programId=${encodeURIComponent(program.id)}`;
                                return (
                                    <article
                                        key={program.id}
                                        className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200/85 bg-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md"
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

                                            <Link href={detailUrl} className="mt-3 block">
                                                <h3 className="text-base font-bold leading-snug text-slate-900 transition-colors group-hover:text-[#0f5c6e]">
                                                    {program.title}
                                                </h3>
                                            </Link>

                                            {programTargets.length > 0 ? (
                                                <div className="mt-2">
                                                    <span className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-[#b91c1c]">
                                                        <MapPin size={12} />
                                                        {programTargets.length} đối tượng cần hỗ trợ
                                                    </span>
                                                </div>
                                            ) : null}

                                            <p className="mt-2.5 line-clamp-3 flex-1 text-sm leading-6 text-slate-600">
                                                {program.publicDescription}
                                            </p>

                                            {(program.targetEstimatedBudget ?? 0) > 0 || (program.totalRaisedAmount ?? 0) > 0 ? (
                                                <div className="mt-3 rounded-xl border border-teal-100 bg-teal-50/40 px-3 py-2 text-xs">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="text-slate-600">
                                                            Đã vận động:{" "}
                                                            <strong className="text-[#0f766e]">
                                                                {formatCurrency(program.totalRaisedAmount ?? 0)}
                                                            </strong>
                                                        </span>
                                                        {(program.targetEstimatedBudget ?? 0) > 0 ? (
                                                            <span className="text-slate-500">
                                                                Mục tiêu: <strong className="text-slate-800">{formatCurrency(program.targetEstimatedBudget ?? 0)}</strong>
                                                            </span>
                                                        ) : null}
                                                    </div>
                                                    {(program.targetEstimatedBudget ?? 0) > 0 ? (
                                                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-teal-100">
                                                            <div
                                                                className="h-full rounded-full bg-[#0f766e]"
                                                                style={{
                                                                    width: `${Math.min(
                                                                        100,
                                                                        Math.round(
                                                                            ((program.totalRaisedAmount ?? 0) /
                                                                                (program.targetEstimatedBudget ?? 1)) *
                                                                                100
                                                                        )
                                                                    )}%`
                                                                }}
                                                            />
                                                        </div>
                                                    ) : null}
                                                </div>
                                            ) : null}

                                            <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs leading-5 ring-1 ring-slate-200/60">
                                                <span className="font-semibold text-slate-700">Đối tượng thụ hưởng: </span>
                                                <span className="text-slate-600">{program.eligibilitySummary}</span>
                                            </div>

                                            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                                                <Link
                                                    href={detailUrl}
                                                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold !text-slate-800 transition hover:border-teal-200 hover:bg-teal-50 hover:!text-[#0f5c6e]"
                                                >
                                                    <Eye size={14} />
                                                    <span>Xem chi tiết</span>
                                                    <ArrowRight size={13} />
                                                </Link>
                                                <Link
                                                    href={pledgeUrl}
                                                    className="inline-flex items-center gap-1.5 rounded-xl !bg-[#c81e1e] px-3.5 py-2 text-xs font-bold !text-white shadow-xs transition hover:!bg-[#a61818]"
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
                    )}
                </Spin>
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
