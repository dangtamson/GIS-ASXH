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
import ProgramNewsManagerDrawer, { ProgramNewsEditorModal } from "./ProgramNewsManagerDrawer";
import ProgramTargetManagerDrawer from "./ProgramTargetManagerDrawer";
import type {
    SocialAssistanceDispatch,
    SocialAssistanceProgram,
    SocialAssistanceProgramDocument,
    SocialAssistanceProgramNews,
    SocialAssistanceProgramNewsStatus,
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
    Image,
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
    Camera,
    Copy,
    Download,
    ExternalLink,
    FileText,
    FolderHeart,
    Globe,
    HandHeart,
    ImageIcon,
    Landmark,
    Link2,
    MapPin,
    MapPinned,
    Newspaper,
    Paperclip,
    Pencil,
    Pin,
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
import PoorFundAccountsEditor, {
    buildPoorFundAccountsPayload,
    createEmptyPoorFundAccount,
    parsePoorFundAccountsFromGeneral,
    type EditablePoorFundAccount
} from "./PoorFundAccountsEditor";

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
    const { message } = App.useApp();

    const [activeTab, setActiveTab] = useState<"programs" | "news" | "map">("programs");
    const [items, setItems] = useState<SocialAssistanceProgram[]>([]);
    const [allTargets, setAllTargets] = useState<SocialAssistanceProgramTarget[]>([]);
    const [allDispatches, setAllDispatches] = useState<SocialAssistanceDispatch[]>([]);
    const [allNews, setAllNews] = useState<SocialAssistanceProgramNews[]>([]);
    const [editing, setEditing] = useState<SocialAssistanceProgram | null>(null);
    const [modalOpen, setModalOpen] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState<SocialAssistanceProgramStatus>();
    const [featuredFilter, setFeaturedFilter] = useState<"FEATURED" | "NORMAL">();
    const [selectedDispatchIds, setSelectedDispatchIds] = useState<string[]>([]);
    const [docAttachments, setDocAttachments] = useState<AttachmentType[]>([]);
    const [existingDocs, setExistingDocs] = useState<SocialAssistanceProgramDocument[]>([]);
    const [loadingDocs, setLoadingDocs] = useState(false);

    // Target & News manager drawer state
    const [targetDrawerProgram, setTargetDrawerProgram] = useState<SocialAssistanceProgram | null>(null);
    const [initialEditTarget, setInitialEditTarget] = useState<SocialAssistanceProgramTarget | null>(null);
    const [newsDrawerProgram, setNewsDrawerProgram] = useState<SocialAssistanceProgram | null>(null);
    const [globalNewsEditorOpen, setGlobalNewsEditorOpen] = useState(false);
    const [editingGlobalNews, setEditingGlobalNews] = useState<SocialAssistanceProgramNews | null>(null);
    const [newsSearch, setNewsSearch] = useState("");
    const [newsProgramFilter, setNewsProgramFilter] = useState<string>();
    const [newsStatusFilter, setNewsStatusFilter] = useState<SocialAssistanceProgramNewsStatus>();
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
    const [fundAccounts, setFundAccounts] = useState<EditablePoorFundAccount[]>([createEmptyPoorFundAccount()]);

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

    const selectedLinkedDispatches = useMemo(() => {
        if (selectedDispatchIds.length === 0) return [];
        const byId = new Map(allDispatches.map((d) => [d.id, d]));
        return selectedDispatchIds
            .map((id) => byId.get(id))
            .filter((d): d is SocialAssistanceDispatch => Boolean(d));
    }, [allDispatches, selectedDispatchIds]);

    const dispatchSelectOptions = useMemo(
        () =>
            allDispatches.map((d) => {
                const dateLabel = d.documentDate ? dayjs(d.documentDate).format("DD/MM/YYYY") : "";
                const linkedOtherProgram =
                    d.programId && d.programId !== editing?.id ? d.programTitle || "chương trình khác" : null;
                return {
                    value: d.id,
                    label: `Số ${d.documentNumber} — ${d.title}`,
                    shortLabel: `Số ${d.documentNumber}`,
                    searchText: `${d.documentNumber} ${d.title} ${dateLabel} ${d.programTitle ?? ""}`.toLocaleLowerCase("vi"),
                    documentNumber: d.documentNumber,
                    documentDate: dateLabel,
                    title: d.title,
                    status: d.status,
                    fileCount: d.files?.length ?? 0,
                    linkedOtherProgram
                };
            }),
        [allDispatches, editing?.id]
    );

    const newsCountByProgram = useMemo(() => {
        const counts = new Map<string, number>();
        for (const n of allNews) {
            counts.set(n.programId, (counts.get(n.programId) ?? 0) + 1);
        }
        return counts;
    }, [allNews]);

    const visibleNews = useMemo(() => {
        const keyword = newsSearch.trim().toLocaleLowerCase("vi");
        return allNews.filter((news) => {
            if (newsProgramFilter && news.programId !== newsProgramFilter) return false;
            if (newsStatusFilter && news.status !== newsStatusFilter) return false;
            if (!keyword) return true;
            return `${news.title} ${news.summary ?? ""} ${news.content} ${news.locationText ?? ""} ${news.programTitle ?? ""}`
                .toLocaleLowerCase("vi")
                .includes(keyword);
        });
    }, [allNews, newsProgramFilter, newsSearch, newsStatusFilter]);

    const loadProgramsAndTargets = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [programRes, targetRes, dispatchRes, newsRes] = await Promise.all([
                api.get<ProgramResponse>(endpoints.socialAssistance.programs),
                api.get<{ items: SocialAssistanceProgramTarget[] }>(endpoints.socialAssistance.programTargets()),
                api.get<{ items: SocialAssistanceDispatch[] }>(endpoints.socialAssistance.dispatches()),
                api.get<{ items: SocialAssistanceProgramNews[] }>(endpoints.socialAssistance.programNews())
            ]);
            setItems(programRes.items ?? []);
            setAllTargets(targetRes.items ?? []);
            setAllDispatches(dispatchRes.items ?? []);
            setAllNews(newsRes.items ?? []);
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
                setFundAccounts(parsePoorFundAccountsFromGeneral(general));
            }
        } finally {
            setPortalLoading(false);
        }
    }, []);

    const savePoorFundConfig = async () => {
        try {
            setFundSaving(true);
            const currentItem = systemConfigSnapshot ?? {};
            const currentGeneral = (currentItem.general ?? {}) as Record<string, unknown>;
            const fundPayload = buildPoorFundAccountsPayload(fundAccounts);
            await api.put(endpoints.admin.systemConfig, {
                general: {
                    ...currentGeneral,
                    poorFundAccount: fundPayload.poorFundAccount,
                    poorFundAccounts: fundPayload.poorFundAccounts
                },
                sso: currentItem.sso,
                email: currentItem.email,
                smartReader: currentItem.smartReader,
                openaiConfig: currentItem.openaiConfig,
                poorFundAccountQrs: fundPayload.poorFundAccountQrs,
                removedPoorFundAccountQrIds: fundPayload.removedPoorFundAccountQrIds
            });
            message.success('Đã lưu danh sách tài khoản Quỹ "Vì người nghèo".');
            await loadPortal();
        } catch (err) {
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
        setSelectedDispatchIds([]);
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
        const initialLinkedIds =
            program.linkedDispatchIds ??
            allDispatches.filter((d) => d.programId === program.id).map((d) => d.id);
        setSelectedDispatchIds(initialLinkedIds);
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
                linkedDispatchIds: selectedDispatchIds,
                ...(editing
                    ? {}
                    : { status: publishNow ? ("PUBLISHED" as const) : ("DRAFT" as const) })
            };
            let savedProgramId = editing?.id;
            if (editing) {
                const response = await api.patch<ProgramItemResponse>(endpoints.socialAssistance.program(editing.id), payload);
                savedProgramId = response.item.id;
            } else {
                const response = await api.post<ProgramItemResponse>(endpoints.socialAssistance.programs, payload);
                savedProgramId = response.item?.id;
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

            await loadProgramsAndTargets();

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
                    <div className="flex flex-wrap items-center gap-1.5">
                        <button
                            type="button"
                            onClick={() => openEdit(row)}
                            title="Bấm để chỉnh sửa chương trình"
                            className="cursor-pointer bg-transparent p-0 text-left font-semibold text-slate-900 transition-colors hover:text-[#b93815] hover:underline focus:outline-none focus-visible:underline"
                        >
                            {value}
                        </button>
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
                    {(row.linkedDispatches?.length ?? 0) > 0 ? (
                        <div className="flex flex-wrap items-center gap-1 pt-0.5">
                            {row.linkedDispatches!.slice(0, 2).map((d) => (
                                <Tooltip key={d.id} title={`Công văn số ${d.documentNumber}: ${d.title}`}>
                                    <span className="inline-flex items-center gap-1 rounded-md bg-orange-50 px-1.5 py-0.5 text-[11px] font-semibold text-[#b93815] ring-1 ring-orange-200/80">
                                        <FileText size={10} />
                                        CV {d.documentNumber}
                                    </span>
                                </Tooltip>
                            ))}
                            {row.linkedDispatches!.length > 2 ? (
                                <span className="text-[11px] font-medium text-slate-500">
                                    +{row.linkedDispatches!.length - 2} công văn
                                </span>
                            ) : null}
                        </div>
                    ) : null}
                </div>
            )
        },
        {
            title: "Đối tượng & Tin tức",
            key: "targets",
            width: "14%",
            render: (_, row) => {
                const count = targetCountByProgram.get(row.id) ?? row.targetCount ?? 0;
                const newsCount = newsCountByProgram.get(row.id) ?? row.newsCount ?? 0;
                return (
                    <div className="flex flex-col items-start gap-1.5">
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
                        <Button
                            size="small"
                            icon={<Newspaper size={13} />}
                            onClick={() => setNewsDrawerProgram(row)}
                        >
                            <span>Tin tức</span>
                            <Badge count={newsCount} showZero color={newsCount > 0 ? "#b93815" : "#94a3b8"} className="ml-1.5" />
                        </Button>
                    </div>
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
                onChange={(key) => setActiveTab(key as "programs" | "news" | "map")}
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
                        key: "news",
                        label: (
                            <span className="inline-flex items-center gap-1.5">
                                <Newspaper size={15} />
                                Tin tức &amp; Hình ảnh triển khai ({allNews.length})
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
            ) : activeTab === "news" ? (
                <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                    <SocialAssistanceToolbar title="Quản lý tin tức & hình ảnh quá trình triển khai">
                        <Input
                            aria-label="Tìm tin tức"
                            prefix={<Search size={16} className="text-gray-400" />}
                            allowClear
                            placeholder="Tiêu đề, nội dung, địa điểm..."
                            value={newsSearch}
                            onChange={(event) => setNewsSearch(event.target.value)}
                        />
                        <Select
                            aria-label="Lọc theo chương trình"
                            allowClear
                            showSearch
                            optionFilterProp="label"
                            placeholder="Tất cả chương trình"
                            value={newsProgramFilter}
                            options={items.map((p) => ({ value: p.id, label: p.title }))}
                            onChange={setNewsProgramFilter}
                        />
                        <Select
                            aria-label="Trạng thái tin tức"
                            allowClear
                            placeholder="Tất cả trạng thái"
                            value={newsStatusFilter}
                            options={[
                                { value: "PUBLISHED", label: "Đang công khai" },
                                { value: "DRAFT", label: "Bản nháp" }
                            ]}
                            onChange={setNewsStatusFilter}
                        />
                        <Button
                            type="primary"
                            icon={<Plus size={15} />}
                            disabled={items.length === 0}
                            onClick={() => {
                                setEditingGlobalNews(null);
                                setGlobalNewsEditorOpen(true);
                            }}
                        >
                            Đăng tin tức mới
                        </Button>
                    </SocialAssistanceToolbar>
                    <Table
                        rowKey="id"
                        loading={loading}
                        dataSource={visibleNews}
                        size="middle"
                        className="[&_.ant-table-tbody>tr>td]:!align-top"
                        pagination={{
                            defaultPageSize: 10,
                            showSizeChanger: true,
                            pageSizeOptions: ["5", "10", "20", "50"],
                            showTotal: (total, range) => `${range[0]}–${range[1]} / ${total} bài tin`
                        }}
                        scroll={{ x: 960 }}
                        locale={{ emptyText: "Chưa có tin tức & hình ảnh triển khai nào" }}
                        columns={[
                            {
                                title: "Ảnh bìa",
                                key: "cover",
                                width: 92,
                                render: (_, row: SocialAssistanceProgramNews) =>
                                    row.coverImageUrl ? (
                                        <Image
                                            src={row.coverImageUrl}
                                            alt={row.title}
                                            width={72}
                                            height={54}
                                            className="rounded-lg border border-slate-200 object-cover"
                                        />
                                    ) : (
                                        <span className="grid h-[54px] w-[72px] place-items-center rounded-lg bg-slate-100 text-slate-400">
                                            <ImageIcon size={16} />
                                        </span>
                                    )
                            },
                            {
                                title: "Tin tức triển khai",
                                dataIndex: "title",
                                key: "title",
                                render: (title: string, row: SocialAssistanceProgramNews) => (
                                    <div className="min-w-0 space-y-1">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setEditingGlobalNews(row);
                                                setGlobalNewsEditorOpen(true);
                                            }}
                                            className="cursor-pointer bg-transparent p-0 text-left font-semibold text-slate-900 transition-colors hover:text-[#b93815] hover:underline"
                                        >
                                            {title}
                                        </button>
                                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                                            {row.isPinned ? (
                                                <Tag color="volcano" className="!m-0 inline-flex items-center gap-1 !text-[10px] font-semibold">
                                                    <Pin size={10} />
                                                    Ghim nổi bật
                                                </Tag>
                                            ) : null}
                                            {row.programTitle ? (
                                                <Tag color="cyan" className="!m-0 !text-[11px]">{row.programTitle}</Tag>
                                            ) : null}
                                            {row.locationText ? (
                                                <span className="inline-flex items-center gap-1">
                                                    <MapPin size={11} className="text-slate-400" />
                                                    {row.locationText}
                                                </span>
                                            ) : null}
                                        </div>
                                        <p className="!m-0 line-clamp-2 text-xs text-slate-500">
                                            {row.summary || row.content}
                                        </p>
                                    </div>
                                )
                            },
                            {
                                title: "Ngày đăng",
                                dataIndex: "publishedDate",
                                key: "publishedDate",
                                width: 120,
                                render: (val: string) => (
                                    <span className="text-xs font-medium text-slate-700">
                                        {dayjs(val).format("DD/MM/YYYY")}
                                    </span>
                                )
                            },
                            {
                                title: "Hình ảnh",
                                key: "photos",
                                width: 100,
                                render: (_, row: SocialAssistanceProgramNews) => (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-semibold text-[#b93815] ring-1 ring-orange-200/70">
                                        <Camera size={12} />
                                        {row.photos.length} ảnh
                                    </span>
                                )
                            },
                            {
                                title: "Trạng thái",
                                dataIndex: "status",
                                key: "status",
                                width: 125,
                                render: (status: SocialAssistanceProgramNewsStatus) => (
                                    <Tag color={status === "PUBLISHED" ? "green" : "default"} className="!m-0">
                                        {status === "PUBLISHED" ? "Đang công khai" : "Bản nháp"}
                                    </Tag>
                                )
                            },
                            {
                                title: "Thao tác",
                                key: "actions",
                                width: 155,
                                align: "right",
                                render: (_, row: SocialAssistanceProgramNews) => (
                                    <Space size={6} wrap={false}>
                                        <Tooltip title={row.isPinned ? "Bỏ ghim nổi bật" : "Ghim nổi bật"}>
                                            <Button
                                                size="small"
                                                icon={<Pin size={13} className={row.isPinned ? "text-[#b93815]" : "text-slate-400"} />}
                                                onClick={async () => {
                                                    try {
                                                        await api.patch(endpoints.socialAssistance.programNewsItem(row.id), {
                                                            isPinned: !row.isPinned
                                                        });
                                                        message.success(!row.isPinned ? "Đã ghim tin nổi bật." : "Đã bỏ ghim tin.");
                                                        await loadProgramsAndTargets();
                                                    } catch (err) {
                                                        message.error(err instanceof Error ? err.message : "Không thể cập nhật.");
                                                    }
                                                }}
                                            />
                                        </Tooltip>
                                        <Button
                                            size="small"
                                            type="primary"
                                            icon={<Pencil size={13} />}
                                            onClick={() => {
                                                setEditingGlobalNews(row);
                                                setGlobalNewsEditorOpen(true);
                                            }}
                                        >
                                            Sửa
                                        </Button>
                                        <Popconfirm
                                            title="Xóa bài tin tức này?"
                                            okText="Xóa"
                                            cancelText="Hủy"
                                            onConfirm={async () => {
                                                try {
                                                    await api.delete(endpoints.socialAssistance.programNewsItem(row.id));
                                                    message.success("Đã xóa bài tin tức.");
                                                    await loadProgramsAndTargets();
                                                } catch (err) {
                                                    message.error(err instanceof Error ? err.message : "Không thể xóa bài tin.");
                                                }
                                            }}
                                        >
                                            <Button size="small" danger icon={<Trash2 size={13} />} />
                                        </Popconfirm>
                                    </Space>
                                )
                            }
                        ]}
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

            <ProgramNewsManagerDrawer
                program={newsDrawerProgram}
                open={Boolean(newsDrawerProgram)}
                onClose={() => setNewsDrawerProgram(null)}
                onChanged={loadProgramsAndTargets}
            />

            <ProgramNewsEditorModal
                open={globalNewsEditorOpen}
                programs={items}
                editingNews={editingGlobalNews}
                onClose={() => {
                    setGlobalNewsEditorOpen(false);
                    setEditingGlobalNews(null);
                }}
                onSaved={loadProgramsAndTargets}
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

                <div className="mt-5 flex flex-col gap-5 border-t border-slate-200 pt-5">
                    <div className="flex flex-col gap-3">
                        <div className="space-y-1">
                            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                                <Link2 size={16} className="text-[#b93815]" />
                                <span>Liên kết Công văn hỗ trợ đã ban hành</span>
                            </div>
                            <p className="m-0 text-xs leading-5 text-slate-500">
                                Chọn một hoặc nhiều công văn từ mục <strong>Công văn hỗ trợ</strong> để liên kết 2 chiều với chương trình này. Tệp PDF/văn bản của công văn sẽ tự động hiển thị tại trang chi tiết chương trình công khai.
                            </p>
                        </div>

                        <Select
                            mode="multiple"
                            allowClear
                            showSearch
                            className="w-full"
                            placeholder="Tìm và chọn công văn hỗ trợ theo số hiệu hoặc tiêu đề..."
                            value={selectedDispatchIds}
                            onChange={(ids) => setSelectedDispatchIds(ids)}
                            optionFilterProp="searchText"
                            optionLabelProp="shortLabel"
                            options={dispatchSelectOptions}
                            optionRender={(option) => {
                                const data = option.data;
                                return (
                                    <div className="space-y-0.5 py-1">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <span className="font-semibold text-[#b93815]">Số {data.documentNumber}</span>
                                            {data.documentDate ? (
                                                <span className="text-[11px] text-slate-400">({data.documentDate})</span>
                                            ) : null}
                                            {data.status === "DRAFT" ? (
                                                <Tag className="!m-0 !text-[10px]">Bản nháp</Tag>
                                            ) : null}
                                            {data.fileCount > 0 ? (
                                                <span className="inline-flex items-center gap-0.5 text-[11px] text-slate-500">
                                                    <Paperclip size={10} />
                                                    {data.fileCount} tệp
                                                </span>
                                            ) : null}
                                        </div>
                                        <div className="truncate text-xs text-slate-700">{data.title}</div>
                                        {data.linkedOtherProgram ? (
                                            <div className="text-[11px] text-amber-700">
                                                Đang gắn với: {data.linkedOtherProgram} (chọn sẽ chuyển sang chương trình này)
                                            </div>
                                        ) : null}
                                    </div>
                                );
                            }}
                        />

                        {selectedLinkedDispatches.length > 0 ? (
                            <div className="flex flex-col gap-3 rounded-xl border border-orange-200/80 bg-orange-50/40 p-3.5">
                                <div className="text-xs font-semibold text-[#9a2810]">
                                    Công văn đang liên kết ({selectedLinkedDispatches.length})
                                </div>
                                <div className="flex flex-col gap-2.5">
                                    {selectedLinkedDispatches.map((dispatch) => (
                                        <div
                                            key={dispatch.id}
                                            className="rounded-xl border border-orange-100 bg-white p-3.5 shadow-2xs"
                                        >
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="min-w-0 flex-1 space-y-1.5">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <Tag color="volcano" className="!m-0 !text-[11px] font-semibold">
                                                            Số: {dispatch.documentNumber}
                                                        </Tag>
                                                        <span className="text-[11px] text-slate-500">
                                                            {dayjs(dispatch.documentDate).format("DD/MM/YYYY")}
                                                        </span>
                                                        <Tag color={dispatch.status === "PUBLISHED" ? "green" : "default"} className="!m-0 !text-[10px]">
                                                            {dispatch.status === "PUBLISHED" ? "Đang công khai" : "Bản nháp"}
                                                        </Tag>
                                                    </div>
                                                    <div className="text-xs font-semibold leading-5 text-slate-800">{dispatch.title}</div>
                                                </div>
                                                <Button
                                                    size="small"
                                                    type="text"
                                                    danger
                                                    icon={<X size={14} />}
                                                    onClick={() =>
                                                        setSelectedDispatchIds((prev) => prev.filter((id) => id !== dispatch.id))
                                                    }
                                                    title="Bỏ liên kết công văn"
                                                />
                                            </div>
                                            {(dispatch.files?.length ?? 0) > 0 ? (
                                                <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-2.5">
                                                    {dispatch.files.map((file) => (
                                                        <Button
                                                            key={file.uuid}
                                                            size="small"
                                                            icon={<Download size={12} />}
                                                            onClick={() => void downloadDoc(file)}
                                                            className="!max-w-full"
                                                        >
                                                            <span className="max-w-[260px] truncate">{file.fileName}</span>
                                                        </Button>
                                                    ))}
                                                </div>
                                            ) : (
                                                <div className="mt-2 text-[11px] text-slate-400">
                                                    Công văn này chưa có tệp đính kèm.
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ) : null}
                    </div>

                    <div className="border-t border-slate-200/80 pt-4">
                        <div className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-slate-800">
                            <FileText size={16} className="text-red-700" />
                            <span>Văn bản đính kèm bổ sung riêng cho chương trình (tùy chọn)</span>
                        </div>
                        <p className="mb-3 text-xs text-slate-500">
                            Tải thêm Thư ngỏ, Kế hoạch hoặc tài liệu riêng ngoài danh sách Công văn hỗ trợ (PDF, Word, Excel, ảnh scan).
                        </p>
                        {editing && (loadingDocs || existingDocs.length > 0) ? (
                            <div className="mb-3 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                                <div className="text-xs font-medium text-slate-600">
                                    {loadingDocs ? "Đang tải danh sách văn bản..." : `Tệp đính kèm riêng (${existingDocs.length})`}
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
                                            message='Có thể cấu hình nhiều tài khoản ngân hàng / kho bạc kèm mã QR riêng cho từng tài khoản.'
                                            description="Đồng bộ trực tiếp với mục Hệ thống → Thông tin hệ thống."
                                        />
                                        <PoorFundAccountsEditor
                                            accounts={fundAccounts}
                                            onChange={setFundAccounts}
                                            compact
                                        />
                                        <Button type="primary" block loading={fundSaving} onClick={() => void savePoorFundConfig()}>
                                            Lưu danh sách tài khoản Quỹ &ldquo;Vì người nghèo&rdquo;
                                        </Button>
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
