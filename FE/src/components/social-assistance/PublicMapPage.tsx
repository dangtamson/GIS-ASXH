"use client";

import canThoBoundaryGeoJson from "@/components/poverty/command-dashboard/data/cantho.json";
import { endpoints } from "@/lib/endpoints";
import { publicApiGet } from "@/lib/public-api";
import {
    TARGET_STATUS_COLORS,
    TARGET_STATUS_LABELS
} from "@/lib/social-assistance-target-import";
import type {
    SocialAssistanceProgram,
    SocialAssistanceProgramTarget,
    SocialAssistancePublicMapItem,
    SocialAssistanceTargetStatus
} from "@/types/social-assistance";
import { Alert, Button, Empty, Input, Select, Spin, Tag } from "antd";
import type { FeatureCollection, Geometry } from "geojson";
import { ImageIcon, MapPin, MapPinned, RotateCcw, Search } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { PublicAssistanceLayout, PublicAssistanceToolbar } from "./SocialAssistanceLayout";
import PublicTargetDetailModal from "./PublicTargetDetailModal";

const ResultsMap = dynamic(() => import("./PublicResultsLeafletMap"), { ssr: false });
type WardProperties = { adcode?: number; name?: string; parent?: { adcode?: number } };
const BOUNDARIES = canThoBoundaryGeoJson as FeatureCollection<Geometry, WardProperties>;
const CANTHO_WARDS = BOUNDARIES.features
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
    const [loadedSlug, setLoadedSlug] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const loading = loadedSlug !== slug;

    const [search, setSearch] = useState("");
    const [programId, setProgramId] = useState<string>();
    const [targetType, setTargetType] = useState<string>();
    const [statusFilter, setStatusFilter] = useState<SocialAssistanceTargetStatus>();
    const [wardCode, setWardCode] = useState<string>();
    const [focusedTargetId, setFocusedTargetId] = useState<string | null>(null);
    const [detailTarget, setDetailTarget] = useState<SocialAssistanceProgramTarget | null>(null);

    useEffect(() => {
        let active = true;
        void Promise.allSettled([
            publicApiGet<{ items: SocialAssistanceProgram[] }>(endpoints.socialAssistance.publicPrograms(slug)),
            publicApiGet<{ items: SocialAssistanceProgramTarget[]; targetTypes?: string[] }>(
                endpoints.socialAssistance.publicTargets(slug)
            ),
            publicApiGet<{ items: SocialAssistancePublicMapItem[] }>(endpoints.socialAssistance.publicMap(slug))
        ]).then(([programsRes, targetsRes, mapRes]) => {
            if (!active) return;
            if (programsRes.status === "fulfilled") setPrograms(programsRes.value.items ?? []);
            if (targetsRes.status === "fulfilled") {
                setTargets(targetsRes.value.items ?? []);
                setTargetTypes(targetsRes.value.targetTypes ?? []);
            }
            if (mapRes.status === "fulfilled") setMapItems(mapRes.value.items ?? []);
            if (programsRes.status === "rejected" && targetsRes.status === "rejected" && mapRes.status === "rejected") {
                setError("Không thể tải dữ liệu bản đồ công khai.");
            } else {
                setError(null);
            }
            setLoadedSlug(slug);
        });
        return () => { active = false; };
    }, [slug]);

    const filteredTargets = useMemo(() => {
        const keyword = search.trim().toLocaleLowerCase("vi");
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
    }, [programId, search, statusFilter, targetType, targets, wardCode]);

    const mapFeatures = useMemo(() => {
        if (!wardCode) return BOUNDARIES;
        const matched = BOUNDARIES.features.filter((f) => String(f.properties?.adcode ?? "") === wardCode);
        return {
            type: "FeatureCollection" as const,
            features: matched.length > 0 ? matched : BOUNDARIES.features
        };
    }, [wardCode]);

    return (
        <PublicAssistanceLayout
            slug={slug}
            title="Bản đồ đối tượng cần hỗ trợ TP. Cần Thơ"
            badge="Bản đồ GIS công khai"
            subtitle="Tra cứu trực quan vị trí, hình ảnh, thông số và tiến độ vận động của từng đối tượng cần hỗ trợ trên toàn địa bàn TP. Cần Thơ."
        >
            <div className="min-w-0 space-y-5">
                {error ? <Alert type="error" showIcon message={error} className="!rounded-xl" /> : null}

                <PublicAssistanceToolbar
                    title="Bộ lọc bản đồ & tìm kiếm đối tượng"
                    subtitle="Lọc theo chương trình vận động, loại đối tượng động, trạng thái kêu gọi hoặc xã/phường"
                    layout="grid"
                >
                    <Input
                        aria-label="Tìm kiếm đối tượng"
                        allowClear
                        prefix={<Search size={15} className="text-slate-400" />}
                        placeholder="Tìm tên cầu, nhà ở, địa điểm, mô tả..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                    <Select
                        aria-label="Chương trình vận động"
                        allowClear
                        showSearch
                        optionFilterProp="label"
                        placeholder="Tất cả chương trình"
                        value={programId}
                        options={programs.map((p) => ({ value: p.id, label: p.title }))}
                        onChange={setProgramId}
                    />
                    <Select
                        aria-label="Loại đối tượng"
                        allowClear
                        showSearch
                        optionFilterProp="label"
                        placeholder="Tất cả loại đối tượng"
                        value={targetType}
                        options={targetTypes.map((type) => ({ value: type, label: type }))}
                        onChange={setTargetType}
                    />
                    <Select
                        aria-label="Trạng thái"
                        allowClear
                        placeholder="Tất cả trạng thái"
                        value={statusFilter}
                        options={[
                            { value: "NEEDING_SUPPORT", label: "Đang kêu gọi" },
                            { value: "IN_PROGRESS", label: "Đang triển khai" },
                            { value: "COMPLETED", label: "Đã hoàn thành" }
                        ]}
                        onChange={setStatusFilter}
                    />
                    <Select
                        aria-label="Xã / Phường"
                        allowClear
                        showSearch
                        optionFilterProp="label"
                        placeholder="Tất cả xã/phường"
                        value={wardCode}
                        options={CANTHO_WARDS.map((w) => ({ value: w.code, label: w.name }))}
                        onChange={setWardCode}
                    />
                    <Button
                        icon={<RotateCcw size={15} />}
                        onClick={() => {
                            setSearch("");
                            setProgramId(undefined);
                            setTargetType(undefined);
                            setStatusFilter(undefined);
                            setWardCode(undefined);
                            setFocusedTargetId(null);
                        }}
                    >
                        Đặt lại
                    </Button>
                </PublicAssistanceToolbar>

                <Spin spinning={loading}>
                    <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-slate-50/70 px-5 py-3.5">
                            <div className="flex items-center gap-2.5">
                                <span className="grid h-9 w-9 place-items-center rounded-xl bg-teal-50 text-[#0f5c6e] ring-1 ring-teal-100">
                                    <MapPinned size={18} />
                                </span>
                                <div>
                                    <h2 className="text-sm font-bold text-slate-900">
                                        Bản đồ tương tác toàn màn hình · {filteredTargets.length} đối tượng cần hỗ trợ
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        Chọn lớp nền Đường phố / Vệ tinh ở góc phải trên bản đồ hoặc bấm từng ghim để xem hình ảnh
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="grid min-w-0 lg:grid-cols-[minmax(0,1.9fr)_minmax(350px,.95fr)]">
                            <div className="min-w-0 border-b border-slate-200 lg:border-b-0 lg:border-r">
                                <ResultsMap
                                    features={mapFeatures}
                                    items={mapItems}
                                    targets={filteredTargets}
                                    focusedTargetId={focusedTargetId}
                                    onSelectTarget={(target) => {
                                        setFocusedTargetId(target.id);
                                        setDetailTarget(target);
                                    }}
                                    heightClassName="h-[68vh] min-h-[520px]"
                                />
                            </div>

                            <aside className="flex max-h-[68vh] min-h-[520px] flex-col bg-slate-50/40">
                                <div className="border-b border-slate-200 px-4 py-3 text-sm font-bold text-slate-800">
                                    Danh sách đối tượng ({filteredTargets.length})
                                </div>
                                <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
                                    {filteredTargets.length > 0 ? (
                                        filteredTargets.map((target) => (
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
                                                            className="h-16 w-20 shrink-0 rounded-lg object-cover"
                                                        />
                                                    ) : (
                                                        <span className="grid h-16 w-20 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-400">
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
                                                        <h3 className="mt-1 line-clamp-1 text-sm font-bold text-slate-900">{target.name}</h3>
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
                                        ))
                                    ) : (
                                        <Empty description="Không tìm thấy đối tượng cần hỗ trợ phù hợp" className="my-10" />
                                    )}
                                </div>
                            </aside>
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
        </PublicAssistanceLayout>
    );
}
