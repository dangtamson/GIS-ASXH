import { PERMISSION_LABELS_VI } from "@/helpers/permissionLabels.ts";

export const SOCIAL_ASSISTANCE_FEATURES = [
    { name: "An sinh - Tiếp nhận", code: "social_assistance_intake", description: "Tiếp nhận và rà soát yêu cầu hỗ trợ an sinh xã hội", path: "/an-sinh/tiep-nhan", groupName: "social_assistance", orderIndex: 1, icon: "GridIcon", requiredPermissionCode: "social_assistance.request.view" },
    { name: "An sinh - Cổng công khai", code: "social_assistance_portal", description: "Cấu hình tiếp nhận và công khai chương trình an sinh xã hội", path: "/an-sinh/cong-khai", groupName: "social_assistance", orderIndex: 2, icon: "PlugInIcon", requiredPermissionCode: "social_assistance.portal.manage" },
    { name: "An sinh - Chương trình", code: "social_assistance_programs", description: "Quản lý chương trình an sinh xã hội", path: "/an-sinh/chuong-trinh", groupName: "social_assistance", orderIndex: 3, icon: "PageIcon", requiredPermissionCode: "social_assistance.program.view" },
    { name: "An sinh - Đăng ký ủng hộ", code: "social_assistance_pledges", description: "Rà soát và đối soát đăng ký ủng hộ từ nhà tài trợ", path: "/an-sinh/tai-tro", groupName: "social_assistance", orderIndex: 4, icon: "PieChartIcon", requiredPermissionCode: "social_assistance.pledge.view" },
    { name: "An sinh - Phân bổ hỗ trợ", code: "social_assistance_allocations", description: "Phân bổ hỗ trợ theo hồ sơ, công văn đa thành phần và danh sách thụ hưởng", path: "/an-sinh/phan-bo", groupName: "social_assistance", orderIndex: 5, icon: "BoxCubeIcon", requiredPermissionCode: "social_assistance.allocation.view" },
    { name: "An sinh - Điều phối", code: "social_assistance_dashboard", description: "Tổng hợp tiếp nhận, đăng ký ủng hộ, phân bổ và kết quả hỗ trợ", path: "/an-sinh/dieu-phoi", groupName: "social_assistance", orderIndex: 6, icon: "PieChartIcon", requiredPermissionCode: "social_assistance.report.read" },
    { name: "An sinh - Duyệt kết quả công khai", code: "social_assistance_publications", description: "Xem trước và duyệt số liệu an sinh công khai", path: "/an-sinh/duyet-ket-qua", groupName: "social_assistance", orderIndex: 7, icon: "PageIcon", requiredPermissionCode: "social_assistance.publication.manage" }
] as const;

const SOCIAL_ASSISTANCE_PERMISSION_CODES = [
    "social_assistance.request.view",
    "social_assistance.request.create",
    "social_assistance.request.review",
    "social_assistance.program.view",
    "social_assistance.program.manage",
    "social_assistance.pledge.view",
    "social_assistance.pledge.reconcile",
    "social_assistance.allocation.view",
    "social_assistance.allocation.manage",
    "social_assistance.distribution_batch.view",
    "social_assistance.distribution_batch.manage",
    "social_assistance.distribution_batch.publish",
    "social_assistance.beneficiary.view",
    "social_assistance.beneficiary.manage",
    "social_assistance.report.read",
    "social_assistance.publication.manage",
    "social_assistance.portal.manage"
] as const;

export const SOCIAL_ASSISTANCE_PERMISSIONS = SOCIAL_ASSISTANCE_PERMISSION_CODES.map(
    (code) => [code, PERMISSION_LABELS_VI[code]?.name ?? code] as const
);
