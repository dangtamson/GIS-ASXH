"use client";

import canThoBoundaryGeoJson from "@/components/poverty/command-dashboard/data/cantho.json";
import { api } from "@/lib/api";
import { endpoints } from "@/lib/endpoints";
import { getSocialAssistanceCategoryLabel } from "@/lib/social-assistance-utils";
import { TARGET_STATUS_COLORS, TARGET_STATUS_LABELS } from "@/lib/social-assistance-target-import";
import { UploadAttachmentsField } from "@/components/controller";
import type { AttachmentType } from "@/components/controller/input/UploadAttachmentField";
import { SocialAssistancePage, SocialAssistanceToolbar } from "./SocialAssistanceLayout";
import { LinkedReceivedPledgesList, LinkedReceivedPledgesSummaryCell } from "./LinkedReceivedPledgesPanel";
import ProgramTargetManagerDrawer from "./ProgramTargetManagerDrawer";
import type {
    SocialAssistanceProgram,
    SocialAssistanceProgramDocument,
    SocialAssistanceProgramStatus,
    SocialAssistanceProgramTarget,
    SocialAssistancePublicPortal,
    SocialAssistanceTargetStatus
} from "@/types/social-assistance";
import {
    Alert,
    App,
    Badge,
    Button,
    DatePicker,
    Drawer,
    Empty,
    Form,
    Input,
    Modal,
    Popconfirm,
    Select,
    Space,
    Spin,
    Switch,
    Table,
    Tabs,
    Tag,
    Tooltip,
    Typography
} from "antd";
import type { TableColumnsType } from "antd";
import type { FeatureCollection, Geometry } from "geojson";
import dayjs, { type Dayjs } from "dayjs";
import {
    CalendarDays,
    Copy,
    Download,
    ExternalLink,
    FileText,
    FolderHeart,
    Globe,
    HandHeart,
    ImageIcon,
    Landmark,
    MapPin,
    MapPinned,
    Pencil,
    Plus,
    Radio,
    RotateCcw,
    Search,
    Star,
    Trash2,
    X
} from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import PoorFundQrUploadField, { type PendingPoorFundQrFile } from "./PoorFundQrUploadField";

const AdminTargetsMap = dynamic(() => import("./PublicResultsLeafletMap"), { ssr: false });

type BoundaryProperties = { adcode?: number; name?: string; parent?: { adcode?: number } };
const WARD_BOUNDARIES = canThoBoundaryGeoJson as FeatureCollection<Geometry, BoundaryProperties>;
const CANTHO_WARDS = WARD_BOUNDARIES.features
    .map((f) => ({ code: String(f.properties?.adcode ?? ""), name: String(f.properties?.name ?? "") }))
    .filter((w) => w.code && w.name)
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));

const CATEGORY_OPTIONS = [
    { value: "FOOD", label: "Lương thực, thực phẩm" },
    { value: "HEALTHCARE", label: "Y tế" },
    { value: "HOUSING", label: "Nhà ở" },
    { value: "EDUCATION", label: "Giáo dục" },
    { value: "LIVELIHOOD", label: "Sinh kế" },
    { value: "CASH", label: "Tiền mặt" },
    { value: "OTHER", label: "Khác" }
];

const STATUS_COLORS: Record<SocialAssistanceProgramStatus, string> = {
    DRAFT: "default",
    PUBLISHED: "green",
    CLOSED: "red"
};
const STATUS_LABELS: Record<SocialAssistanceProgramStatus, string> = {
    DRAFT: "Bản nháp",
    PUBLISHED: "Đang vận động",
    CLOSED: "Đã kết thúc"
};

const PROGRAM_DOC_ENTITY_TYPE = "social_assistance_program";
const PROGRAM_DOC_BUCKET = "social_assistance_program";
const PROGRAM_DOC_EXTENSIONS = ["pdf", "doc", "docx", "xls", "xlsx", "jpg", "jpeg", "png", "webp"];
const toSafeFileName = (fileName: string): string =>
    fileName.trim().replace(/[^\w.\-]+/g, "_").replace(/^_+|_+$/g, "") || "program-document";

type ProgramResponse = { items: SocialAssistanceProgram[] };
type ProgramItemResponse = { item: SocialAssistanceProgram };
type PortalResponse = { portal: SocialAssistancePublicPortal };
type ProgramFormValues = Omit<SocialAssistanceProgram, "id" | "startDate" | "endDate" | "status"> & {
    startDate: Dayjs;
    endDate: Dayjs;
    publishNow?: boolean;
};

type PoorFundFormValues = {
    accountName: string;
    bankName: string;
    accountNumber: string;
    transferNote: string;
    qrImageUrl: string;
};

type SystemConfigPayload = {
    item?: {
        general?: Record<string, unknown>;
        sso?: Record<string, unknown>;
        email?: Record<string, unknown>;
        smartReader?: Record<string, unknown>;
        openaiConfig?: Record<string, unknown>;
    };
};

export default function ProgramManagementPage() {
    const [form] = Form.useForm<ProgramFormValues>();
    const [fundForm] = Form.useForm<PoorFundFormValues>();
    const { message } = App.useApp();

    const [activeTab, setActiveTab] = useState<"programs" | "map">("programs");
    const [items, setItems] = useState<SocialAssistanceProgram[]>([]);
    const [allTargets, setAllTargets] = useState<SocialAssistanceProgramTarget[]>([]);
    const [editing, setEditing] = useState<SocialAssistanceProgram | null>(null);
    const [modalOpen, setModalOpen] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState<SocialAssistanceProgramStatus>();
    const [featuredFilter, setFeaturedFilter] = useState<"FEATURED" | "NORMAL">();
    const [docAttachments, setDocAttachments] = useState<AttachmentType[]>([]);
    const [existingDocs, setExistingDocs] = useState<SocialAssistanceProgramDocument[]>([]);
    const [loadingDocs, setLoadingDocs] = useState(false);

    // Target manager drawer state
    const [targetDrawerProgram, setTargetDrawerProgram] = useState<SocialAssistanceProgram | null>(null);
    const [initialEditTarget, setInitialEditTarget] = useState<SocialAssistanceProgramTarget | null>(null);
    const [pledgeModalProgram, setPledgeModalProgram] = useState<SocialAssistanceProgram | null>(null);

    // Admin map filter state
    const [mapProgramFilter, setMapProgramFilter] = useState<string>();
    const [mapTypeFilter, setMapTypeFilter] = useState<string>();
    const [mapWardFilter, setMapWardFilter] = useState<string>();
    const [mapStatusFilter, setMapStatusFilter] = useState<SocialAssistanceTargetStatus>();
    const [mapSearch, setMapSearch] = useState("");
    const [focusedTargetId, setFocusedTargetId] = useState<string | null>(null);

    // Public portal & Poor Fund settings drawer
    const [portalDrawerOpen, setPortalDrawerOpen] = useState(false);
    const [portal, setPortal] = useState<SocialAssistancePublicPortal | null>(null);
    const [portalLoading, setPortalLoading] = useState(false);
    const [portalSaving, setPortalSaving] = useState(false);
    const [systemConfigSnapshot, setSystemConfigSnapshot] = useState<NonNullable<SystemConfigPayload["item"]> | null>(null);
    const [fundSaving, setFundSaving] = useState(false);
    const [savedQrUrl, setSavedQrUrl] = useState("");
    const [savedQrFileName, setSavedQrFileName] = useState("");
    const [pendingQrFile, setPendingQrFile] = useState<PendingPoorFundQrFile | null>(null);
    const [qrRemoved, setQrRemoved] = useState(false);
    const [externalQrUrl, setExternalQrUrl] = useState("");

    const visibleItems = items
        .filter((item) => {
            if (statusFilter && item.status !== statusFilter) return false;
            if (featuredFilter === "FEATURED" && !item.isFeatured) return false;
            if (featuredFilter === "NORMAL" && item.isFeatured) return false;
            return `${item.title} ${getSocialAssistanceCategoryLabel(item.category)}`
                .toLocaleLowerCase("vi")
                .includes(search.trim().toLocaleLowerCase("vi"));
        })
        .sort((a, b) => Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured)));

    const targetCountByProgram = useMemo(() => {
        const counts = new Map<string, number>();
        for (const t of allTargets) {
            counts.set(t.programId, (counts.get(t.programId) ?? 0) + 1);
        }
        return counts;
    }, [allTargets]);

    const targetBudgetByProgram = useMemo(() => {
        const budgets = new Map<string, number>();
        for (const t of allTargets) {
            const amount = Number(t.estimatedBudget ?? 0);
            if (Number.isFinite(amount) && amount > 0) {
                budgets.set(t.programId, (budgets.get(t.programId) ?? 0) + amount);
            }
        }
        return budgets;
    }, [allTargets]);

    const getProgressStatus = (received: number, budget: number) => {
        if (budget <= 0) return null;
        const percent = Math.round((received / budget) * 100);
        const barWidth = Math.min(100, Math.max(0, percent));
        if (percent >= 100) {
            return { percent, barWidth, barClass: "bg-emerald-500", textClass: "text-emerald-700", label: "Đạt mục tiêu" };
        }
        if (percent >= 60) {
            return { percent, barWidth, barClass: "bg-[#0f766e]", textClass: "text-[#0f766e]", label: "Đang tiến triển" };
        }
        if (percent >= 25) {
            return { percent, barWidth, barClass: "bg-amber-500", textClass: "text-amber-700", label: "Đang vận động" };
        }
        if (percent > 0) {
            return { percent, barWidth, barClass: "bg-orange-500", textClass: "text-orange-700", label: "Mới khởi động" };
        }
        return { percent: 0, barWidth: 0, barClass: "bg-slate-300", textClass: "text-slate-500", label: "Chưa có nguồn" };
    };

    const dynamicTargetTypeOptions = useMemo(() => {
        const types = [...new Set(allTargets.map((t) => t.targetType).filter(Boolean))].sort((a, b) =>
            a.localeCompare(b, "vi")
        );
        return types.map((value) => ({ value, label: value }));
    }, [allTargets]);

    const filteredMapTargets = useMemo(() => {
        const keyword = mapSearch.trim().toLocaleLowerCase("vi");
        return allTargets.filter((target) => {
            if (mapProgramFilter && target.programId !== mapProgramFilter) return false;
            if (mapTypeFilter && target.targetType !== mapTypeFilter) return false;
            if (mapWardFilter && target.wardCode !== mapWardFilter) return false;
            if (mapStatusFilter && target.status !== mapStatusFilter) return false;
            if (!keyword) return true;
            return `${target.name} ${target.targetType} ${target.wardName ?? ""} ${target.address ?? ""} ${target.programTitle ?? ""} ${target.description ?? ""}`
                .toLocaleLowerCase("vi")
                .includes(keyword);
        });
    }, [allTargets, mapProgramFilter, mapSearch, mapStatusFilter, mapTypeFilter, mapWardFilter]);

    const loadProgramsAndTargets = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [programRes, targetRes] = await Promise.all([
                api.get<ProgramResponse>(endpoints.socialAssistance.programs),
                api.get<{ items: SocialAssistanceProgramTarget[] }>(endpoints.socialAssistance.programTargets())
            ]);
            setItems(programRes.items ?? []);
            setAllTargets(targetRes.items ?? []);
        } catch (loadError) {
            setError(loadError instanceof Error ? loadError.message : "Không thể tải chương trình vận động.");
        } finally {
            setLoading(false);
        }
    }, []);

    const loadPortal = useCallback(async () => {
        setPortalLoading(true);
        try {
            const [portalRes, sysRes] = await Promise.allSettled([
                api.get<PortalResponse>(endpoints.socialAssistance.publicPortal),
                api.get<SystemConfigPayload>(endpoints.admin.systemConfig)
            ]);
            setPortal(portalRes.status === "fulfilled" ? portalRes.value.portal : null);
            if (sysRes.status === "fulfilled" && sysRes.value?.item) {
                const item = sysRes.value.item;
                setSystemConfigSnapshot(item);
                const general = (item.general ?? {}) as Record<string, unknown>;
                const poorFund = (general.poorFundAccount ?? {}) as Record<string, unknown>;
                const isUploaded = Boolean(poorFund.qrUploaded);
                const resolvedQrUrl = String(poorFund.qrImageUrl ?? "");
                setSavedQrUrl(isUploaded ? resolvedQrUrl : "");
                setSavedQrFileName(isUploaded ? String(poorFund.qrFileName ?? "") : "");
                setExternalQrUrl(isUploaded ? "" : resolvedQrUrl);
                setPendingQrFile(null);
                setQrRemoved(false);
                fundForm.setFieldsValue({
                    accountName: String(poorFund.accountName ?? ""),
                    bankName: String(poorFund.bankName ?? ""),
                    accountNumber: String(poorFund.accountNumber ?? ""),
                    transferNote: String(poorFund.transferNote ?? ""),
                    qrImageUrl: isUploaded ? "" : resolvedQrUrl
                });
            }
        } finally {
            setPortalLoading(false);
        }
    }, [fundForm]);

    const savePoorFundConfig = async () => {
        try {
            const values = await fundForm.validateFields();
            setFundSaving(true);
            const currentItem = systemConfigSnapshot ?? {};
            const currentGeneral = (currentItem.general ?? {}) as Record<string, unknown>;
            const trimmedExternalQr = externalQrUrl.trim();
            await api.put(endpoints.admin.systemConfig, {
                general: {
                    ...currentGeneral,
                    poorFundAccount: {
                        accountName: values.accountName?.trim() ?? "",
                        bankName: values.bankName?.trim() ?? "",
                        accountNumber: values.accountNumber?.trim() ?? "",
                        transferNote: values.transferNote?.trim() ?? "",
                        qrImageUrl: pendingQrFile ? "" : trimmedExternalQr
                    }
                },
                sso: currentItem.sso,
                email: currentItem.email,
                smartReader: currentItem.smartReader,
                openaiConfig: currentItem.openaiConfig,
                poorFundQr: pendingQrFile
                    ? {
                        fileName: pendingQrFile.fileName,
                        fileContentBase64: pendingQrFile.fileContentBase64,
                        mimeType: pendingQrFile.mimeType,
                        fileSize: pendingQrFile.fileSize
                    }
                    : undefined,
                removePoorFundQr: qrRemoved || (!pendingQrFile && Boolean(trimmedExternalQr) && Boolean(savedQrUrl))
            });
            message.success('Đã lưu thông tin Quỹ "Vì người nghèo".');
            await loadPortal();
        } catch (err) {
            if (err instanceof Error && "errorFields" in err) return;
            message.error(err instanceof Error ? err.message : 'Không thể lưu thông tin Quỹ "Vì người nghèo".');
        } finally {
            setFundSaving(false);
        }
    };

    const loadProgramDocs = useCallback(async (programId: string) => {
        setLoadingDocs(true);
        try {
            const response = await api.get<{ items?: SocialAssistanceProgramDocument[] }>(
                `${endpoints.admin.files}?entityType=${PROGRAM_DOC_ENTITY_TYPE}&entityId=${encodeURIComponent(programId)}&limit=50`
            );
            setExistingDocs(response.items ?? []);
        } catch {
            setExistingDocs([]);
        } finally {
            setLoadingDocs(false);
        }
    }, []);

    useEffect(() => {
        void loadProgramsAndTargets();
        void loadPortal();
    }, [loadProgramsAndTargets, loadPortal]);

    const openCreate = () => {
        setEditing(null);
        setDocAttachments([]);
        setExistingDocs([]);
        form.resetFields();
        form.setFieldsValue({
            publishNow: true,
            isFeatured: false,
            startDate: dayjs(),
            endDate: dayjs().add(3, "month")
        });
        setModalOpen(true);
    };

    const openEdit = (program: SocialAssistanceProgram) => {
        setEditing(program);
        setDocAttachments([]);
        form.setFieldsValue({
            title: program.title,
            publicDescription: program.publicDescription,
            category: program.category,
            eligibilitySummary: program.eligibilitySummary,
            startDate: dayjs(program.startDate),
            endDate: dayjs(program.endDate),
            isFeatured: Boolean(program.isFeatured),
            publishNow: program.status === "PUBLISHED"
        });
        setModalOpen(true);
        void loadProgramDocs(program.id);
    };

    const downloadDoc = async (doc: SocialAssistanceProgramDocument) => {
        try {
            const response = await api.get<{ downloadUrl?: string }>(endpoints.admin.fileDownload(doc.uuid));
            if (response.downloadUrl) {
                window.open(response.downloadUrl, "_blank", "noopener,noreferrer");
            }
        } catch (downloadError) {
            message.error(downloadError instanceof Error ? downloadError.message : "Không thể tải văn bản.");
        }
    };

    const deleteDoc = async (doc: SocialAssistanceProgramDocument) => {
        try {
            await api.delete(`${endpoints.admin.files}/${doc.uuid}`);
            setExistingDocs((current) => current.filter((item) => item.uuid !== doc.uuid));
            message.success("Đã xóa văn bản đính kèm.");
        } catch (deleteError) {
            message.error(deleteError instanceof Error ? deleteError.message : "Không thể xóa văn bản.");
        }
    };

    const saveProgram = async () => {
        try {
            const values = await form.validateFields();
            setSaving(true);
            const { publishNow, startDate, endDate, isFeatured, ...rest } = values;
            const payload = {
                ...rest,
                isFeatured: Boolean(isFeatured),
                startDate: startDate.format("YYYY-MM-DD"),
                endDate: endDate.format("YYYY-MM-DD"),
                ...(editing
                    ? {}
                    : { status: publishNow ? ("PUBLISHED" as const) : ("DRAFT" as const) })
            };
            let savedProgramId = editing?.id;
            if (editing) {
                const response = await api.patch<ProgramItemResponse>(endpoints.socialAssistance.program(editing.id), payload);
                savedProgramId = response.item.id;
                setItems((current) =>
                    current.map((item) =>
                        item.id === response.item.id
                            ? {
                                ...response.item,
                                targetCount: response.item.targetCount ?? item.targetCount,
                                targetEstimatedBudget: response.item.targetEstimatedBudget ?? item.targetEstimatedBudget,
                                linkedPledges: response.item.linkedPledges ?? item.linkedPledges,
                                confirmedPledgeCount: response.item.confirmedPledgeCount ?? item.confirmedPledgeCount,
                                confirmedPledgeAmount: response.item.confirmedPledgeAmount ?? item.confirmedPledgeAmount
                            }
                            : item
                    )
                );
            } else {
                const response = await api.post<ProgramItemResponse>(endpoints.socialAssistance.programs, payload);
                savedProgramId = response.item?.id;
                await loadProgramsAndTargets();
            }

            if (savedProgramId && docAttachments.length > 0) {
                await Promise.all(
                    docAttachments.map((attachment, index) =>
                        api.post(endpoints.admin.files, {
                            fileName: attachment.fileName,
                            fileSize: attachment.fileSize,
                            mimeType: attachment.mimeType,
                            fileContentBase64: attachment.fileContentBase64,
                            storageBucket: PROGRAM_DOC_BUCKET,
                            storagePath: `documents/${savedProgramId}/${Date.now()}-${index}-${toSafeFileName(attachment.fileName)}`,
                            entityType: PROGRAM_DOC_ENTITY_TYPE,
                            entityId: savedProgramId
                        })
                    )
                );
            }

            message.success(
                editing
                    ? "Đã cập nhật chương trình vận động."
                    : publishNow
                        ? "Đã đăng và công khai chương trình vận động."
                        : "Đã lưu chương trình ở trạng thái bản nháp."
            );
            setDocAttachments([]);
            setModalOpen(false);
        } catch (saveError) {
            if (saveError instanceof Error && "errorFields" in saveError) return;
            message.error(saveError instanceof Error ? saveError.message : "Không thể lưu chương trình.");
        } finally {
            setSaving(false);
        }
    };

    const toggleProgramFeatured = async (program: SocialAssistanceProgram) => {
        const nextFeatured = !program.isFeatured;
        try {
            const response = await api.patch<ProgramItemResponse>(endpoints.socialAssistance.program(program.id), {
                isFeatured: nextFeatured
            });
            setItems((current) =>
                current.map((item) =>
                    item.id === response.item.id
                        ? {
                            ...response.item,
                            targetCount: response.item.targetCount ?? item.targetCount,
                            targetEstimatedBudget: response.item.targetEstimatedBudget ?? item.targetEstimatedBudget,
                            linkedPledges: response.item.linkedPledges ?? item.linkedPledges,
                            confirmedPledgeCount: response.item.confirmedPledgeCount ?? item.confirmedPledgeCount,
                            confirmedPledgeAmount: response.item.confirmedPledgeAmount ?? item.confirmedPledgeAmount
                        }
                        : item
                )
            );
            message.success(
                nextFeatured
                    ? "Đã đánh dấu chương trình nổi bật (ưu tiên đầu danh sách công khai)."
                    : "Đã bỏ đánh dấu nổi bật của chương trình."
            );
        } catch (featuredError) {
            message.error(featuredError instanceof Error ? featuredError.message : "Không thể cập nhật trạng thái nổi bật.");
        }
    };

    const setProgramStatus = async (program: SocialAssistanceProgram, status: SocialAssistanceProgramStatus) => {
        try {
            const response = await api.patch<ProgramItemResponse>(endpoints.socialAssistance.program(program.id), { status });
            setItems((current) =>
                current.map((item) =>
                    item.id === response.item.id
                        ? {
                            ...response.item,
                            targetCount: response.item.targetCount ?? item.targetCount,
                            targetEstimatedBudget: response.item.targetEstimatedBudget ?? item.targetEstimatedBudget,
                            linkedPledges: response.item.linkedPledges ?? item.linkedPledges,
                            confirmedPledgeCount: response.item.confirmedPledgeCount ?? item.confirmedPledgeCount,
                            confirmedPledgeAmount: response.item.confirmedPledgeAmount ?? item.confirmedPledgeAmount
                        }
                        : item
                )
            );
            message.success(status === "PUBLISHED" ? "Đã công khai chương trình vận động." : "Đã kết thúc chương trình.");
        } catch (statusError) {
            message.error(statusError instanceof Error ? statusError.message : "Không thể đổi trạng thái.");
        }
    };

    const updatePortalFlag = async (
        field: "intakeEnabled" | "programsEnabled" | "resultsEnabled" | "allocationsEnabled",
        checked: boolean
    ) => {
        if (!portal) return;
        setPortalSaving(true);
        try {
            const response = await api.put<PortalResponse>(endpoints.socialAssistance.publicPortal, {
                intakeEnabled: field === "intakeEnabled" ? checked : portal.intakeEnabled,
                programsEnabled: field === "programsEnabled" ? checked : portal.programsEnabled,
                resultsEnabled: field === "resultsEnabled" ? checked : portal.resultsEnabled,
                allocationsEnabled: field === "allocationsEnabled" ? checked : portal.allocationsEnabled
            });
            setPortal(response.portal);
            message.success("Đã cập nhật cấu hình cổng công khai.");
        } catch (updateError) {
            message.error(updateError instanceof Error ? updateError.message : "Không thể cập nhật cổng công khai.");
        } finally {
            setPortalSaving(false);
        }
    };

    const openTargetEditorFromMap = (target: SocialAssistanceProgramTarget) => {
        const matchedProgram = items.find((p) => p.id === target.programId) ?? null;
        if (matchedProgram) {
            setInitialEditTarget(target);
            setTargetDrawerProgram(matchedProgram);
        }
    };

    const portalPath = portal ? `/an-sinh/${portal.publicAlias || portal.publicSlug}` : "";
    const publicPortalFullUrl = typeof window !== "undefined" && portalPath ? `${window.location.origin}${portalPath}` : portalPath;

    const copyPublicUrl = async () => {
        if (!publicPortalFullUrl) return;
        try {
            await navigator.clipboard.writeText(publicPortalFullUrl);
            message.success("Đã sao chép đường dẫn cổng công khai.");
        } catch {
            message.info(publicPortalFullUrl);
        }
    };

    const columns: TableColumnsType<SocialAssistanceProgram> = [
        {
            title: "Chương trình vận động",
            dataIndex: "title",
            key: "title",
            width: "26%",
            render: (value: string, row) => (
                <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 font-semibold text-slate-900">
                        <span>{value}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                        {row.isFeatured ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-300/80">
                                <Star size={11} className="fill-amber-500 text-amber-500" />
                                Nổi bật
                            </span>
                        ) : null}
                        <Tag color="blue" className="!m-0 !text-[11px]">
                            {getSocialAssistanceCategoryLabel(row.category)}
                        </Tag>
                        <span className="inline-flex items-center gap-1">
                            <CalendarDays size={11} className="shrink-0 text-slate-400" />
                            {dayjs(row.startDate).format("DD/MM/YYYY")} – {dayjs(row.endDate).format("DD/MM/YYYY")}
                        </span>
                    </div>
                    {row.publicDescription ? (
                        <p className="!m-0 line-clamp-2 text-xs text-slate-500">{row.publicDescription}</p>
                    ) : null}
                </div>
            )
        },
        {
            title: "Đối tượng",
            key: "targets",
            width: "13%",
            render: (_, row) => {
                const count = targetCountByProgram.get(row.id) ?? row.targetCount ?? 0;
                return (
                    <Button
                        size="small"
                        icon={<MapPin size={13} />}
                        onClick={() => {
                            setInitialEditTarget(null);
                            setTargetDrawerProgram(row);
                        }}
                    >
                        <span>Đối tượng</span>
                        <Badge count={count} showZero color={count > 0 ? "#0f766e" : "#94a3b8"} className="ml-1.5" />
                    </Button>
                );
            }
        },
        {
            title: "Kinh phí dự kiến",
            key: "estimatedBudget",
            width: "15%",
            render: (_, row) => {
                const count = targetCountByProgram.get(row.id) ?? row.targetCount ?? 0;
                const budget = targetBudgetByProgram.get(row.id) ?? row.targetEstimatedBudget ?? 0;
                if (budget <= 0) {
                    return <span className="text-xs text-slate-400">Chưa có dự toán</span>;
                }
                return (
                    <div className="min-w-0">
                        <div className="text-sm font-bold tabular-nums text-slate-900">
                            {budget.toLocaleString("vi-VN")} đ
                        </div>
                        {count > 0 ? (
                            <div className="mt-0.5 text-[11px] text-slate-500">
                                Tổng {count} đối tượng
                            </div>
                        ) : null}
                    </div>
                );
            }
        },
        {
            title: "Ủng hộ đã tiếp nhận & Tiến độ",
            key: "linkedPledges",
            width: "23%",
            render: (_, row) => {
                const budget = targetBudgetByProgram.get(row.id) ?? row.targetEstimatedBudget ?? 0;
                const received = row.confirmedPledgeAmount ?? 0;
                const progress = getProgressStatus(received, budget);
                return (
                    <div className="min-w-0 space-y-2">
                        <LinkedReceivedPledgesSummaryCell
                            pledges={row.linkedPledges}
                            totalCount={row.confirmedPledgeCount}
                            totalCashAmount={row.confirmedPledgeAmount}
                            onOpen={() => setPledgeModalProgram(row)}
                        />
                        {progress ? (
                            <Tooltip
                                title={`Đã tiếp nhận ${received.toLocaleString("vi-VN")} đ / Kinh phí dự kiến ${budget.toLocaleString("vi-VN")} đ (${progress.percent}%)`}
                            >
                                <div className="space-y-1">
                                    <div className="flex items-center justify-between gap-2 text-[11px]">
                                        <span className={`font-semibold ${progress.textClass}`}>
                                            {progress.label}
                                        </span>
                                        <span className={`font-bold tabular-nums ${progress.textClass}`}>
                                            {progress.percent}%
                                        </span>
                                    </div>
                                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/90">
                                        <div
                                            className={`h-full rounded-full transition-all duration-300 ${progress.barClass}`}
                                            style={{ width: `${progress.barWidth}%` }}
                                        />
                                    </div>
                                </div>
                            </Tooltip>
                        ) : null}
                    </div>
                );
            }
        },
        {
            title: "Trạng thái",
            dataIndex: "status",
            key: "status",
            width: "11%",
            render: (status: SocialAssistanceProgramStatus) => (
                <Tag color={STATUS_COLORS[status]} className="!m-0">
                    {STATUS_LABELS[status]}
                </Tag>
            )
        },
        {
            title: "Thao tác",
            key: "actions",
            width: "12%",
            align: "right",
            render: (_, row) => (
                <Space size={6} wrap={false}>
                    <Tooltip title={row.isFeatured ? "Bỏ đánh dấu nổi bật" : "Đánh dấu chương trình nổi bật"}>
                        <Button
                            size="small"
                            aria-label={row.isFeatured ? "Bỏ nổi bật" : "Đánh dấu nổi bật"}
                            icon={
                                <Star
                                    size={13}
                                    className={row.isFeatured ? "fill-amber-500 text-amber-500" : "text-slate-400"}
                                />
                            }
                            onClick={() => void toggleProgramFeatured(row)}
                            className={row.isFeatured ? "!border-amber-300 !bg-amber-50" : undefined}
                        />
                    </Tooltip>
                    <Button
                        size="small"
                        type="primary"
                        icon={<Pencil size={13} />}
                        onClick={() => openEdit(row)}
                    >
                        Sửa
                    </Button>
                    {row.status !== "PUBLISHED" ? (
                        <Tooltip title="Công khai chương trình">
                            <Button
                                size="small"
                                aria-label="Công khai chương trình"
                                icon={<Radio size={13} />}
                                onClick={() => void setProgramStatus(row, "PUBLISHED")}
                            />
                        </Tooltip>
                    ) : (
                        <Popconfirm
                            title="Kết thúc chương trình này?"
                            okText="Kết thúc"
                            cancelText="Hủy"
                            onConfirm={() => void setProgramStatus(row, "CLOSED")}
                        >
                            <Tooltip title="Kết thúc chương trình">
                                <Button
                                    size="small"
                                    danger
                                    aria-label="Kết thúc chương trình"
                                    icon={<X size={13} />}
                                />
                            </Tooltip>
                        </Popconfirm>
                    )}
                </Space>
            )
        }
    ];

    return (
        <SocialAssistancePage
            title="Chương trình vận động"
            icon={FolderHeart}
            actions={
                <Space wrap>
                    {portalPath ? (
                        <Button icon={<Globe size={15} />} onClick={() => setPortalDrawerOpen(true)}>
                            Cổng công khai &amp; Quỹ
                        </Button>
                    ) : null}
                    <Button type="primary" icon={<Plus size={16} />} onClick={openCreate}>
                        Đăng chương trình mới
                    </Button>
                </Space>
            }
        >
            {error ? <Alert type="error" showIcon message={error} /> : null}

            <Tabs
                activeKey={activeTab}
                onChange={(key) => setActiveTab(key as "programs" | "map")}
                items={[
                    {
                        key: "programs",
                        label: (
                            <span className="inline-flex items-center gap-1.5">
                                <FolderHeart size={15} />
                                Danh sách chương trình ({items.length})
                            </span>
                        )
                    },
                    {
                        key: "map",
                        label: (
                            <span className="inline-flex items-center gap-1.5">
                                <MapPinned size={15} />
                                Bản đồ đối tượng cần hỗ trợ ({allTargets.length})
                            </span>
                        )
                    }
                ]}
            />

            {activeTab === "programs" ? (
                <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                    <SocialAssistanceToolbar title="Tìm kiếm chương trình vận động">
                        <Input aria-label="Tìm chương trình" prefix={<Search size={16} className="text-gray-400" />} allowClear placeholder="Tên chương trình, nhóm hỗ trợ" value={search} onChange={(event) => setSearch(event.target.value)} />
                        <Select aria-label="Trạng thái chương trình" allowClear placeholder="Tất cả trạng thái" value={statusFilter} options={Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }))} onChange={setStatusFilter} />
                        <Select
                            aria-label="Loại nổi bật"
                            allowClear
                            placeholder="Loại hiển thị"
                            value={featuredFilter}
                            options={[
                                { value: "FEATURED", label: "Chương trình nổi bật" },
                                { value: "NORMAL", label: "Chương trình thường" }
                            ]}
                            onChange={setFeaturedFilter}
                        />
                        <span className="self-center text-sm text-gray-500">{visibleItems.length} chương trình</span>
                    </SocialAssistanceToolbar>
                    <Table
                        rowKey="id"
                        columns={columns}
                        dataSource={visibleItems}
                        loading={loading}
                        size="middle"
                        tableLayout="fixed"
                        className="[&_.ant-table-tbody>tr>td]:!align-top"
                        pagination={{
                            defaultPageSize: 10,
                            showSizeChanger: true,
                            pageSizeOptions: ["5", "10", "20", "50"],
                            showTotal: (total, range) => `${range[0]}–${range[1]} / ${total} chương trình`
                        }}
                        scroll={{ x: 1040 }}
                        locale={{ emptyText: "Chưa có chương trình vận động nào" }}
                    />
                </section>
            ) : (
                <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                    <SocialAssistanceToolbar title="Bộ lọc bản đồ đối tượng cần hỗ trợ" layout="grid">
                        <Input
                            aria-label="Tìm đối tượng trên bản đồ"
                            allowClear
                            prefix={<Search size={15} className="text-slate-400" />}
                            placeholder="Tìm tên cầu, công trình, địa chỉ..."
                            value={mapSearch}
                            onChange={(e) => setMapSearch(e.target.value)}
                        />
                        <Select
                            aria-label="Lọc theo chương trình"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            placeholder="Tất cả chương trình"
                            value={mapProgramFilter}
                            options={items.map((p) => ({ value: p.id, label: p.title }))}
                            onChange={setMapProgramFilter}
                        />
                        <Select
                            aria-label="Lọc theo loại đối tượng"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            placeholder="Tất cả loại đối tượng"
                            value={mapTypeFilter}
                            options={dynamicTargetTypeOptions}
                            onChange={setMapTypeFilter}
                        />
                        <Select
                            aria-label="Lọc theo xã/phường"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            placeholder="Tất cả xã/phường"
                            value={mapWardFilter}
                            options={CANTHO_WARDS.map((w) => ({ value: w.code, label: w.name }))}
                            onChange={setMapWardFilter}
                        />
                        <Select
                            aria-label="Lọc theo trạng thái"
                            allowClear
                            placeholder="Tất cả trạng thái"
                            value={mapStatusFilter}
                            options={[
                                { value: "NEEDING_SUPPORT", label: "Đang kêu gọi" },
                                { value: "IN_PROGRESS", label: "Đang triển khai" },
                                { value: "COMPLETED", label: "Đã hoàn thành" }
                            ]}
                            onChange={setMapStatusFilter}
                        />
                        <Button
                            icon={<RotateCcw size={15} />}
                            onClick={() => {
                                setMapSearch("");
                                setMapProgramFilter(undefined);
                                setMapTypeFilter(undefined);
                                setMapWardFilter(undefined);
                                setMapStatusFilter(undefined);
                                setFocusedTargetId(null);
                            }}
                        >
                            Đặt lại
                        </Button>
                    </SocialAssistanceToolbar>

                    <div className="grid min-w-0 lg:grid-cols-[minmax(0,1.75fr)_minmax(340px,.9fr)]">
                        <div className="min-w-0 border-b border-slate-200 lg:border-b-0 lg:border-r">
                            <AdminTargetsMap
                                features={WARD_BOUNDARIES}
                                targets={filteredMapTargets}
                                focusedTargetId={focusedTargetId}
                                highlightedWardCode={mapWardFilter ?? null}
                                selectActionLabel="Chỉnh sửa"
                                onFocusTarget={(target) => setFocusedTargetId(target.id)}
                                onSelectTarget={openTargetEditorFromMap}
                                onSelectWard={(code) => setMapWardFilter((prev) => (prev === code ? undefined : code))}
                                heightClassName="h-[580px]"
                            />
                        </div>

                        <aside className="flex max-h-[560px] flex-col bg-slate-50/40">
                            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                                <span className="text-sm font-semibold text-slate-800">
                                    Danh sách điểm ({filteredMapTargets.length})
                                </span>
                                <span className="text-xs text-slate-500">
                                    {filteredMapTargets.filter((t) => t.latitude != null && t.longitude != null).length} có tọa độ
                                </span>
                            </div>
                            <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
                                {filteredMapTargets.length > 0 ? (
                                    filteredMapTargets.map((target) => (
                                        <div
                                            key={target.id}
                                            className={`cursor-pointer rounded-xl border bg-white p-3 transition hover:border-teal-300 hover:shadow-xs ${
                                                focusedTargetId === target.id ? "border-teal-500 ring-1 ring-teal-200" : "border-slate-200"
                                            }`}
                                            onClick={() => setFocusedTargetId(target.id)}
                                        >
                                            <div className="flex items-start gap-2.5">
                                                {target.coverImageUrl ? (
                                                    // eslint-disable-next-line @next/next/no-img-element
                                                    <img
                                                        src={target.coverImageUrl}
                                                        alt={target.name}
                                                        className="h-14 w-16 shrink-0 rounded-lg object-cover"
                                                    />
                                                ) : (
                                                    <span className="grid h-14 w-16 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-400">
                                                        <ImageIcon size={16} />
                                                    </span>
                                                )}
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex flex-wrap items-center gap-1">
                                                        <Tag color="cyan" className="!m-0 text-[11px]">{target.targetType}</Tag>
                                                        <Tag color={TARGET_STATUS_COLORS[target.status]} className="!m-0 text-[11px]">
                                                            {TARGET_STATUS_LABELS[target.status]}
                                                        </Tag>
                                                    </div>
                                                    <p className="mt-1 line-clamp-1 text-sm font-bold text-slate-900">{target.name}</p>
                                                    <p className="line-clamp-1 text-xs text-slate-500">
                                                        {target.wardName || target.address || target.programTitle}
                                                    </p>
                                                    <div className="mt-1.5 flex items-center justify-between gap-2">
                                                        <span className="text-xs font-semibold text-red-700">
                                                            {target.estimatedBudget ? `${target.estimatedBudget.toLocaleString("vi-VN")} đ` : target.quantityLabel || ""}
                                                        </span>
                                                        <Button
                                                            size="small"
                                                            type="link"
                                                            className="!h-auto !p-0 text-xs"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                openTargetEditorFromMap(target);
                                                            }}
                                                        >
                                                            Sửa
                                                        </Button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <Empty description="Không có đối tượng phù hợp bộ lọc" className="my-8" />
                                )}
                            </div>
                        </aside>
                    </div>
                </section>
            )}

            <ProgramTargetManagerDrawer
                program={targetDrawerProgram}
                open={Boolean(targetDrawerProgram)}
                initialEditTarget={initialEditTarget}
                onClose={() => {
                    setTargetDrawerProgram(null);
                    setInitialEditTarget(null);
                }}
                onChanged={loadProgramsAndTargets}
            />

            <Modal
                title={
                    <span className="inline-flex items-center gap-2">
                        <HandHeart size={18} className="text-emerald-600" />
                        <span>Ủng hộ đã tiếp nhận · {pledgeModalProgram?.title ?? ""}</span>
                    </span>
                }
                open={Boolean(pledgeModalProgram)}
                onCancel={() => setPledgeModalProgram(null)}
                footer={<Button onClick={() => setPledgeModalProgram(null)}>Đóng</Button>}
                width={640}
                zIndex={1055}
                destroyOnHidden
            >
                <div className="max-h-[65vh] overflow-y-auto pt-1">
                    <LinkedReceivedPledgesList
                        pledges={pledgeModalProgram?.linkedPledges}
                        emptyText="Chương trình này chưa có lượt ủng hộ nào được xác nhận tiếp nhận."
                    />
                </div>
            </Modal>

            <Modal
                title={editing ? "Cập nhật chương trình vận động" : "Đăng nhu cầu / Chương trình vận động mới"}
                open={modalOpen}
                onCancel={() => setModalOpen(false)}
                onOk={() => void saveProgram()}
                confirmLoading={saving}
                width={720}
                okText={editing ? "Lưu thay đổi" : "Đăng chương trình"}
                cancelText="Hủy"
                destroyOnHidden
            >
                <Form form={form} layout="vertical">
                    <Form.Item label="Tên chương trình / Nhu cầu vận động" name="title" rules={[{ required: true, whitespace: true, message: "Vui lòng nhập tên chương trình" }]}>
                        <Input maxLength={255} placeholder="VD: Kêu gọi xây dựng 10 cây cầu dân sinh TP. Cần Thơ năm 2026" />
                    </Form.Item>
                    <Form.Item label="Nhóm hỗ trợ" name="category" rules={[{ required: true, message: "Vui lòng chọn nhóm hỗ trợ" }]}>
                        <Select options={CATEGORY_OPTIONS} placeholder="Chọn nhóm hỗ trợ" />
                    </Form.Item>
                    <Form.Item label="Nội dung & Mục tiêu vận động (hiển thị công khai)" name="publicDescription" rules={[{ required: true, whitespace: true, message: "Vui lòng nhập mô tả công khai" }]}>
                        <Input.TextArea autoSize={{ minRows: 3, maxRows: 6 }} maxLength={5000} showCount placeholder="Mô tả rõ mục đích, nhu cầu cần hỗ trợ để người dân, doanh nghiệp dễ nắm bắt..." />
                    </Form.Item>
                    <Form.Item label="Đối tượng thụ hưởng / Điều kiện tham gia" name="eligibilitySummary" rules={[{ required: true, whitespace: true, message: "Vui lòng nhập đối tượng thụ hưởng" }]}>
                        <Input.TextArea autoSize={{ minRows: 2, maxRows: 4 }} maxLength={2000} placeholder="VD: Các ấp, khu vực có cầu gỗ xuống cấp trên địa bàn TP. Cần Thơ" />
                    </Form.Item>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <Form.Item label="Ngày bắt đầu" name="startDate" rules={[{ required: true, message: "Vui lòng chọn ngày bắt đầu" }]}>
                            <DatePicker className="w-full" format="DD/MM/YYYY" />
                        </Form.Item>
                        <Form.Item label="Ngày kết thúc" name="endDate" rules={[{ required: true, message: "Vui lòng chọn ngày kết thúc" }]}>
                            <DatePicker className="w-full" format="DD/MM/YYYY" />
                        </Form.Item>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                        <Form.Item
                            label="Loại chương trình nổi bật"
                            name="isFeatured"
                            valuePropName="checked"
                            extra="Ưu tiên hiển thị đầu danh sách ngoài cổng công khai kèm nhãn Nổi bật."
                        >
                            <Switch checkedChildren="Nổi bật" unCheckedChildren="Thường" />
                        </Form.Item>
                        {!editing ? (
                            <Form.Item label="Công khai ngay trên cổng thông tin" name="publishNow" valuePropName="checked">
                                <Switch checkedChildren="Công khai ngay" unCheckedChildren="Lưu nháp" />
                            </Form.Item>
                        ) : null}
                    </div>
                </Form>

                <div className="mt-4 border-t border-slate-200 pt-4">
                    <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800">
                        <FileText size={16} className="text-red-700" />
                        <span>Văn bản đính kèm (Thư ngỏ / Kế hoạch / Công văn vận động)</span>
                    </div>
                    <p className="mb-3 text-xs text-slate-500">
                        Hỗ trợ tải lên file PDF, Word, Excel hoặc ảnh scan để người dân và doanh nghiệp xem trực tiếp.
                    </p>
                    {editing && (loadingDocs || existingDocs.length > 0) ? (
                        <div className="mb-3 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                            <div className="text-xs font-medium text-slate-600">
                                {loadingDocs ? "Đang tải danh sách văn bản..." : `Đã đính kèm (${existingDocs.length})`}
                            </div>
                            {existingDocs.map((doc) => (
                                <div key={doc.uuid} className="flex items-center justify-between gap-2 rounded bg-white px-3 py-2 text-sm shadow-xs">
                                    <span className="truncate font-medium text-slate-800">{doc.fileName}</span>
                                    <Space size={4}>
                                        <Button size="small" icon={<Download size={14} />} onClick={() => void downloadDoc(doc)}>
                                            Xem / Tải
                                        </Button>
                                        <Popconfirm title="Xóa văn bản này?" okText="Xóa" cancelText="Hủy" onConfirm={() => void deleteDoc(doc)}>
                                            <Button size="small" danger icon={<Trash2 size={14} />} />
                                        </Popconfirm>
                                    </Space>
                                </div>
                            ))}
                        </div>
                    ) : null}
                    <UploadAttachmentsField
                        value={docAttachments}
                        onChange={(next) => setDocAttachments(next.slice(0, 5))}
                        visibleExtensions={PROGRAM_DOC_EXTENSIONS}
                        readOnly={saving}
                        multiple
                    />
                </div>
            </Modal>

            <Drawer
                title='Cấu hình Cổng công khai & Quỹ "Vì người nghèo"'
                open={portalDrawerOpen}
                onClose={() => setPortalDrawerOpen(false)}
                zIndex={1050}
                size="min(560px, calc(100vw - 24px))"
            >
                <Spin spinning={portalLoading}>
                    <Tabs
                        items={[
                            {
                                key: "portal",
                                label: (
                                    <span className="inline-flex items-center gap-1.5">
                                        <Globe size={14} />
                                        Cổng công khai
                                    </span>
                                ),
                                children: portal ? (
                                    <div className="space-y-5 pt-1">
                                        <div className="rounded-xl border border-red-100 bg-red-50/50 p-4">
                                            <p className="text-xs font-semibold uppercase tracking-wide text-red-700">
                                                Đường dẫn trang chủ công khai
                                            </p>
                                            <Typography.Paragraph className="!mb-3 !mt-1 break-all font-mono text-xs text-slate-800">
                                                {publicPortalFullUrl}
                                            </Typography.Paragraph>
                                            <Space wrap>
                                                <Button icon={<Copy size={14} />} onClick={() => void copyPublicUrl()}>
                                                    Sao chép đường dẫn
                                                </Button>
                                                <Button
                                                    type="primary"
                                                    icon={<ExternalLink size={14} />}
                                                    href={portalPath}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                >
                                                    Mở cổng công khai
                                                </Button>
                                            </Space>
                                        </div>

                                        <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
                                            <div className="flex items-center justify-between gap-4 p-4">
                                                <div>
                                                    <p className="text-sm font-semibold text-slate-900">Công khai chương trình vận động &amp; ủng hộ</p>
                                                    <p className="text-xs text-slate-500">Hiển thị các chương trình đang vận động, đối tượng hỗ trợ và trang đăng ký ủng hộ.</p>
                                                </div>
                                                <Switch
                                                    checked={portal.programsEnabled}
                                                    loading={portalSaving}
                                                    onChange={(checked) => void updatePortalFlag("programsEnabled", checked)}
                                                />
                                            </div>
                                            <div className="flex items-center justify-between gap-4 p-4">
                                                <div>
                                                    <p className="text-sm font-semibold text-slate-900">Tiếp nhận yêu cầu hỗ trợ trực tuyến</p>
                                                    <p className="text-xs text-slate-500">Cho phép người dân gửi đề nghị hỗ trợ khó khăn trực tiếp trên cổng.</p>
                                                </div>
                                                <Switch
                                                    checked={portal.intakeEnabled}
                                                    loading={portalSaving}
                                                    onChange={(checked) => void updatePortalFlag("intakeEnabled", checked)}
                                                />
                                            </div>
                                            <div className="flex items-center justify-between gap-4 p-4">
                                                <div>
                                                    <p className="text-sm font-semibold text-slate-900">Công khai công văn hỗ trợ</p>
                                                    <p className="text-xs text-slate-500">Hiển thị danh sách công văn và tệp đính kèm trên cổng thông tin.</p>
                                                </div>
                                                <Switch
                                                    checked={portal.allocationsEnabled}
                                                    loading={portalSaving}
                                                    onChange={(checked) => void updatePortalFlag("allocationsEnabled", checked)}
                                                />
                                            </div>
                                            <div className="flex items-center justify-between gap-4 p-4">
                                                <div>
                                                    <p className="text-sm font-semibold text-slate-900">Công khai bản đồ &amp; thống kê hỗ trợ</p>
                                                    <p className="text-xs text-slate-500">Hiển thị bản đồ 2D, các điểm đối tượng cần hỗ trợ và số liệu theo xã/phường.</p>
                                                </div>
                                                <Switch
                                                    checked={portal.resultsEnabled}
                                                    loading={portalSaving}
                                                    onChange={(checked) => void updatePortalFlag("resultsEnabled", checked)}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <Alert type="warning" showIcon message="Không tải được cấu hình cổng công khai." />
                                )
                            },
                            {
                                key: "poor-fund",
                                label: (
                                    <span className="inline-flex items-center gap-1.5">
                                        <Landmark size={14} />
                                        Quỹ &ldquo;Vì người nghèo&rdquo;
                                    </span>
                                ),
                                children: (
                                    <div className="space-y-4 pt-1">
                                        <Alert
                                            type="info"
                                            showIcon
                                            message='Thông tin hiển thị công khai tại nút Ủng hộ Quỹ "Vì người nghèo" và trang Đăng ký ủng hộ.'
                                            description="Đồng bộ trực tiếp với mục Hệ thống → Thông tin hệ thống."
                                        />
                                        <Form form={fundForm} layout="vertical">
                                            <Form.Item label="Tên đơn vị thụ hưởng" name="accountName">
                                                <Input placeholder='VD: Ban Vận động Quỹ "Vì người nghèo" TP. Cần Thơ' />
                                            </Form.Item>
                                            <Form.Item label="Ngân hàng / Kho bạc" name="bankName">
                                                <Input placeholder="VD: Ngân hàng TMCP Ngoại thương Việt Nam (Vietcombank) - CN Cần Thơ" />
                                            </Form.Item>
                                            <Form.Item label="Số tài khoản" name="accountNumber">
                                                <Input placeholder="VD: 0111000123456" />
                                            </Form.Item>
                                            <Form.Item label="Nội dung chuyển khoản gợi ý" name="transferNote">
                                                <Input placeholder="VD: Ung ho Quy Vi nguoi ngheo TP Can Tho" />
                                            </Form.Item>
                                            <div className="mb-4">
                                                <PoorFundQrUploadField
                                                    savedQrUrl={savedQrUrl}
                                                    savedQrFileName={savedQrFileName}
                                                    pendingFile={pendingQrFile}
                                                    removed={qrRemoved}
                                                    externalUrl={externalQrUrl}
                                                    onSelectFile={(file) => {
                                                        setPendingQrFile(file);
                                                        setQrRemoved(false);
                                                        setExternalQrUrl("");
                                                    }}
                                                    onRemove={() => {
                                                        setPendingQrFile(null);
                                                        setQrRemoved(true);
                                                        setExternalQrUrl("");
                                                    }}
                                                    onExternalUrlChange={(url) => {
                                                        setExternalQrUrl(url);
                                                        if (url.trim()) {
                                                            setPendingQrFile(null);
                                                        }
                                                    }}
                                                />
                                            </div>
                                            <Button type="primary" block loading={fundSaving} onClick={() => void savePoorFundConfig()}>
                                                Lưu thông tin Quỹ &ldquo;Vì người nghèo&rdquo;
                                            </Button>
                                        </Form>
                                    </div>
                                )
                            }
                        ]}
                    />
                </Spin>
            </Drawer>
        </SocialAssistancePage>
    );
}
