export type CommandCenterMarkerLike = {
    id: string;
    code?: string | null;
    headFullName?: string | null;
    address?: string | null;
    wardCode?: string | null;
    wardName?: string | null;
    areaId?: string | null;
    areaName?: string | null;
    povertyType?: string | null;
};

export type CommandCenterProgramLike = {
    id: string;
    title: string;
    publicDescription?: string | null;
    category?: string | null;
};

const normalizeQuery = (value?: string | null): string =>
    String(value ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "D")
        .toLowerCase()
        .trim();

export function filterCommandCenterResults<
    TMarker extends CommandCenterMarkerLike,
    TProgram extends CommandCenterProgramLike
>(input: {
    markers: TMarker[];
    programs: TProgram[];
    searchText?: string | null;
    wardCode?: string | null;
    areaId?: string | null;
    hasSearched: boolean;
}): { households: TMarker[]; programs: TProgram[] } {
    if (!input.hasSearched) {
        return { households: [], programs: [] };
    }

    const keyword = normalizeQuery(input.searchText);
    const wardCode = String(input.wardCode ?? "").trim();
    const areaId = String(input.areaId ?? "").trim();

    const households = input.markers.filter((marker) => {
        if (wardCode && String(marker.wardCode ?? "").trim() !== wardCode) {
            return false;
        }
        if (areaId && String(marker.areaId ?? "").trim() !== areaId) {
            return false;
        }
        if (!keyword) {
            return true;
        }
        const haystack = normalizeQuery(
            [marker.code, marker.headFullName, marker.address, marker.wardName, marker.areaName]
                .filter(Boolean)
                .join(" ")
        );
        return haystack.includes(keyword);
    });

    const programs = input.programs.filter((program) => {
        if (!keyword) {
            return true;
        }
        const haystack = normalizeQuery(
            [program.title, program.publicDescription, program.category]
                .filter(Boolean)
                .join(" ")
        );
        return haystack.includes(keyword);
    });

    return { households, programs };
}
