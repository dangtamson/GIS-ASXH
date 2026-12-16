import type { NeedCategory, PublicTarget, TargetStatus } from "@/types/social-assistance";

export const DEFAULT_CANTHO_PROVINCE_CODE = "92";

export const NEED_CATEGORY_OPTIONS: Array<{ value: NeedCategory; label: string }> = [
  { value: "HOUSING", label: "Nhà ở / Mái ấm" },
  { value: "FOOD", label: "Lương thực, thực phẩm" },
  { value: "HEALTHCARE", label: "Y tế, khám chữa bệnh" },
  { value: "EDUCATION", label: "Học bổng, giáo dục" },
  { value: "LIVELIHOOD", label: "Sinh kế, việc làm" },
  { value: "CASH", label: "Hỗ trợ tiền mặt" },
  { value: "OTHER", label: "Hỗ trợ khác" }
];

const CATEGORY_LABEL_MAP = new Map<string, string>(
  NEED_CATEGORY_OPTIONS.map((item) => [item.value, item.label])
);

export const getCategoryLabel = (category?: string | null): string => {
  if (!category) return "An sinh xã hội";
  return CATEGORY_LABEL_MAP.get(category) ?? category;
};

export const TARGET_STATUS_LABELS: Record<TargetStatus, string> = {
  NEEDING_SUPPORT: "Đang kêu gọi",
  IN_PROGRESS: "Đang triển khai",
  COMPLETED: "Đã hoàn thành"
};

export const formatVnd = (amount?: number | null): string => {
  if (amount == null || !Number.isFinite(amount)) return "0 đ";
  return `${Math.round(amount).toLocaleString("vi-VN")} đ`;
};

export const formatCompactVnd = (amount?: number | null): string => {
  if (!amount || !Number.isFinite(amount)) return "0 đ";
  if (amount >= 1_000_000_000) {
    return `${(amount / 1_000_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 2 })} tỷ đ`;
  }
  if (amount >= 1_000_000) {
    return `${(amount / 1_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} Tr đ`;
  }
  return `${Math.round(amount).toLocaleString("vi-VN")} đ`;
};

export const formatDateVi = (value?: string | null): string => {
  if (!value) return "—";
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
};

export const normalizeVi = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();

export const resolveTargetCoverImage = (target: Pick<PublicTarget, "photos" | "imageUrl" | "targetType" | "sourceKind">): {
  url: string;
  isDefault: boolean;
} => {
  const firstPhoto = target.photos?.find((p) => p.previewUrl)?.previewUrl;
  if (firstPhoto) return { url: firstPhoto, isDefault: false };
  if (target.imageUrl) return { url: target.imageUrl, isDefault: false };

  const key = normalizeVi(target.targetType || "");
  if (target.sourceKind === "REQUEST" || key.includes("yeu cau")) {
    return { url: "./images/targets/target-request.svg", isDefault: true };
  }
  if (key.includes("cau") || key.includes("bridge")) {
    return { url: "./images/targets/target-bridge.svg", isDefault: true };
  }
  if (key.includes("nha") || key.includes("house")) {
    return { url: "./images/targets/target-house.svg", isDefault: true };
  }
  if (key.includes("truong") || key.includes("hoc")) {
    return { url: "./images/targets/target-school.svg", isDefault: true };
  }
  if (key.includes("y te") || key.includes("benh")) {
    return { url: "./images/targets/target-health.svg", isDefault: true };
  }
  return { url: "./images/targets/target-support.svg", isDefault: true };
};

export const resolveTargetStatusMeta = (target: PublicTarget): {
  label: string;
  badgeClass: string;
  dotColor: string;
} => {
  if (target.sourceKind === "REQUEST") {
    if (target.requestStatus === "SUPPORTED") {
      return {
        label: "Đã hỗ trợ",
        badgeClass: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
        dotColor: "#10b981"
      };
    }
    if (target.requestStatus === "VERIFIED") {
      return {
        label: "Đã xác minh",
        badgeClass: "bg-cyan-50 text-cyan-800 ring-1 ring-cyan-200",
        dotColor: "#0284c7"
      };
    }
    return {
      label: "Đang xác minh",
      badgeClass: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
      dotColor: "#f59e0b"
    };
  }
  if (target.status === "COMPLETED") {
    return {
      label: TARGET_STATUS_LABELS.COMPLETED,
      badgeClass: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
      dotColor: "#10b981"
    };
  }
  if (target.status === "IN_PROGRESS") {
    return {
      label: TARGET_STATUS_LABELS.IN_PROGRESS,
      badgeClass: "bg-sky-50 text-sky-700 ring-1 ring-sky-200",
      dotColor: "#0284c7"
    };
  }
  return {
    label: TARGET_STATUS_LABELS.NEEDING_SUPPORT,
    badgeClass: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
    dotColor: "#ef4444"
  };
};
