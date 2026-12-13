import { PERMISSION_LABELS_VI } from "@/helpers/permissionLabels.ts";

export const SOCIAL_ASSISTANCE_FEATURES = [
    { name: "Chương trình vận động", code: "social_assistance_programs", description: "Đăng nhu cầu, chương trình vận động và cấu hình cổng công khai", path: "/an-sinh/chuong-trinh", groupName: "social_assistance", orderIndex: 1, icon: "PageIcon", requiredPermissionCode: "social_assistance.program.view" },
    { name: "Yêu cầu hỗ trợ", code: "social_assistance_intake", description: "Tiếp nhận và phân công xử lý yêu cầu hỗ trợ của người dân", path: "/an-sinh/tiep-nhan", groupName: "social_assistance", orderIndex: 2, icon: "GridIcon", requiredPermissionCode: "social_assistance.request.view" },
    { name: "Đăng ký ủng hộ", code: "social_assistance_pledges", description: "Quản lý đăng ký ủng hộ từ doanh nghiệp và nhà hảo tâm", path: "/an-sinh/tai-tro", groupName: "social_assistance", orderIndex: 3, icon: "PieChartIcon", requiredPermissionCode: "social_assistance.pledge.view" },
    { name: "Công văn hỗ trợ", code: "social_assistance_allocations", description: "Đăng tải và công khai công văn hỗ trợ kèm tệp đính kèm", path: "/an-sinh/phan-bo", groupName: "social_assistance", orderIndex: 4, icon: "BoxCubeIcon", requiredPermissionCode: "social_assistance.allocation.view" }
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
