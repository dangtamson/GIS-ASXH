"use client";

import canThoBoundaryGeoJson from "@/components/poverty/command-dashboard/data/cantho.json";
import { api, ApiError } from "@/lib/api";
import { endpoints } from "@/lib/endpoints";
import { TARGET_STATUS_COLORS, TARGET_STATUS_LABELS } from "@/lib/social-assistance-target-import";
import type { PovertyArea, PovertyDashboard, PovertyMarker, WardOption } from "@/types/poverty";
import type {
    SocialAssistanceProgram,
    SocialAssistanceProgramTarget,
    SocialAssistanceTargetStatus
} from "@/types/social-assistance";
import type { FeatureCollection, Geometry } from "geojson";
import { formatNumber, povertyTypeColor, povertyTypeLabel } from "@/components/poverty/poverty-utils";
import {
    buildPovertyDashboardQuery,
    DEFAULT_CANTHO_PROVINCE_CODE,
    DEFAULT_CANTHO_PROVINCE_NAME,
    resolvePovertyDashboardSelectedWardName,
} from "@/components/poverty/poverty-location-utils";
import { filterCommandCenterResults } from "@/components/poverty/command-dashboard/command-center-utils";
import { getSocialAssistanceCategoryLabel } from "@/lib/social-assistance-utils";
import { usePermission } from "@/hooks/usePermission";
import { TitleSpace } from "@/components/controller";
import { App, Button, DatePicker, Empty, Form, Input, Modal, Segmented, Select, Spin, Tabs, Tag } from "antd";
import type { Dayjs } from "dayjs";
import {
    ArrowRight,
    FolderHeart,
    HandHeart,
    HeartHandshake,
    ImageIcon,
    MapPin,
    Plus,
    RefreshCw,
    Search,
    Sparkles,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";

const WARD_BOUNDARIES = canThoBoundaryGeoJson as FeatureCollection<Geometry, { adcode?: number; name?: string; parent?: { adcode?: number } }>;

const AdminCampaignTargetsMap = dynamic(() => import("@/components/social-assistance/PublicResultsLeafletMap"), {
    ssr: false,
    loading: () => (
        <div className="flex h-[580px] items-center justify-center rounded-xl border border-gray-200 bg-white text-sm text-gray-500">
            Đang tải bản đồ đối tượng vận động...
        </div>
    ),
});

const PovertyLeafletMap = dynamic(() => import("@/components/poverty/PovertyLeafletMap"), {
    ssr: false,
    loading: () => (
        <div className="flex h-[680px] items-center justify-center rounded-xl border border-gray-200 bg-white text-sm text-gray-500">
            Đang tải bản đồ số 2D...
        </div>
    ),
});

const PROGRAM_CATEGORY_OPTIONS = [
    { value: "FOOD", label: "Lương thực, thực phẩm" },
    { value: "HEALTHCARE", label: "Y tế" },
    { value: "HOUSING", label: "Nhà ở" },
    { value: "EDUCATION", label: "Giáo dục" },
    { value: "LIVELIHOOD", label: "Sinh kế" },
    { value: "CASH", label: "Tiền mặt" },
    { value: "OTHER", label: "Khác" },
];

type QuickProgramFormValues = {
    title: string;
    category: string;
    publicDescription: string;
    eligibilitySummary: string;
    startDate: Dayjs;
    endDate: Dayjs;
};

function buildMarkerQuery(filters: { provinceCode?: string; wardCode?: string; areaId?: string }) {
    const params = new URLSearchParams();
    params.set("limit", "10000");
    if (filters.provinceCode) params.set("provinceCode", filters.provinceCode);
    if (filters.wardCode) params.set("wardCode", filters.wardCode);
    if (filters.areaId) params.set("areaId", filters.areaId);
    return params.toString();
}

function PovertyCommandCenterContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { notification, message } = App.useApp();
    const [programForm] = Form.useForm<QuickProgramFormValues>();

    const { can: canCreateHousehold } = usePermission("poverty.household.create");
    const { can: canUpdateHousehold } = usePermission("poverty.household.update");
    const { can: canViewHouseholdDetail } = usePermission("poverty.household.detail.view");
    const { can: canManagePrograms } = usePermission("social_assistance.program.manage");

    const [dashboard, setDashboard] = useState<PovertyDashboard>({});
    const [markers, setMarkers] = useState<PovertyMarker[]>([]);
    const [programs, setPrograms] = useState<SocialAssistanceProgram[]>([]);
    const [campaignTargets, setCampaignTargets] = useState<SocialAssistanceProgramTarget[]>([]);
    const [mapMode, setMapMode] = useState<"households" | "targets">("households");
    const [targetProgramFilter, setTargetProgramFilter] = useState<string>();
    const [targetTypeFilter, setTargetTypeFilter] = useState<string>();
    const [targetStatusFilter, setTargetStatusFilter] = useState<SocialAssistanceTargetStatus>();
    const [focusedTargetId, setFocusedTargetId] = useState<string | null>(null);
    const [wardOptions, setWardOptions] = useState<WardOption[]>([]);
    const [areaOptions, setAreaOptions] = useState<PovertyArea[]>([]);

    const [selectedWardCode, setSelectedWardCode] = useState<string>();
    const [selectedAreaId, setSelectedAreaId] = useState<string>();
    const [searchInput, setSearchInput] = useState("");
    const [submittedSearch, setSubmittedSearch] = useState("");
    const [hasSearched, setHasSearched] = useState(false);
    const [focusedMarkerId, setFocusedMarkerId] = useState<string | null>(searchParams.get("householdId"));
    const [loading, setLoading] = useState(false);

    const [createProgramOpen, setCreateProgramOpen] = useState(false);
    const [savingProgram, setSavingProgram] = useState(false);

    const isWardLockedToSingleOption = wardOptions.length === 1;

    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const dashboardQuery = buildPovertyDashboardQuery({
                provinceCode: DEFAULT_CANTHO_PROVINCE_CODE,
                wardCode: selectedWardCode,
                areaId: selectedAreaId,
            });
            const markerQuery = buildMarkerQuery({
                provinceCode: DEFAULT_CANTHO_PROVINCE_CODE,
                wardCode: selectedWardCode,
                areaId: selectedAreaId,
            });
            const [dashboardResult, markerResult, programResult, targetResult] = await Promise.all([
                api.get<PovertyDashboard>(
                    dashboardQuery ? `${endpoints.poverty.dashboard}?${dashboardQuery}` : endpoints.poverty.dashboard
                ),
                api.get<{ items?: PovertyMarker[] }>(`${endpoints.poverty.gisMarkers}?${markerQuery}`),
                api
                    .get<{ items?: SocialAssistanceProgram[] }>(`${endpoints.socialAssistance.programs}?status=PUBLISHED`)
                    .catch(() => ({ items: [] as SocialAssistanceProgram[] })),
                api
                    .get<{ items?: SocialAssistanceProgramTarget[] }>(endpoints.socialAssistance.programTargets())
                    .catch(() => ({ items: [] as SocialAssistanceProgramTarget[] })),
            ]);

            setDashboard(dashboardResult);
            setMarkers(markerResult.items ?? []);
            setPrograms(programResult.items ?? []);
            setCampaignTargets(targetResult.items ?? []);
        } catch (error) {
            notification.error({
                message: "Không thể tải dữ liệu TT Điều hành",
                description: error instanceof ApiError ? error.message : "Vui lòng thử lại",
            });
        } finally {
            setLoading(false);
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
        } catch {
            // Ignore silently
        }
    }, []);

    const loadAreas = useCallback(async (wardCode: string) => {
        try {
            const result = await api.get<{ items?: PovertyArea[] }>(endpoints.poverty.locationAreas(wardCode));
            const items = result.items ?? [];
            setAreaOptions(items);
            setSelectedAreaId((current) => (current && items.some((item) => item.id === current) ? current : undefined));
        } catch {
            setAreaOptions([]);
        }
    }, []);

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

    const handleMarkerPositionChange = useCallback(
        async (marker: PovertyMarker, latitude: number, longitude: number) => {
            await api.patch(endpoints.poverty.gisMarkerPosition(marker.id), { latitude, longitude });
            setMarkers((current) =>
                current.map((item) => (item.id === marker.id ? { ...item, latitude, longitude } : item))
            );
            message.success("Đã cập nhật tọa độ hộ trên bản đồ.");
        },
        [message]
    );

    const handleTriggerSearch = useCallback(() => {
        setSubmittedSearch(searchInput.trim());
        setHasSearched(true);
    }, [searchInput]);

    const handleResetSearch = useCallback(() => {
        setSearchInput("");
        setSubmittedSearch("");
        setHasSearched(false);
        if (!isWardLockedToSingleOption) {
            setSelectedWardCode(undefined);
        }
        setSelectedAreaId(undefined);
        setFocusedMarkerId(null);
    }, [isWardLockedToSingleOption]);

    const handleCreateQuickProgram = async () => {
        try {
            const values = await programForm.validateFields();
            setSavingProgram(true);
            await api.post(endpoints.socialAssistance.programs, {
                title: values.title,
                category: values.category,
                publicDescription: values.publicDescription,
                eligibilitySummary: values.eligibilitySummary,
                startDate: values.startDate.format("YYYY-MM-DD"),
                endDate: values.endDate.format("YYYY-MM-DD"),
            });
            message.success("Đã tạo chương trình ASXH mới (bản nháp).");
            programForm.resetFields();
            setCreateProgramOpen(false);
            await loadData();
        } catch (saveError) {
            if (saveError instanceof Error && "errorFields" in saveError) return;
            message.error(saveError instanceof Error ? saveError.message : "Không thể tạo chương trình ASXH.");
        } finally {
            setSavingProgram(false);
        }
    };

    const selectedWardName = useMemo(
        () =>
            resolvePovertyDashboardSelectedWardName({
                selectedWardCode,
                wardOptions,
                markerWardNames: markers.map((item) => item.wardName),
            }),
        [markers, selectedWardCode, wardOptions]
    );

    const searchResults = useMemo(
        () =>
            filterCommandCenterResults({
                markers,
                programs,
                searchText: submittedSearch,
                wardCode: selectedWardCode,
                areaId: selectedAreaId,
                hasSearched,
            }),
        [hasSearched, markers, programs, selectedAreaId, selectedWardCode, submittedSearch]
    );

    const poorCount = Number(dashboard.totals?.poor ?? 0);
    const nearPoorCount = Number(dashboard.totals?.nearPoor ?? 0);
    const vulnerableCount = Number(dashboard.totals?.vulnerable ?? 0);

    const rightActionPanel = (
        <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="mb-3 flex items-center gap-2">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-600">
                        <Sparkles size={17} />
                    </span>
                    <div>
                        <h4 className="text-sm font-semibold text-slate-900">Tác nghiệp điều hành</h4>
                        <p className="text-xs text-slate-500">Thao tác nhanh các luồng an sinh xã hội</p>
                    </div>
                </div>

                <div className="space-y-2.5">
                    <button
                        type="button"
                        onClick={() => router.push("/an-sinh/tiep-nhan")}
                        className="group flex w-full items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-3 text-left transition hover:border-rose-300 hover:bg-rose-50"
                    >
                        <div className="flex min-w-0 items-center gap-3">
                            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-600 text-white">
                                <HeartHandshake size={18} />
                            </span>
                            <div className="min-w-0">
                                <p className="text-sm font-semibold text-rose-950">Đề nghị hỗ trợ khó khăn</p>
                                <p className="text-xs text-rose-800/80">Tiếp nhận, xác minh &amp; phân công xã/phường</p>
                            </div>
                        </div>
                        <ArrowRight size={16} className="shrink-0 text-rose-600 transition group-hover:translate-x-0.5" />
                    </button>

                    <button
                        type="button"
                        onClick={() => router.push("/an-sinh/tai-tro")}
                        className="group flex w-full items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-3 text-left transition hover:border-amber-300 hover:bg-amber-50"
                    >
                        <div className="flex min-w-0 items-center gap-3">
                            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-white">
                                <HandHeart size={18} />
                            </span>
                            <div className="min-w-0">
                                <p className="text-sm font-semibold text-amber-950">Đăng ký ủng hộ (DN / MTQ)</p>
                                <p className="text-xs text-amber-800/80">Theo dõi &amp; đối soát nguồn lực ủng hộ</p>
                            </div>
                        </div>
                        <ArrowRight size={16} className="shrink-0 text-amber-600 transition group-hover:translate-x-0.5" />
                    </button>

                    <button
                        type="button"
                        onClick={() => router.push("/an-sinh/chuong-trinh")}
                        className="group flex w-full items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-3 text-left transition hover:border-emerald-300 hover:bg-emerald-50"
                    >
                        <div className="flex min-w-0 items-center gap-3">
                            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                                <FolderHeart size={18} />
                            </span>
                            <div className="min-w-0">
                                <p className="text-sm font-semibold text-emerald-950">
                                    Chương trình ASXH đang triển khai
                                </p>
                                <p className="text-xs text-emerald-800/80">
                                    Hiện có {formatNumber(programs.length)} chương trình công khai
                                </p>
                            </div>
                        </div>
                        <ArrowRight size={16} className="shrink-0 text-emerald-600 transition group-hover:translate-x-0.5" />
                    </button>

                    {canManagePrograms ? (
                        <Button
                            type="primary"
                            size="large"
                            block
                            icon={<Plus size={16} />}
                            onClick={() => setCreateProgramOpen(true)}
                            className="mt-1 h-11 font-semibold"
                        >
                            Tạo chương trình ASXH
                        </Button>
                    ) : null}
                </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="mb-2 flex items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold text-slate-900">Kết quả tìm kiếm</h4>
                    {hasSearched ? (
                        <button
                            type="button"
                            onClick={handleResetSearch}
                            className="text-xs font-medium text-blue-600 hover:underline"
                        >
                            Xóa tìm kiếm
                        </button>
                    ) : null}
                </div>

                {!hasSearched ? (
                    <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-5 text-center text-xs text-slate-500">
                        Nhập từ khóa hoặc chọn xã/phường, ấp/khu vực trên thanh tìm kiếm rồi nhấn{" "}
                        <strong className="text-slate-700">Tìm kiếm</strong> để xem danh sách hộ hoặc chương trình ASXH.
                    </div>
                ) : (
                    <Tabs
                        size="small"
                        items={[
                            {
                                key: "households",
                                label: `Hộ dân (${searchResults.households.length})`,
                                children: searchResults.households.length > 0 ? (
                                    <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
                                        {searchResults.households.slice(0, 50).map((item) => (
                                            <button
                                                key={item.id}
                                                type="button"
                                                onClick={() => setFocusedMarkerId(item.id)}
                                                className={`block w-full rounded-lg border p-2.5 text-left transition ${
                                                    focusedMarkerId === item.id
                                                        ? "border-red-300 bg-red-50/70"
                                                        : "border-slate-200 bg-white hover:border-blue-300 hover:bg-blue-50/40"
                                                }`}
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <span className="truncate text-sm font-semibold text-slate-900">
                                                        {item.headFullName || item.code || "Hộ dân"}
                                                    </span>
                                                    <Tag color={povertyTypeColor(item.povertyType)} className="mr-0 shrink-0">
                                                        {povertyTypeLabel(item.povertyType)}
                                                    </Tag>
                                                </div>
                                                <p className="mt-1 flex items-center gap-1 truncate text-xs text-slate-500">
                                                    <MapPin size={12} className="shrink-0" />
                                                    <span>
                                                        {[item.areaName, item.wardName, item.address].filter(Boolean).join(" · ") || "Chưa rõ địa chỉ"}
                                                    </span>
                                                </p>
                                            </button>
                                        ))}
                                    </div>
                                ) : (
                                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không tìm thấy hộ phù hợp" />
                                ),
                            },
                            {
                                key: "programs",
                                label: `Chương trình (${searchResults.programs.length})`,
                                children: searchResults.programs.length > 0 ? (
                                    <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
                                        {searchResults.programs.map((program) => (
                                            <button
                                                key={program.id}
                                                type="button"
                                                onClick={() => router.push("/an-sinh/chuong-trinh")}
                                                className="block w-full rounded-lg border border-slate-200 bg-white p-2.5 text-left transition hover:border-emerald-300 hover:bg-emerald-50/40"
                                            >
                                                <p className="line-clamp-2 text-sm font-semibold text-slate-900">{program.title}</p>
                                                <div className="mt-1 flex items-center justify-between gap-2">
                                                    <Tag color="green" className="mr-0">
                                                        {getSocialAssistanceCategoryLabel(program.category)}
                                                    </Tag>
                                                    <span className="text-[11px] text-slate-500">
                                                        {program.startDate} → {program.endDate}
                                                    </span>
                                                </div>
                                            </button>
                                        ))}
                                    </div>
                                ) : (
                                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có chương trình phù hợp" />
                                ),
                            },
                        ]}
                    />
                )}
            </div>
        </div>
    );

    const targetTypeOptions = useMemo(() => {
        return [...new Set(campaignTargets.map((t) => t.targetType).filter(Boolean))]
            .sort((a, b) => a.localeCompare(b, "vi"))
            .map((value) => ({ value, label: value }));
    }, [campaignTargets]);

    const filteredCampaignTargets = useMemo(() => {
        const keyword = (submittedSearch || searchInput).trim().toLocaleLowerCase("vi");
        return campaignTargets.filter((target) => {
            if (selectedWardCode && target.wardCode !== selectedWardCode) return false;
            if (targetProgramFilter && target.programId !== targetProgramFilter) return false;
            if (targetTypeFilter && target.targetType !== targetTypeFilter) return false;
            if (targetStatusFilter && target.status !== targetStatusFilter) return false;
            if (!keyword) return true;
            return `${target.name} ${target.targetType} ${target.wardName ?? ""} ${target.address ?? ""} ${target.programTitle ?? ""} ${target.description ?? ""}`
                .toLocaleLowerCase("vi")
                .includes(keyword);
        });
    }, [campaignTargets, searchInput, selectedWardCode, submittedSearch, targetProgramFilter, targetStatusFilter, targetTypeFilter]);

    return (
        <div className="min-w-0 space-y-4">
            <TitleSpace
                title="TT Điều hành"
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        <Segmented
                            value={mapMode}
                            onChange={(val) => setMapMode(val as "households" | "targets")}
                            options={[
                                { label: "Bản đồ hộ dân", value: "households" },
                                { label: `Đối tượng vận động (${campaignTargets.length})`, value: "targets" },
                            ]}
                        />
                        <Tag color="red">Hộ nghèo: {formatNumber(poorCount)}</Tag>
                        <Tag color="orange">Cận nghèo: {formatNumber(nearPoorCount)}</Tag>
                        {vulnerableCount > 0 ? <Tag color="purple">Yếu thế: {formatNumber(vulnerableCount)}</Tag> : null}
                        <Tag color="green">Chương trình ASXH: {formatNumber(programs.length)}</Tag>
                        <Button icon={<RefreshCw size={15} />} loading={loading} onClick={() => void loadData()}>
                            Làm mới
                        </Button>
                    </div>
                }
            />

            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-800">Tìm kiếm hộ / Chương trình ASXH</h3>
                    <span className="text-xs text-slate-500">
                        Bản đồ số 2D tích hợp cụm hộ, mật độ nhiệt và ranh giới hành chính TP. Cần Thơ
                    </span>
                </div>
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[200px_220px_220px_minmax(0,1fr)_auto]">
                    <Select
                        disabled
                        value={DEFAULT_CANTHO_PROVINCE_CODE}
                        options={[{ value: DEFAULT_CANTHO_PROVINCE_CODE, label: DEFAULT_CANTHO_PROVINCE_NAME }]}
                        aria-label="Tỉnh/Thành phố"
                    />
                    <Select
                        allowClear={!isWardLockedToSingleOption}
                        showSearch
                        optionFilterProp="label"
                        value={selectedWardCode}
                        disabled={isWardLockedToSingleOption}
                        placeholder="Tất cả xã/phường"
                        options={wardOptions.map((item) => ({
                            value: item.code,
                            label: item.fullName || item.name,
                        }))}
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
                        disabled={!selectedWardCode}
                        placeholder="Tất cả ấp/khu vực"
                        options={areaOptions.map((item) => ({
                            value: item.id,
                            label: item.name,
                        }))}
                        onChange={setSelectedAreaId}
                    />
                    <Input
                        allowClear
                        value={searchInput}
                        prefix={<Search size={15} className="text-slate-400" />}
                        placeholder="Nhập tên chủ hộ, mã hộ, địa chỉ hoặc tên chương trình ASXH..."
                        onChange={(event) => setSearchInput(event.target.value)}
                        onPressEnter={handleTriggerSearch}
                    />
                    <div className="flex items-center gap-2">
                        <Button type="primary" icon={<Search size={15} />} onClick={handleTriggerSearch}>
                            Tìm kiếm
                        </Button>
                        <Button onClick={handleResetSearch}>Đặt lại</Button>
                    </div>
                </div>
            </section>

            <Spin spinning={loading}>
                {mapMode === "households" ? (
                    <PovertyLeafletMap
                        markers={markers}
                        mode="admin"
                        loading={loading}
                        focusedMarkerId={focusedMarkerId}
                        highlightedWardName={selectedWardName}
                        hideLeftPanel
                        hideHeader
                        rightPanelContent={rightActionPanel}
                        canCreateHousehold={canCreateHousehold}
                        canCreateHouseholdOnMap={canCreateHousehold}
                        canEditMarkerPosition={canUpdateHousehold}
                        canViewAssessmentTimeline={canViewHouseholdDetail}
                        canUpdateHousehold={canUpdateHousehold}
                        canViewHouseholdDetail={canViewHouseholdDetail}
                        onRefresh={loadData}
                        onMarkerPositionChange={handleMarkerPositionChange}
                    />
                ) : (
                    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-slate-50/70 px-4 py-3">
                            <Select
                                allowClear
                                showSearch
                                optionFilterProp="label"
                                className="w-60"
                                placeholder="Lọc theo chương trình vận động"
                                value={targetProgramFilter}
                                options={programs.map((p) => ({ value: p.id, label: p.title }))}
                                onChange={setTargetProgramFilter}
                            />
                            <Select
                                allowClear
                                showSearch
                                optionFilterProp="label"
                                className="w-52"
                                placeholder="Loại đối tượng động"
                                value={targetTypeFilter}
                                options={targetTypeOptions}
                                onChange={setTargetTypeFilter}
                            />
                            <Select
                                allowClear
                                className="w-44"
                                placeholder="Trạng thái"
                                value={targetStatusFilter}
                                options={[
                                    { value: "NEEDING_SUPPORT", label: "Đang kêu gọi" },
                                    { value: "IN_PROGRESS", label: "Đang triển khai" },
                                    { value: "COMPLETED", label: "Đã hoàn thành" },
                                ]}
                                onChange={setTargetStatusFilter}
                            />
                            <Button
                                onClick={() => {
                                    setTargetProgramFilter(undefined);
                                    setTargetTypeFilter(undefined);
                                    setTargetStatusFilter(undefined);
                                    setFocusedTargetId(null);
                                }}
                            >
                                Xóa lọc đối tượng
                            </Button>
                            <Button type="primary" className="ml-auto" onClick={() => router.push("/an-sinh/chuong-trinh")}>
                                Quản lý / Import đối tượng
                            </Button>
                        </div>

                        <div className="grid min-w-0 lg:grid-cols-[minmax(0,1.75fr)_minmax(340px,.9fr)]">
                            <div className="min-w-0 border-b border-slate-200 lg:border-b-0 lg:border-r">
                                <AdminCampaignTargetsMap
                                    features={WARD_BOUNDARIES}
                                    targets={filteredCampaignTargets}
                                    focusedTargetId={focusedTargetId}
                                    highlightedWardCode={selectedWardCode ?? null}
                                    onSelectWard={(code) => setSelectedWardCode((prev) => (prev === code ? undefined : code))}
                                    heightClassName="h-[600px]"
                                />
                            </div>
                            <aside className="flex max-h-[600px] flex-col bg-slate-50/40">
                                <div className="border-b border-slate-200 px-4 py-3 text-sm font-semibold text-slate-800">
                                    Đối tượng cần hỗ trợ ({filteredCampaignTargets.length})
                                </div>
                                <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
                                    {filteredCampaignTargets.length > 0 ? (
                                        filteredCampaignTargets.map((target) => (
                                            <div
                                                key={target.id}
                                                onClick={() => setFocusedTargetId(target.id)}
                                                className={`cursor-pointer rounded-xl border bg-white p-3 transition hover:border-teal-300 ${
                                                    focusedTargetId === target.id ? "border-teal-500 ring-1 ring-teal-200" : "border-slate-200"
                                                }`}
                                            >
                                                <div className="flex items-start gap-2.5">
                                                    {target.coverImageUrl ? (
                                                        // eslint-disable-next-line @next/next/no-img-element
                                                        <img src={target.coverImageUrl} alt={target.name} className="h-14 w-16 shrink-0 rounded-lg object-cover" />
                                                    ) : (
                                                        <span className="grid h-14 w-16 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-400">
                                                            <ImageIcon size={16} />
                                                        </span>
                                                    )}
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex flex-wrap gap-1">
                                                            <Tag color="cyan" className="!m-0 text-[11px]">{target.targetType}</Tag>
                                                            <Tag color={TARGET_STATUS_COLORS[target.status]} className="!m-0 text-[11px]">
                                                                {TARGET_STATUS_LABELS[target.status]}
                                                            </Tag>
                                                        </div>
                                                        <p className="mt-1 line-clamp-1 text-sm font-bold text-slate-900">{target.name}</p>
                                                        <p className="line-clamp-1 text-xs text-slate-500">
                                                            {[target.wardName, target.address].filter(Boolean).join(" · ") || target.programTitle}
                                                        </p>
                                                        {target.estimatedBudget ? (
                                                            <p className="mt-1 text-xs font-bold text-red-700">
                                                                {target.estimatedBudget.toLocaleString("vi-VN")} đ
                                                            </p>
                                                        ) : null}
                                                    </div>
                                                </div>
                                            </div>
                                        ))
                                    ) : (
                                        <Empty description="Chưa có đối tượng phù hợp" className="my-10" />
                                    )}
                                </div>
                            </aside>
                        </div>
                    </section>
                )}
            </Spin>

            <Modal
                title="Tạo chương trình ASXH mới"
                open={createProgramOpen}
                onCancel={() => setCreateProgramOpen(false)}
                onOk={() => void handleCreateQuickProgram()}
                confirmLoading={savingProgram}
                okText="Tạo chương trình"
                cancelText="Hủy"
                destroyOnHidden
            >
                <Form form={programForm} layout="vertical">
                    <Form.Item label="Tên chương trình" name="title" rules={[{ required: true, whitespace: true }]}>
                        <Input maxLength={255} placeholder="VD: Hỗ trợ nhà Đại đoàn kết năm 2026" />
                    </Form.Item>
                    <Form.Item label="Nhóm hỗ trợ" name="category" rules={[{ required: true }]}>
                        <Select options={PROGRAM_CATEGORY_OPTIONS} placeholder="Chọn nhóm hỗ trợ" />
                    </Form.Item>
                    <Form.Item label="Mô tả công khai" name="publicDescription" rules={[{ required: true, whitespace: true }]}>
                        <Input.TextArea rows={3} maxLength={5000} />
                    </Form.Item>
                    <Form.Item label="Đối tượng & điều kiện thụ hưởng" name="eligibilitySummary" rules={[{ required: true, whitespace: true }]}>
                        <Input.TextArea rows={2} maxLength={2000} />
                    </Form.Item>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <Form.Item label="Ngày bắt đầu" name="startDate" rules={[{ required: true }]}>
                            <DatePicker className="w-full" format="DD/MM/YYYY" />
                        </Form.Item>
                        <Form.Item label="Ngày kết thúc" name="endDate" rules={[{ required: true }]}>
                            <DatePicker className="w-full" format="DD/MM/YYYY" />
                        </Form.Item>
                    </div>
                </Form>
            </Modal>
        </div>
    );
}

export default function PovertyCommandDashboardPage() {
    return (
        <Suspense fallback={<div className="p-6 text-sm text-gray-500">Đang tải TT Điều hành...</div>}>
            <PovertyCommandCenterContent />
        </Suspense>
    );
}
