import type { PovertyDashboard, PovertyMarker } from "@/types/poverty";

export const DEFAULT_CANTHO_PROVINCE_CODE = "92";
export const DEFAULT_CANTHO_PROVINCE_NAME = "Thành phố Cần Thơ";

type HouseholdLocationLike = {
    provinceCode?: string | null;
    wardCode?: string | null;
    areaId?: string | null;
    provinceName?: string | null;
    wardName?: string | null;
    areaName?: string | null;
};

export type PovertyMapAreaSummary = {
    key: string;
    areaId: string | null;
    areaName: string;
    totalCount: number;
    poorCount: number;
    nearPoorCount: number;
};

export const getInitialProvinceCode = (value?: string | null): string =>
    String(value ?? "").trim() || DEFAULT_CANTHO_PROVINCE_CODE;

export const hasUnresolvedStandardizedLocation = (value: HouseholdLocationLike): boolean => {
    const hasSnapshot = Boolean(value.provinceName || value.wardName || value.areaName);
    const hasStandardizedKeys = Boolean(value.provinceCode && value.wardCode && value.areaId);
    return hasSnapshot && !hasStandardizedKeys;
};

export const buildPovertyDashboardQuery = (filters: {
    provinceCode?: string | null;
    wardCode?: string | null;
    areaId?: string | null;
}): string => {
    const params = new URLSearchParams();

    if (filters.provinceCode) {
        params.set("provinceCode", filters.provinceCode);
    }

    if (filters.wardCode) {
        params.set("wardCode", filters.wardCode);
    }

    if (filters.areaId) {
        params.set("areaId", filters.areaId);
    }

    return params.toString();
};

export const buildHouseholdManageHref = (filters: {
    povertyType?: string | null;
    wardCode?: string | null;
    areaId?: string | null;
    year?: number | null;
}): string => {
    const params = new URLSearchParams();
    params.set("provinceCode", DEFAULT_CANTHO_PROVINCE_CODE);

    const wardCode = String(filters.wardCode ?? "").trim();
    if (wardCode) {
        params.set("wardCode", wardCode);
    }

    const areaId = String(filters.areaId ?? "").trim();
    if (areaId) {
        params.set("areaId", areaId);
    }

    const povertyType = String(filters.povertyType ?? "").trim();
    if (povertyType) {
        params.set("povertyType", povertyType);
    }

    if (typeof filters.year === "number" && Number.isInteger(filters.year) && filters.year > 0) {
        params.set("year", String(filters.year));
    }

    return `/ho-ngheo?${params.toString()}`;
};

export const parseHouseholdFiltersFromSearchParams = (
    searchParams: Pick<URLSearchParams, "get">,
    defaults: { defaultYear: number }
): Record<string, unknown> => {
    const result: Record<string, unknown> = {
        year: defaults.defaultYear,
        provinceCode: DEFAULT_CANTHO_PROVINCE_CODE,
    };

    const rawYear = String(searchParams.get("year") ?? "").trim();
    if (/^\d{4}$/.test(rawYear)) {
        result.year = Number(rawYear);
    }

    const search = String(searchParams.get("search") ?? "").trim();
    if (search) {
        result.search = search;
    }

    const povertyType = String(searchParams.get("povertyType") ?? "").trim();
    if (povertyType) {
        result.povertyType = povertyType;
    }

    const status = String(searchParams.get("status") ?? "").trim();
    if (status) {
        result.status = status;
    }

    const wardCode = String(searchParams.get("wardCode") ?? "").trim();
    if (wardCode) {
        result.wardCode = wardCode;
    }

    const areaId = String(searchParams.get("areaId") ?? "").trim();
    if (areaId) {
        result.areaId = areaId;
    }

    return result;
};

export const resolveDashboardTopChartData = (dashboard: Pick<PovertyDashboard, "topGroupLevel" | "topLocations" | "byArea">) => {
    const level = dashboard.topGroupLevel === "ward" ? "ward" : "area";
    const rows = (dashboard.topLocations && dashboard.topLocations.length > 0)
        ? dashboard.topLocations.slice(0, 10)
        : (dashboard.byArea ?? []).slice(0, 10).map((item) => ({
            label: item.area,
            poorCount: Number(item.poorCount ?? 0),
            nearPoorCount: Number(item.nearPoorCount ?? 0),
            total: Number(item.total ?? 0),
        }));

    return {
        level,
        title: level === "ward" ? "Top xã/phường theo tổng số hộ" : "Top ấp/khu vực theo tổng số hộ",
        description: level === "ward"
            ? "10 xã/phường có số hộ nghèo và cận nghèo cao nhất"
            : "10 ấp/khu vực có số hộ nghèo và cận nghèo cao nhất",
        categories: rows.map((row) => row.label),
        poorSeries: rows.map((row) => Number(row.poorCount ?? 0)),
        nearPoorSeries: rows.map((row) => Number(row.nearPoorCount ?? 0)),
    };
};

export const shouldShowPovertyDashboardLocationSelect = (isSuperAdmin?: boolean | null): boolean =>
    Boolean(isSuperAdmin);

const normalizePovertyAreaKey = (value?: string | null): string =>
    String(value ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "D")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();

export const buildPovertyMapAreaKey = (value: Pick<HouseholdLocationLike, "areaId" | "areaName">): string => {
    const areaId = String(value.areaId ?? "").trim();
    if (areaId) {
        return `id:${areaId}`;
    }

    const normalizedAreaName = normalizePovertyAreaKey(value.areaName) || "chua co khu vuc";
    return `name:${normalizedAreaName}`;
};

export const buildPovertyMapAreaSummaries = (markers: PovertyMarker[]): PovertyMapAreaSummary[] => {
    const summaryMap = new Map<string, PovertyMapAreaSummary>();

    markers.forEach((marker) => {
        const key = buildPovertyMapAreaKey(marker);
        const areaName = String(marker.areaName ?? "").trim() || "Chưa có khu vực";
        const summary = summaryMap.get(key) ?? {
            key,
            areaId: marker.areaId ? String(marker.areaId) : null,
            areaName,
            totalCount: 0,
            poorCount: 0,
            nearPoorCount: 0,
        };

        summary.totalCount += 1;
        if (marker.povertyType === "POOR") {
            summary.poorCount += 1;
        }
        if (marker.povertyType === "NEAR_POOR") {
            summary.nearPoorCount += 1;
        }

        summaryMap.set(key, summary);
    });

    return Array.from(summaryMap.values()).sort((left, right) => {
        if (right.totalCount !== left.totalCount) {
            return right.totalCount - left.totalCount;
        }

        return left.areaName.localeCompare(right.areaName, "vi");
    });
};

export const filterPovertyMarkersBySelectedArea = (
    markers: PovertyMarker[],
    selectedAreaKey?: string | null
): PovertyMarker[] => {
    const areaKey = String(selectedAreaKey ?? "").trim();
    if (!areaKey) {
        return markers;
    }

    return markers.filter((marker) => buildPovertyMapAreaKey(marker) === areaKey);
};

const toPovertyMapRegionName = (value?: string | null): string | undefined => {
    const text = String(value ?? "").trim();
    if (!text) return undefined;

    return text
        .replace(/^(phường|phuong|xã|xa|thị trấn|thi tran|thị xã|thi xa)\s+/iu, "")
        .trim() || undefined;
};

export const resolvePovertyDashboardSelectedWardName = (input: {
    selectedWardCode?: string | null;
    wardOptions?: Array<{ code: string; name: string; fullName?: string | null }>;
    markerWardNames?: Array<string | null | undefined>;
}): string | undefined => {
    const selectedWardCode = String(input.selectedWardCode ?? "").trim();
    const wardOptions = input.wardOptions ?? [];

    if (selectedWardCode) {
        const matchedWard = wardOptions.find((item) => item.code === selectedWardCode);
        if (matchedWard) {
            return toPovertyMapRegionName(matchedWard.fullName) || toPovertyMapRegionName(matchedWard.name);
        }
    }

    const uniqueWardNames = Array.from(
        new Set(
            (input.markerWardNames ?? [])
                .map((item) => toPovertyMapRegionName(item))
                .filter(Boolean)
        )
    );

    return uniqueWardNames.length === 1 ? uniqueWardNames[0] : undefined;
};
