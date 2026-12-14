"use client";

import canThoBoundaryGeoJson from "@/components/poverty/command-dashboard/data/cantho.json";
import { endpoints } from "@/lib/endpoints";
import { publicApiGet } from "@/lib/public-api";
import {
    resolveTargetCoverImage,
    TARGET_STATUS_COLORS,
    TARGET_STATUS_LABELS
} from "@/lib/social-assistance-target-import";
import { getSocialAssistanceCategoryLabel } from "@/lib/social-assistance-utils";
import type {
    PublicConfirmedPledge,
    PublicMaskedBeneficiary,
    SocialAssistanceDispatch,
    SocialAssistanceProgram,
    SocialAssistanceProgramDocument,
    SocialAssistanceProgramNews,
    SocialAssistanceProgramTarget,
    SocialAssistancePublicMapItem
} from "@/types/social-assistance";
import { Alert, Breadcrumb, Button, Empty, Image, Progress, Result, Spin, Table, Tabs, Tag } from "antd";
import type { FeatureCollection, Geometry } from "geojson";
import dayjs from "dayjs";
import {
    ArrowLeft,
    ArrowRight,
    Banknote,
    Building2,
    Calendar,
    Camera,
    Download,
    Eye,
    FileText,
    HandHeart,
    MapPin,
    Newspaper,
    Paperclip,
    Pin,
    Star,
    Target,
    User,
    UsersRound
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { PublicDispatchPreviewTarget } from "./PublicDispatchPdfPreviewModal";
import { PublicAssistanceLayout } from "./SocialAssistanceLayout";

const PublicResultsMap = dynamic(() => import("./PublicResultsLeafletMap"), { ssr: false });
const PublicDispatchPdfPreviewModal = dynamic(() => import("./PublicDispatchPdfPreviewModal"), { ssr: false });
const PublicProgramNewsDetailModal = dynamic(() => import("./PublicProgramNewsDetailModal"), { ssr: false });

const isPreviewableDispatchFile = (file?: Pick<SocialAssistanceProgramDocument, "fileName" | "mimeType"> | null): boolean => {
    if (!file) return false;
    const mime = (file.mimeType ?? "").toLowerCase();
    if (mime.includes("pdf") || mime.startsWith("image/")) return true;
    return /\.(pdf|png|jpe?g|webp|gif)$/i.test(file.fileName);
};

const formatDispatchFileSize = (bytes?: number | null): string => {
    if (!bytes || bytes <= 0) return "";
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
};
type WardProperties = { adcode?: number; name?: string; parent?: { adcode?: number } };
const FULL_CANTHO_BOUNDARIES = canThoBoundaryGeoJson as FeatureCollection<Geometry, WardProperties>;

export default function PublicProgramDetailPage({
    slug,
    programId
}: {
    slug: string;
    programId: string;
}) {
    const [program, setProgram] = useState<SocialAssistanceProgram | null>(null);
    const [documents, setDocuments] = useState<SocialAssistanceProgramDocument[]>([]);
    const [linkedDispatches, setLinkedDispatches] = useState<SocialAssistanceDispatch[]>([]);
    const [programNews, setProgramNews] = useState<SocialAssistanceProgramNews[]>([]);
    const [selectedNews, setSelectedNews] = useState<SocialAssistanceProgramNews | null>(null);
    const [beneficiaries, setBeneficiaries] = useState<PublicMaskedBeneficiary[]>([]);
    const [targets, setTargets] = useState<SocialAssistanceProgramTarget[]>([]);
    const [mapItems, setMapItems] = useState<SocialAssistancePublicMapItem[]>([]);
    const [loadedKey, setLoadedKey] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [focusedTargetId, setFocusedTargetId] = useState<string | null>(null);
    const [openingDispatchFileId, setOpeningDispatchFileId] = useState<string | null>(null);
    const [previewDispatchFile, setPreviewDispatchFile] = useState<PublicDispatchPreviewTarget | null>(null);

    const requestKey = `${slug}:${programId}`;
    const loading = loadedKey !== requestKey;
    const basePath = `/an-sinh/${encodeURIComponent(slug)}`;

    useEffect(() => {
        let active = true;
        void Promise.allSettled([
            publicApiGet<{ items: SocialAssistanceProgram[] }>(endpoints.socialAssistance.publicPrograms(slug)),
            publicApiGet<{ items?: SocialAssistanceProgramDocument[] }>(
                endpoints.socialAssistance.publicProgramDocuments(slug, programId)
            ),
            publicApiGet<{ items?: SocialAssistanceDispatch[] }>(
                endpoints.socialAssistance.publicDispatches(slug, { programId })
            ),
            publicApiGet<{ items?: SocialAssistanceProgramNews[] }>(
                endpoints.socialAssistance.publicProgramNews(slug, { programId })
            ),
            publicApiGet<{ items?: PublicMaskedBeneficiary[] }>(
                endpoints.socialAssistance.publicProgramBeneficiaries(slug, programId)
            ),
            publicApiGet<{ items?: SocialAssistanceProgramTarget[] }>(
                endpoints.socialAssistance.publicTargets(slug, { programId })
            ),
            publicApiGet<{ items?: SocialAssistancePublicMapItem[] }>(endpoints.socialAssistance.publicMap(slug))
        ]).then(([programsRes, docsRes, dispatchesRes, newsRes, benefRes, targetsRes, mapRes]) => {
            if (!active) return;
            let matchedProgram: SocialAssistanceProgram | null = null;
            if (programsRes.status === "fulfilled") {
                matchedProgram = (programsRes.value.items ?? []).find((item) => item.id === programId) ?? null;
                setProgram(matchedProgram);
                setError(null);
            } else {
                setProgram(null);
                setError("Không thể tải thông tin chương trình vận động.");
            }
            setDocuments(docsRes.status === "fulfilled" ? (docsRes.value.items ?? []) : []);
            if (dispatchesRes.status === "fulfilled") {
                setLinkedDispatches(dispatchesRes.value.items ?? []);
            } else {
                setLinkedDispatches(matchedProgram?.linkedDispatches ?? []);
            }
            setProgramNews(newsRes.status === "fulfilled" ? (newsRes.value.items ?? []) : []);
            setBeneficiaries(benefRes.status === "fulfilled" ? (benefRes.value.items ?? []) : []);
            setTargets(targetsRes.status === "fulfilled" ? (targetsRes.value.items ?? []) : []);
            setMapItems(
                mapRes.status === "fulfilled"
                    ? (mapRes.value.items ?? []).filter((item) => item.programId === programId)
                    : []
            );
            setLoadedKey(requestKey);
        });
        return () => { active = false; };
    }, [programId, requestKey, slug]);

    const openPublicDocument = async (fileId: string) => {
        try {
            const response = await publicApiGet<{ downloadUrl?: string }>(
                endpoints.socialAssistance.publicProgramDocumentDownload(slug, programId, fileId)
            );
            if (response.downloadUrl) {
                window.open(response.downloadUrl, "_blank", "noopener,noreferrer");
            }
        } catch {
            // ignore silently
        }
    };

    const openDispatchFile = async (dispatchId: string, fileId: string) => {
        setOpeningDispatchFileId(fileId);
        try {
            const response = await publicApiGet<{ downloadUrl?: string }>(
                endpoints.socialAssistance.publicDispatchFileDownload(slug, dispatchId, fileId)
            );
            if (response.downloadUrl) {
                window.open(response.downloadUrl, "_blank", "noopener,noreferrer");
            }
        } catch {
            // ignore silently
        } finally {
            setOpeningDispatchFileId(null);
        }
    };

    const totalEstimatedBudget = useMemo(
        () =>
            program?.targetEstimatedBudget ??
            targets.reduce((sum, item) => sum + (item.estimatedBudget ?? 0), 0),
        [program?.targetEstimatedBudget, targets]
    );

    const confirmedPledges: PublicConfirmedPledge[] = useMemo(
        () => program?.confirmedPledges ?? [],
        [program?.confirmedPledges]
    );

    const totalRaisedAmount = useMemo(
        () => program?.confirmedPledgeAmount ?? 0,
        [program?.confirmedPledgeAmount]
    );

    const fundraisingPercent =
        totalEstimatedBudget > 0
            ? Math.min(100, Math.round((totalRaisedAmount / totalEstimatedBudget) * 100))
            : null;

    return (
        <PublicAssistanceLayout
            slug={slug}
            title={program?.title ?? "Chi tiết chương trình vận động"}
            hidePageHeader
        >
            <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Breadcrumb
                        items={[
                            { title: <Link href={basePath}>Trang chủ</Link> },
                            { title: <Link href={`${basePath}/chuong-trinh`}>Chương trình vận động</Link> },
                            { title: program?.title ?? "Chi tiết" }
                        ]}
                    />
                    <Link
                        href={`${basePath}/chuong-trinh`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold !text-slate-700 transition hover:border-orange-200 hover:!text-[#b93815]"
                    >
                        <ArrowLeft size={14} />
                        <span>Danh sách chương trình</span>
                    </Link>
                </div>

                {error ? <Alert type="error" showIcon message={error} className="!rounded-xl" /> : null}

                <Spin spinning={loading}>
                    {!loading && !program ? (
                        <section className="rounded-2xl border border-slate-200 bg-white p-8">
                            <Result
                                status="404"
                                title="Không tìm thấy chương trình vận động"
                                subTitle="Chương trình này có thể đã kết thúc hoặc chưa được công khai."
                                extra={
                                    <Link href={`${basePath}/chuong-trinh`}>
                                        <Button type="primary">Quay về danh sách chương trình</Button>
                                    </Link>
                                }
                            />
                        </section>
                    ) : program ? (
                        <div className="space-y-6">
                            {/* Program Hero Summary Card */}
                            <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
                                <div className="h-1.5 w-full bg-gradient-to-r from-[#991b1b] via-[#c2410c] to-[#d97706]" aria-hidden="true" />
                                <div className="p-6 sm:p-7">
                                    <div className="flex flex-wrap items-start justify-between gap-4">
                                        <div className="max-w-3xl space-y-3">
                                            <div className="flex flex-wrap items-center gap-2">
                                                {program.isFeatured ? (
                                                    <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#b93815] to-[#d97706] px-3 py-0.5 text-xs font-bold text-white shadow-xs">
                                                        <Star size={12} className="fill-amber-200 text-amber-200" />
                                                        Chương trình nổi bật
                                                    </span>
                                                ) : null}
                                                <Tag color="cyan" className="!m-0 !rounded-full !px-3 !py-0.5 !font-semibold">
                                                    {getSocialAssistanceCategoryLabel(program.category)}
                                                </Tag>
                                                <Tag color="green" className="!m-0 !rounded-full !px-3 !py-0.5 !font-semibold">
                                                    Đang vận động
                                                </Tag>
                                                <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                                                    <Calendar size={13} />
                                                    {dayjs(program.startDate).format("DD/MM/YYYY")} – {dayjs(program.endDate).format("DD/MM/YYYY")}
                                                </span>
                                            </div>
                                            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl lg:text-3xl">
                                                {program.title}
                                            </h1>
                                            <p className="whitespace-pre-wrap text-sm leading-7 text-slate-600 sm:text-[15px]">
                                                {program.publicDescription}
                                            </p>
                                        </div>

                                        <div className="flex shrink-0 flex-wrap gap-2.5">
                                            <Link
                                                href={`${basePath}/ung-ho?programId=${encodeURIComponent(program.id)}`}
                                                className="inline-flex items-center gap-2 rounded-xl !bg-[#c81e1e] px-5 py-3 text-sm font-bold !text-white shadow-md shadow-red-900/15 transition hover:!bg-[#a61818]"
                                            >
                                                <HandHeart size={16} />
                                                <span>Đăng ký ủng hộ chương trình này</span>
                                            </Link>
                                        </div>
                                    </div>

                                    <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                                            <span className="text-xs text-slate-500">Đối tượng cần hỗ trợ</span>
                                            <p className="mt-1 text-lg font-extrabold text-[#b93815]">{targets.length} điểm / đối tượng</p>
                                        </div>
                                        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                                            <span className="text-xs text-slate-500">Tổng nhu cầu kinh phí</span>
                                            <p className="mt-1 text-lg font-extrabold text-[#b91c1c]">
                                                {totalEstimatedBudget > 0 ? `${totalEstimatedBudget.toLocaleString("vi-VN")} đ` : "Theo thực tế"}
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                                            <span className="text-xs text-slate-500">Kinh phí đã vận động / tiếp nhận</span>
                                            <p className="mt-1 text-lg font-extrabold text-emerald-700">
                                                {totalRaisedAmount.toLocaleString("vi-VN")} đ
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                                            <span className="text-xs text-slate-500">Lượt ủng hộ đã tiếp nhận</span>
                                            <p className="mt-1 text-lg font-extrabold text-slate-900">
                                                {confirmedPledges.length.toLocaleString("vi-VN")} đơn vị / cá nhân
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </section>

                            {/* Detail Tabs */}
                            <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
                                <Tabs
                                    defaultActiveKey={targets.length > 0 ? "targets" : "overview"}
                                    items={[
                                        {
                                            key: "targets",
                                            label: `Đối tượng cần hỗ trợ & Bản đồ (${targets.length})`,
                                            children: (
                                                <div className="space-y-5 py-2">
                                                    {targets.length > 0 ? (
                                                        <>
                                                            <div className="overflow-hidden rounded-xl border border-slate-200">
                                                                <PublicResultsMap
                                                                    features={FULL_CANTHO_BOUNDARIES}
                                                                    items={mapItems}
                                                                    targets={targets}
                                                                    focusedTargetId={focusedTargetId}
                                                                    publicSlug={slug}
                                                                    onFocusTarget={(target) => setFocusedTargetId(target.id)}
                                                                    heightClassName="h-[380px] sm:h-[440px]"
                                                                />
                                                            </div>
                                                            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                                                                {targets.map((target) => (
                                                                    <article
                                                                        key={target.id}
                                                                        onClick={() => setFocusedTargetId(target.id)}
                                                                        className={`flex cursor-pointer flex-col overflow-hidden rounded-xl border bg-white transition hover:border-orange-300 hover:shadow-sm ${
                                                                            focusedTargetId === target.id
                                                                                ? "border-[#b93815] ring-1 ring-orange-200"
                                                                                : "border-slate-200"
                                                                        }`}
                                                                    >
                                                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                                                        <img
                                                                            src={resolveTargetCoverImage(target)}
                                                                            alt={target.name}
                                                                            className="h-36 w-full object-cover"
                                                                        />
                                                                        <div className="flex flex-1 flex-col p-3.5">
                                                                            <div className="flex flex-wrap gap-1">
                                                                                <Tag color="cyan" className="!m-0 text-[11px]">{target.targetType}</Tag>
                                                                                <Tag color={TARGET_STATUS_COLORS[target.status]} className="!m-0 text-[11px]">
                                                                                    {TARGET_STATUS_LABELS[target.status]}
                                                                                </Tag>
                                                                            </div>
                                                                            <h3 className="mt-2 line-clamp-2 text-sm font-bold text-slate-900">
                                                                                {target.name}
                                                                            </h3>
                                                                            <p className="mt-1 line-clamp-1 text-xs text-slate-500">
                                                                                <MapPin size={11} className="mr-1 inline text-red-600" />
                                                                                {[target.wardName, target.address].filter(Boolean).join(" · ") || "TP. Cần Thơ"}
                                                                            </p>
                                                                            <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                                                                                <span className="text-xs font-bold text-[#b91c1c]">
                                                                                    {target.estimatedBudget
                                                                                        ? `${target.estimatedBudget.toLocaleString("vi-VN")} đ`
                                                                                        : target.quantityLabel || ""}
                                                                                </span>
                                                                                <span className="text-xs font-semibold text-[#b93815]">
                                                                                    Xem trên bản đồ ↑
                                                                                </span>
                                                                            </div>
                                                                        </div>
                                                                    </article>
                                                                ))}
                                                            </div>
                                                        </>
                                                    ) : (
                                                        <Empty description="Chương trình này chưa có danh sách đối tượng chi tiết" />
                                                    )}
                                                </div>
                                            )
                                        },
                                        {
                                            key: "news",
                                            label: `Tin tức & Hình ảnh triển khai (${programNews.length})`,
                                            children: (
                                                <div className="space-y-4 py-2">
                                                    {programNews.length > 0 ? (
                                                        <div className="space-y-4">
                                                            {programNews.map((news) => {
                                                                const validPhotos = (news.photos ?? []).filter((p) => Boolean(p.previewUrl));
                                                                return (
                                                                    <article
                                                                        key={news.id}
                                                                        className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs transition hover:border-orange-200 hover:shadow-sm"
                                                                    >
                                                                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                                                            <div className="min-w-0 flex-1 space-y-2">
                                                                                <div className="flex flex-wrap items-center gap-2">
                                                                                    {news.isPinned ? (
                                                                                        <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#b93815] to-[#d97706] px-2.5 py-0.5 text-[11px] font-bold text-white">
                                                                                            <Pin size={10} />
                                                                                            Nổi bật
                                                                                        </span>
                                                                                    ) : null}
                                                                                    <span className="inline-flex items-center gap-1 rounded-md bg-orange-50 px-2.5 py-0.5 text-xs font-semibold text-[#b93815] ring-1 ring-orange-200/70">
                                                                                        <Calendar size={12} />
                                                                                        {dayjs(news.publishedDate).format("DD/MM/YYYY")}
                                                                                    </span>
                                                                                    {news.locationText ? (
                                                                                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                                                                                            <MapPin size={12} className="text-red-600" />
                                                                                            {news.locationText}
                                                                                        </span>
                                                                                    ) : null}
                                                                                    {validPhotos.length > 0 ? (
                                                                                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                                                                                            <Camera size={11} />
                                                                                            {validPhotos.length} hình ảnh
                                                                                        </span>
                                                                                    ) : null}
                                                                                </div>
                                                                                <h3 className="m-0 text-base font-bold text-slate-900 sm:text-lg">
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={() => setSelectedNews(news)}
                                                                                        className="cursor-pointer bg-transparent p-0 text-left transition-colors hover:text-[#b93815]"
                                                                                    >
                                                                                        {news.title}
                                                                                    </button>
                                                                                </h3>
                                                                                {news.summary ? (
                                                                                    <p className="m-0 text-sm font-medium text-slate-700">
                                                                                        {news.summary}
                                                                                    </p>
                                                                                ) : null}
                                                                                <p className="m-0 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                                                                                    {news.content}
                                                                                </p>
                                                                            </div>
                                                                            <Button
                                                                                size="small"
                                                                                icon={<Newspaper size={13} />}
                                                                                onClick={() => setSelectedNews(news)}
                                                                                className="shrink-0 self-start !rounded-lg !border-orange-200 !text-[#b93815] hover:!border-[#b93815]"
                                                                            >
                                                                                Đọc chi tiết
                                                                            </Button>
                                                                        </div>

                                                                        {validPhotos.length > 0 ? (
                                                                            <div className="mt-4 border-t border-slate-100 pt-3.5">
                                                                                <Image.PreviewGroup>
                                                                                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-5">
                                                                                        {validPhotos.slice(0, 5).map((photo) => (
                                                                                            <div
                                                                                                key={photo.uuid}
                                                                                                className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                                                                                            >
                                                                                                <Image
                                                                                                    src={photo.previewUrl!}
                                                                                                    alt={photo.fileName}
                                                                                                    width="100%"
                                                                                                    height={112}
                                                                                                    className="!h-[112px] !w-full object-cover"
                                                                                                />
                                                                                            </div>
                                                                                        ))}
                                                                                    </div>
                                                                                </Image.PreviewGroup>
                                                                                {validPhotos.length > 5 ? (
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={() => setSelectedNews(news)}
                                                                                        className="mt-2 cursor-pointer bg-transparent p-0 text-xs font-semibold text-[#b93815] hover:underline"
                                                                                    >
                                                                                        Xem toàn bộ {validPhotos.length} hình ảnh →
                                                                                    </button>
                                                                                ) : null}
                                                                            </div>
                                                                        ) : null}
                                                                    </article>
                                                                );
                                                            })}
                                                        </div>
                                                    ) : (
                                                        <Empty description="Chương trình này chưa có tin tức & hình ảnh triển khai nào được đăng tải" />
                                                    )}
                                                </div>
                                            )
                                        },
                                        {
                                            key: "overview",
                                            label: `Tiêu chí & Công văn đính kèm (${linkedDispatches.length + documents.length})`,
                                            children: (
                                                <div className="space-y-5 py-2">
                                                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                                                        <h3 className="text-sm font-bold text-slate-900">Đối tượng thụ hưởng &amp; tiêu chí tiếp nhận</h3>
                                                        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                                                            {program.eligibilitySummary}
                                                        </p>
                                                    </div>

                                                    <div className="rounded-xl border border-slate-200 p-4">
                                                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                                            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                                                                <FileText size={16} className="text-[#b93815]" />
                                                                <span>Công văn hỗ trợ liên kết ({linkedDispatches.length})</span>
                                                            </div>
                                                            <Link
                                                                href={`${basePath}/phan-bo`}
                                                                className="inline-flex items-center gap-1 text-xs font-semibold !text-[#b93815] hover:underline"
                                                            >
                                                                <span>Xem tất cả công văn</span>
                                                                <ArrowRight size={13} />
                                                            </Link>
                                                        </div>

                                                        {linkedDispatches.length > 0 ? (
                                                            <div className="space-y-3">
                                                                {linkedDispatches.map((dispatch) => {
                                                                    const firstPreviewable = dispatch.files?.find((file) =>
                                                                        isPreviewableDispatchFile(file)
                                                                    );
                                                                    return (
                                                                        <article
                                                                            key={dispatch.id}
                                                                            className="rounded-xl border border-orange-200/80 bg-orange-50/30 p-4"
                                                                        >
                                                                            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
                                                                                <div className="min-w-0 flex-1 space-y-1.5">
                                                                                    <div className="flex flex-wrap items-center gap-2">
                                                                                        <span className="inline-flex items-center gap-1 rounded-md bg-orange-100/90 px-2.5 py-0.5 text-xs font-bold text-[#b93815] ring-1 ring-orange-200">
                                                                                            <FileText size={12} />
                                                                                            Số: {dispatch.documentNumber}
                                                                                        </span>
                                                                                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                                                                                            <Calendar size={12} />
                                                                                            Ban hành: {dayjs(dispatch.documentDate).format("DD/MM/YYYY")}
                                                                                        </span>
                                                                                    </div>
                                                                                    <h4 className="text-sm font-bold text-slate-900 sm:text-base">
                                                                                        {dispatch.title}
                                                                                    </h4>
                                                                                    {dispatch.content ? (
                                                                                        <p className="whitespace-pre-wrap text-xs leading-6 text-slate-600 sm:text-sm">
                                                                                            {dispatch.content}
                                                                                        </p>
                                                                                    ) : null}
                                                                                </div>
                                                                                {firstPreviewable ? (
                                                                                    <Button
                                                                                        size="small"
                                                                                        type="primary"
                                                                                        icon={<Eye size={14} />}
                                                                                        onClick={() =>
                                                                                            setPreviewDispatchFile({
                                                                                                dispatch,
                                                                                                file: firstPreviewable
                                                                                            })
                                                                                        }
                                                                                        className="shrink-0 self-start !rounded-lg !border-[#b93815] !bg-[#b93815] font-semibold hover:!bg-[#93290e]"
                                                                                    >
                                                                                        Xem trước PDF
                                                                                    </Button>
                                                                                ) : null}
                                                                            </div>

                                                                            {dispatch.files?.length ? (
                                                                                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-orange-100 pt-3">
                                                                                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                                                                                        <Paperclip size={12} />
                                                                                        Tệp văn bản:
                                                                                    </span>
                                                                                    {dispatch.files.map((file) => {
                                                                                        const canPreview = isPreviewableDispatchFile(file);
                                                                                        const sizeLabel = formatDispatchFileSize(file.fileSize);
                                                                                        return (
                                                                                            <div
                                                                                                key={file.uuid}
                                                                                                className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5 rounded-lg border border-orange-200/70 bg-white px-2.5 py-1.5"
                                                                                            >
                                                                                                <span
                                                                                                    className="max-w-[200px] truncate text-xs font-medium text-slate-800 sm:max-w-[280px]"
                                                                                                    title={file.fileName}
                                                                                                >
                                                                                                    {file.fileName}
                                                                                                </span>
                                                                                                {sizeLabel ? (
                                                                                                    <span className="text-[11px] text-slate-400">
                                                                                                        ({sizeLabel})
                                                                                                    </span>
                                                                                                ) : null}
                                                                                                <div className="flex items-center gap-1">
                                                                                                    {canPreview ? (
                                                                                                        <Button
                                                                                                            size="small"
                                                                                                            type="primary"
                                                                                                            ghost
                                                                                                            icon={<Eye size={12} />}
                                                                                                            onClick={() =>
                                                                                                                setPreviewDispatchFile({
                                                                                                                    dispatch,
                                                                                                                    file
                                                                                                                })
                                                                                                            }
                                                                                                            className="!h-7 !rounded-md !border-[#b93815] !text-[#b93815]"
                                                                                                        >
                                                                                                            Xem
                                                                                                        </Button>
                                                                                                    ) : null}
                                                                                                    <Button
                                                                                                        size="small"
                                                                                                        loading={openingDispatchFileId === file.uuid}
                                                                                                        icon={<Download size={12} />}
                                                                                                        onClick={() =>
                                                                                                            void openDispatchFile(dispatch.id, file.uuid)
                                                                                                        }
                                                                                                        className="!h-7 !rounded-md"
                                                                                                    >
                                                                                                        Tải về
                                                                                                    </Button>
                                                                                                </div>
                                                                                            </div>
                                                                                        );
                                                                                    })}
                                                                                </div>
                                                                            ) : null}
                                                                        </article>
                                                                    );
                                                                })}
                                                            </div>
                                                        ) : (
                                                            <p className="text-xs text-slate-500">
                                                                Chưa có công văn hỗ trợ nào liên kết với chương trình này.
                                                            </p>
                                                        )}

                                                        {documents.length > 0 ? (
                                                            <div className="mt-4 border-t border-slate-200 pt-4">
                                                                <div className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-600">
                                                                    <Paperclip size={13} className="text-slate-500" />
                                                                    <span>Văn bản đính kèm bổ sung ({documents.length})</span>
                                                                </div>
                                                                <div className="space-y-2">
                                                                    {documents.map((doc) => (
                                                                        <div
                                                                            key={doc.uuid}
                                                                            className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-sm"
                                                                        >
                                                                            <span className="truncate font-medium text-slate-800">{doc.fileName}</span>
                                                                            <Button
                                                                                size="small"
                                                                                type="primary"
                                                                                ghost
                                                                                icon={<Download size={14} />}
                                                                                onClick={() => void openPublicDocument(doc.uuid)}
                                                                            >
                                                                                Xem / Tải
                                                                            </Button>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        ) : null}
                                                    </div>
                                                </div>
                                            )
                                        },
                                        {
                                            key: "beneficiaries",
                                            label: `Danh sách thụ hưởng (${beneficiaries.length})`,
                                            children: (
                                                <div className="space-y-3 py-2">
                                                    <p className="text-xs text-slate-500">
                                                        Danh sách công khai đã ẩn thông tin định danh cá nhân (CCCD, số điện thoại, địa chỉ chi tiết) theo chính sách bảo mật.
                                                    </p>
                                                    <Table
                                                        rowKey="id"
                                                        size="small"
                                                        dataSource={beneficiaries}
                                                        pagination={{ pageSize: 10, hideOnSinglePage: true }}
                                                        locale={{ emptyText: <Empty description="Chưa có danh sách thụ hưởng công khai" /> }}
                                                        columns={[
                                                            { title: "STT", width: 64, align: "center", render: (_v, _r, idx) => idx + 1 },
                                                            { title: "Họ và tên", dataIndex: "fullName", key: "fullName" },
                                                            { title: "Xã / Phường", dataIndex: "wardName", key: "wardName", render: (v?: string | null) => v || "—" },
                                                            { title: "Ấp / Khu vực", dataIndex: "areaName", key: "areaName", render: (v?: string | null) => v || "—" },
                                                            { title: "Nội dung hỗ trợ", dataIndex: "supportItemName", key: "supportItemName", render: (v?: string | null) => v || "—" }
                                                        ]}
                                                    />
                                                </div>
                                            )
                                        },
                                        {
                                            key: "results",
                                            label: `Tiến độ vận động & Công khai ủng hộ (${confirmedPledges.length})`,
                                            children: (
                                                <div className="space-y-5 py-3">
                                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                                        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                                                            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                                                                <span>Tổng nhu cầu kinh phí</span>
                                                                <Target size={16} className="text-[#b91c1c]" />
                                                            </div>
                                                            <p className="mt-2 text-2xl font-bold text-[#b91c1c]">
                                                                {totalEstimatedBudget > 0
                                                                    ? `${totalEstimatedBudget.toLocaleString("vi-VN")} đ`
                                                                    : "Theo thực tế"}
                                                            </p>
                                                        </div>
                                                        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                                                            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                                                                <span>Ủng hộ đã tiếp nhận</span>
                                                                <Banknote size={16} className="text-emerald-700" />
                                                            </div>
                                                            <p className="mt-2 text-2xl font-bold text-emerald-700">
                                                                {totalRaisedAmount.toLocaleString("vi-VN")} đ
                                                            </p>
                                                            {fundraisingPercent !== null ? (
                                                                <Progress
                                                                    percent={fundraisingPercent}
                                                                    strokeColor={
                                                                        fundraisingPercent >= 100
                                                                            ? "#10b981"
                                                                            : fundraisingPercent >= 60
                                                                                ? "#0f766e"
                                                                                : fundraisingPercent >= 25
                                                                                    ? "#f59e0b"
                                                                                    : fundraisingPercent > 0
                                                                                        ? "#f97316"
                                                                                        : "#cbd5e1"
                                                                    }
                                                                    size="small"
                                                                    className="!mb-0 !mt-1.5"
                                                                />
                                                            ) : null}
                                                        </div>
                                                        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                                                            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                                                                <span>Đơn vị / Cá nhân đã ủng hộ</span>
                                                                <UsersRound size={16} className="text-[#b93815]" />
                                                            </div>
                                                            <p className="mt-2 text-2xl font-bold text-[#b93815]">
                                                                {confirmedPledges.length.toLocaleString("vi-VN")} lượt
                                                            </p>
                                                        </div>
                                                    </div>

                                                    <div className="space-y-2.5">
                                                        <div>
                                                            <h3 className="text-sm font-bold text-slate-900">
                                                                Danh sách công khai tổ chức, cá nhân đã tiếp nhận ủng hộ
                                                            </h3>
                                                            <p className="text-xs text-slate-500">
                                                                Chỉ công khai các khoản ủng hộ đã được Ủy ban MTTQ Việt Nam TP. Cần Thơ xác nhận tiếp nhận / đối soát (đã ẩn SĐT, email, địa chỉ cá nhân).
                                                            </p>
                                                        </div>
                                                        <Table
                                                            rowKey="id"
                                                            size="small"
                                                            dataSource={confirmedPledges}
                                                            pagination={{ pageSize: 10, hideOnSinglePage: true }}
                                                            locale={{
                                                                emptyText: (
                                                                    <Empty description="Chưa có lượt ủng hộ nào được xác nhận tiếp nhận cho chương trình này" />
                                                                )
                                                            }}
                                                            columns={[
                                                                { title: "STT", width: 60, align: "center", render: (_v, _r, idx) => idx + 1 },
                                                                {
                                                                    title: "Nhà tài trợ / Đơn vị ủng hộ",
                                                                    dataIndex: "donorName",
                                                                    key: "donorName",
                                                                    render: (name: string, row: PublicConfirmedPledge) => (
                                                                        <div className="flex items-center gap-2">
                                                                            <span className="font-semibold text-slate-900">{name}</span>
                                                                            <Tag
                                                                                color={row.donorType === "ORGANIZATION" ? "geekblue" : "purple"}
                                                                                className="!m-0 inline-flex items-center gap-1 !text-[11px]"
                                                                            >
                                                                                {row.donorType === "ORGANIZATION" ? <Building2 size={11} /> : <User size={11} />}
                                                                                <span>{row.donorType === "ORGANIZATION" ? "Tổ chức" : "Cá nhân"}</span>
                                                                            </Tag>
                                                                        </div>
                                                                    )
                                                                },
                                                                {
                                                                    title: "Hình thức",
                                                                    dataIndex: "pledgeType",
                                                                    key: "pledgeType",
                                                                    width: 120,
                                                                    render: (type: string) => (
                                                                        <Tag color={type === "CASH" ? "green" : "gold"}>
                                                                            {type === "CASH" ? "Tiền mặt" : "Hiện vật"}
                                                                        </Tag>
                                                                    )
                                                                },
                                                                {
                                                                    title: "Số tiền / Hiện vật tiếp nhận",
                                                                    key: "value",
                                                                    render: (_v, row: PublicConfirmedPledge) =>
                                                                        row.pledgeType === "CASH" && row.amount != null ? (
                                                                            <span className="font-mono font-bold text-emerald-700">
                                                                                {row.amount.toLocaleString("vi-VN")} đ
                                                                            </span>
                                                                        ) : (
                                                                            <span className="text-slate-700">{row.itemDescription || "—"}</span>
                                                                        )
                                                                },
                                                                {
                                                                    title: "Ngày tiếp nhận",
                                                                    dataIndex: "receivedAt",
                                                                    key: "receivedAt",
                                                                    width: 140,
                                                                    render: (value: string | null) =>
                                                                        value ? dayjs(value).format("DD/MM/YYYY") : "—"
                                                                },
                                                                {
                                                                    title: "Trạng thái",
                                                                    dataIndex: "status",
                                                                    key: "status",
                                                                    width: 130,
                                                                    render: (status: string) => (
                                                                        <Tag color={status === "RECONCILED" ? "cyan" : "green"}>
                                                                            {status === "RECONCILED" ? "Đã đối soát" : "Đã tiếp nhận"}
                                                                        </Tag>
                                                                    )
                                                                }
                                                            ]}
                                                        />
                                                    </div>
                                                </div>
                                            )
                                        }
                                    ]}
                                />
                            </section>
                        </div>
                    ) : null}
                </Spin>
            </div>

            {previewDispatchFile ? (
                <PublicDispatchPdfPreviewModal
                    slug={slug}
                    target={previewDispatchFile}
                    onClose={() => setPreviewDispatchFile(null)}
                    onSelectFile={(file) =>
                        setPreviewDispatchFile((prev) => (prev ? { ...prev, file } : null))
                    }
                />
            ) : null}

            {selectedNews ? (
                <PublicProgramNewsDetailModal
                    slug={slug}
                    news={selectedNews}
                    onClose={() => setSelectedNews(null)}
                    hideProgramLink
                />
            ) : null}
        </PublicAssistanceLayout>
    );
}
