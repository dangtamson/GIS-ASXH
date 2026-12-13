import type {
    SocialAssistanceProgramTargetInput,
    SocialAssistanceTargetStatus
} from "@/types/social-assistance";

const normalizeHeader = (header: string): string =>
    header
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/[^a-z0-9]+/g, " ")
        .trim();

type StandardFieldKey =
    | "name"
    | "targetType"
    | "wardName"
    | "wardCode"
    | "address"
    | "latitude"
    | "longitude"
    | "quantityLabel"
    | "estimatedBudget"
    | "raisedAmount"
    | "status"
    | "description"
    | "imageUrl";

const HEADER_ALIASES: Record<string, StandardFieldKey> = {
    "ten doi tuong": "name",
    "ten cong trinh": "name",
    "ten": "name",
    "doi tuong": "name",
    "name": "name",
    "loai doi tuong": "targetType",
    "loai": "targetType",
    "phan loai": "targetType",
    "target type": "targetType",
    "targettype": "targetType",
    "xa phuong": "wardName",
    "phuong xa": "wardName",
    "dia ban": "wardName",
    "ward": "wardName",
    "ward name": "wardName",
    "ma xa": "wardCode",
    "ma xa phuong": "wardCode",
    "ward code": "wardCode",
    "dia chi": "address",
    "dia chi chi tiet": "address",
    "dia diem": "address",
    "vi tri": "address",
    "address": "address",
    "vi do": "latitude",
    "vi do latitude": "latitude",
    "lat": "latitude",
    "latitude": "latitude",
    "kinh do": "longitude",
    "kinh do longitude": "longitude",
    "lng": "longitude",
    "lon": "longitude",
    "longitude": "longitude",
    "quy mo": "quantityLabel",
    "quy mo thong so": "quantityLabel",
    "thong so": "quantityLabel",
    "don vi": "quantityLabel",
    "quantity": "quantityLabel",
    "kinh phi du kien": "estimatedBudget",
    "kinh phi du kien vnd": "estimatedBudget",
    "kinh phi": "estimatedBudget",
    "du toan": "estimatedBudget",
    "budget": "estimatedBudget",
    "da van dong": "raisedAmount",
    "da van dong vnd": "raisedAmount",
    "da tiep nhan": "raisedAmount",
    "raised": "raisedAmount",
    "trang thai": "status",
    "tinh trang": "status",
    "status": "status",
    "mo ta": "description",
    "mo ta hien trang": "description",
    "hien trang": "description",
    "ghi chu": "description",
    "description": "description",
    "link hinh anh": "imageUrl",
    "hinh anh": "imageUrl",
    "anh": "imageUrl",
    "image": "imageUrl",
    "image url": "imageUrl"
};

const parseNumericCell = (value: unknown): number | null => {
    if (value === null || value === undefined || value === "") return null;
    if (typeof value === "number") return Number.isFinite(value) ? value : null;
    const cleaned = String(value)
        .trim()
        .replace(/\s+/g, "")
        .replace(/đ|vnd/gi, "");
    if (!cleaned) return null;
    // Handle Vietnamese decimal comma only when it looks like a coordinate (e.g., 10,0452)
    const normalized =
        /^-?\d{1,3},\d{2,}$/.test(cleaned)
            ? cleaned.replace(",", ".")
            : cleaned.replace(/[.,](?=\d{3}(?:[.,]|$))/g, "").replace(",", ".");
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
};

const parseStatusCell = (value: unknown): SocialAssistanceTargetStatus => {
    const normalized = normalizeHeader(String(value ?? ""));
    if (normalized === "completed" || normalized.includes("hoan thanh") || normalized.includes("da ho tro")) {
        return "COMPLETED";
    }
    if (normalized === "in progress" || normalized.includes("dang trien khai") || normalized.includes("dang thuc hien")) {
        return "IN_PROGRESS";
    }
    return "NEEDING_SUPPORT";
};

export type ParsedTargetImportResult = {
    validItems: SocialAssistanceProgramTargetInput[];
    errors: Array<{ rowNumber: number; message: string }>;
};

export const parseProgramTargetImportRows = (
    rows: Array<Record<string, unknown>>,
    wardLookupByName: Map<string, { code: string; name: string }> = new Map(),
    defaultTargetType = "Đối tượng hỗ trợ"
): ParsedTargetImportResult => {
    const validItems: SocialAssistanceProgramTargetInput[] = [];
    const errors: Array<{ rowNumber: number; message: string }> = [];

    rows.forEach((rawRow, index) => {
        const rowNumber = index + 2; // Excel row index (row 1 is header)
        const standardValues: Partial<Record<StandardFieldKey, unknown>> = {};
        const customFields: Record<string, string> = {};

        for (const [rawKey, cellValue] of Object.entries(rawRow)) {
            const trimmedKey = rawKey.trim();
            if (!trimmedKey || trimmedKey.startsWith("__EMPTY")) continue;
            const normalizedKey = normalizeHeader(trimmedKey);
            if (!normalizedKey || normalizedKey === "stt") continue;

            const mappedField = HEADER_ALIASES[normalizedKey];
            if (mappedField) {
                standardValues[mappedField] = cellValue;
            } else {
                const strVal = String(cellValue ?? "").trim();
                if (strVal) {
                    customFields[trimmedKey.slice(0, 100)] = strVal.slice(0, 500);
                }
            }
        }

        const name = String(standardValues.name ?? "").trim();
        if (!name) {
            // Skip completely blank trailing rows silently
            const hasAnyContent = Object.values(rawRow).some((v) => String(v ?? "").trim() !== "");
            if (hasAnyContent) {
                errors.push({ rowNumber, message: "Thiếu cột 'Tên đối tượng'" });
            }
            return;
        }

        const latitude = parseNumericCell(standardValues.latitude);
        const longitude = parseNumericCell(standardValues.longitude);
        if (latitude !== null && (latitude < -90 || latitude > 90)) {
            errors.push({ rowNumber, message: `Vĩ độ không hợp lệ (${latitude}) ở dòng "${name}"` });
            return;
        }
        if (longitude !== null && (longitude < -180 || longitude > 180)) {
            errors.push({ rowNumber, message: `Kinh độ không hợp lệ (${longitude}) ở dòng "${name}"` });
            return;
        }

        const rawWardName = String(standardValues.wardName ?? "").trim();
        let wardCode = String(standardValues.wardCode ?? "").trim() || null;
        let wardName = rawWardName || null;

        if (!wardCode && rawWardName) {
            const matched = wardLookupByName.get(normalizeHeader(rawWardName));
            if (matched) {
                wardCode = matched.code;
                wardName = matched.name;
            }
        }

        const rawImageUrl = String(standardValues.imageUrl ?? "").trim();
        const safeImageUrl =
            rawImageUrl && (/^https?:\/\//i.test(rawImageUrl) || rawImageUrl.startsWith("/"))
                ? rawImageUrl
                : null;

        validItems.push({
            name: name.slice(0, 255),
            targetType: (String(standardValues.targetType ?? "").trim() || defaultTargetType).slice(0, 120),
            wardCode,
            wardName,
            address: String(standardValues.address ?? "").trim() || null,
            latitude,
            longitude,
            quantityLabel: String(standardValues.quantityLabel ?? "").trim() || null,
            estimatedBudget: parseNumericCell(standardValues.estimatedBudget),
            raisedAmount: parseNumericCell(standardValues.raisedAmount) ?? 0,
            status: parseStatusCell(standardValues.status),
            description: String(standardValues.description ?? "").trim() || null,
            imageUrl: safeImageUrl,
            customFields
        });
    });

    return { validItems, errors };
};

export const PRESET_TARGET_LAYERS = [
    {
        key: "cau",
        label: "Cầu",
        matchers: ["cau", "bridge"],
        color: "#0284c7",
        bgClass: "bg-sky-50 text-sky-700 border-sky-200"
    },
    {
        key: "nha-o",
        label: "Nhà ở",
        matchers: ["nha", "house", "housing"],
        color: "#d97706",
        bgClass: "bg-amber-50 text-amber-800 border-amber-200"
    }
] as const;

export const DEFAULT_TARGET_TYPE_PRESETS = [
    "Cầu",
    "Nhà ở",
    "Cầu dân sinh",
    "Nhà Đại đoàn kết",
    "Hộ nghèo / Hoàn cảnh khó khăn",
    "Điểm trường / Học sinh khó khăn",
    "Tuyến đường / Hạ tầng nông thôn",
    "Công trình nước sạch / Vệ sinh",
    "Y tế / Chăm sóc sức khỏe"
] as const;

export const normalizeVietnameseLookupKey = (value: string): string => normalizeHeader(value);

export const downloadProgramTargetTemplateExcel = async (programTitle?: string) => {
    const XLSX = await import("xlsx-js-style");
    const sampleRows = [
        {
            "STT": 1,
            "Tên đối tượng": "Cầu Kênh Rạch Gòi",
            "Loại đối tượng": "Cầu",
            "Xã / Phường": "Phường Hưng Phú",
            "Địa chỉ chi tiết": "Khu vực 3, phường Hưng Phú, TP. Cần Thơ",
            "Vĩ độ (Latitude)": 10.01245,
            "Kinh độ (Longitude)": 105.78123,
            "Quy mô / Thông số": "Dài 24m × Rộng 3,2m",
            "Kinh phí dự kiến (VNĐ)": 350000000,
            "Đã vận động (VNĐ)": 120000000,
            "Trạng thái": "Đang kêu gọi",
            "Mô tả hiện trạng": "Cầu gỗ xuống cấp nặng, phục vụ hơn 180 hộ dân và học sinh qua lại mỗi ngày.",
            "Link hình ảnh": "",
            "Chiều dài": "24m",
            "Chiều rộng": "3,2m",
            "Số hộ hưởng lợi": "180 hộ"
        },
        {
            "STT": 2,
            "Tên đối tượng": "Nhà Đại đoàn kết hộ ông Nguyễn Văn Minh",
            "Loại đối tượng": "Nhà ở",
            "Xã / Phường": "Xã Giai Xuân",
            "Địa chỉ chi tiết": "Ấp Thới Thạnh, xã Giai Xuân, TP. Cần Thơ",
            "Vĩ độ (Latitude)": 10.0258,
            "Kinh độ (Longitude)": 105.6894,
            "Quy mô / Thông số": "Nhà cấp 4 · Diện tích 48m²",
            "Kinh phí dự kiến (VNĐ)": 70000000,
            "Đã vận động (VNĐ)": 30000000,
            "Trạng thái": "Đang kêu gọi",
            "Mô tả hiện trạng": "Nhà lá cũ dột nát, gia đình hộ nghèo có 4 nhân khẩu cần xây mới nhà Đại đoàn kết.",
            "Link hình ảnh": "",
            "Diện tích": "48m²",
            "Hiện trạng": "Nhà lá xuống cấp",
            "Số nhân khẩu": "4 người"
        }
    ];

    const worksheet = XLSX.utils.json_to_sheet(sampleRows);
    worksheet["!cols"] = [
        { wch: 6 },
        { wch: 28 },
        { wch: 18 },
        { wch: 20 },
        { wch: 36 },
        { wch: 16 },
        { wch: 16 },
        { wch: 22 },
        { wch: 20 },
        { wch: 18 },
        { wch: 16 },
        { wch: 42 },
        { wch: 24 },
        { wch: 12 },
        { wch: 12 },
        { wch: 16 }
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "DoiTuongHoTro");
    const safeSlug = programTitle
        ? normalizeHeader(programTitle).replace(/\s+/g, "-").slice(0, 40)
        : "chuong-trinh";
    XLSX.writeFile(workbook, `mau-import-doi-tuong-${safeSlug}.xlsx`);
};

export const TARGET_STATUS_LABELS: Record<SocialAssistanceTargetStatus, string> = {
    NEEDING_SUPPORT: "Đang kêu gọi",
    IN_PROGRESS: "Đang triển khai",
    COMPLETED: "Đã hoàn thành"
};

export const TARGET_STATUS_COLORS: Record<SocialAssistanceTargetStatus, string> = {
    NEEDING_SUPPORT: "volcano",
    IN_PROGRESS: "blue",
    COMPLETED: "green"
};

export const getDefaultTargetCoverImage = (targetType?: string | null): string => {
    const normalized = normalizeHeader(targetType ?? "");
    if (normalized.includes("yeu cau") || normalized.includes("request")) {
        return "/images/targets/target-request.svg";
    }
    if (normalized.includes("cau") || normalized.includes("bridge")) {
        return "/images/targets/target-bridge.svg";
    }
    if (normalized.includes("nha") || normalized.includes("house") || normalized.includes("housing")) {
        return "/images/targets/target-house.svg";
    }
    if (normalized.includes("truong") || normalized.includes("hoc") || normalized.includes("giao duc")) {
        return "/images/targets/target-school.svg";
    }
    if (normalized.includes("y te") || normalized.includes("suc khoe") || normalized.includes("benh")) {
        return "/images/targets/target-health.svg";
    }
    return "/images/targets/target-support.svg";
};

export const resolveTargetCoverImage = (target: {
    coverImageUrl?: string | null;
    imageUrl?: string | null;
    targetType?: string | null;
}): string => target.coverImageUrl || target.imageUrl || getDefaultTargetCoverImage(target.targetType);
