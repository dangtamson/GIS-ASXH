"use client";

import canThoBoundaryGeoJson from "@/components/poverty/command-dashboard/data/cantho.json";
import { endpoints } from "@/lib/endpoints";
import { publicApiGet } from "@/lib/public-api";
import {
    TARGET_STATUS_COLORS,
    TARGET_STATUS_LABELS
} from "@/lib/social-assistance-target-import";
import {
    getPublicSocialAssistanceProgramSummary,
    getSocialAssistanceCategoryLabel
} from "@/lib/social-assistance-utils";
import type {
    PublicMaskedBeneficiary,
    SocialAssistanceProgram,
    SocialAssistanceProgramDocument,
    SocialAssistanceProgramTarget,
    SocialAssistancePublicMapItem
} from "@/types/social-assistance";
import { Alert, Breadcrumb, Button, Empty, Result, Spin, Table, Tabs, Tag } from "antd";
import type { FeatureCollection, Geometry } from "geojson";
import dayjs from "dayjs";
import {
    ArrowLeft,
    Banknote,
    Calendar,
    Download,
    FileText,
    HandCoins,
    HandHeart,
    ImageIcon,
    MapPin,
    UsersRound
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { PublicAssistanceLayout } from "./SocialAssistanceLayout";
import PublicTargetDetailModal from "./PublicTargetDetailModal";

const PublicResultsMap = dynamic(() => import("./PublicResultsLeafletMap"), { ssr: false });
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
    const [beneficiaries, setBeneficiaries] = useState<PublicMaskedBeneficiary[]>([]);
    const [targets, setTargets] = useState<SocialAssistanceProgramTarget[]>([]);
    const [mapItems, setMapItems] = useState<SocialAssistancePublicMapItem[]>([]);
    const [loadedKey, setLoadedKey] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [focusedTargetId, setFocusedTargetId] = useState<string | null>(null);
    const [detailTarget, setDetailTarget] = useState<SocialAssistanceProgramTarget | null>(null);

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
            publicApiGet<{ items?: PublicMaskedBeneficiary[] }>(
                endpoints.socialAssistance.publicProgramBeneficiaries(slug, programId)
            ),
            publicApiGet<{ items?: SocialAssistanceProgramTarget[] }>(
                endpoints.socialAssistance.publicTargets(slug, { programId })
            ),
            publicApiGet<{ items?: SocialAssistancePublicMapItem[] }>(endpoints.socialAssistance.publicMap(slug))
        ]).then(([programsRes, docsRes, benefRes, targetsRes, mapRes]) => {
            if (!active) return;
            if (programsRes.status === "fulfilled") {
                const matched = (programsRes.value.items ?? []).find((item) => item.id === programId) ?? null;
                setProgram(matched);
                setError(null);
            } else {
                setProgram(null);
                setError("Không thể tải thông tin chương trình vận động.");
            }
            setDocuments(docsRes.status === "fulfilled" ? (docsRes.value.items ?? []) : []);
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

    const summary = useMemo(
        () => getPublicSocialAssistanceProgramSummary(program ? [program] : [], mapItems),
        [mapItems, program]
    );

    const totalEstimatedBudget = useMemo(
        () => targets.reduce((sum, item) => sum + (item.estimatedBudget ?? 0), 0),
        [targets]
    );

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
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold !text-slate-700 transition hover:border-teal-200 hover:!text-[#0f5c6e]"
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
                                <div className="h-1.5 w-full bg-gradient-to-r from-[#0c3547] via-[#0f766e] to-[#d97706]" aria-hidden="true" />
                                <div className="p-6 sm:p-7">
                                    <div className="flex flex-wrap items-start justify-between gap-4">
                                        <div className="max-w-3xl space-y-3">
                                            <div className="flex flex-wrap items-center gap-2">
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
                                            <p className="mt-1 text-lg font-extrabold text-[#0f5c6e]">{targets.length} điểm / đối tượng</p>
                                        </div>
                                        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                                            <span className="text-xs text-slate-500">Tổng kinh phí dự kiến</span>
                                            <p className="mt-1 text-lg font-extrabold text-[#b91c1c]">
                                                {totalEstimatedBudget > 0 ? `${totalEstimatedBudget.toLocaleString("vi-VN")} đ` : "Theo thực tế"}
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                                            <span className="text-xs text-slate-500">Văn bản chính thức</span>
                                            <p className="mt-1 text-lg font-extrabold text-slate-900">{documents.length} tệp đính kèm</p>
                                        </div>
                                        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                                            <span className="text-xs text-slate-500">Lượt hỗ trợ đã ghi nhận</span>
                                            <p className="mt-1 text-lg font-extrabold text-teal-700">{summary.supportInstances.toLocaleString("vi-VN")} lượt</p>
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
                                                                    onFocusTarget={(target) => setFocusedTargetId(target.id)}
                                                                    onSelectTarget={(target) => setDetailTarget(target)}
                                                                    heightClassName="h-[380px] sm:h-[440px]"
                                                                />
                                                            </div>
                                                            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                                                                {targets.map((target) => (
                                                                    <article
                                                                        key={target.id}
                                                                        onClick={() => setFocusedTargetId(target.id)}
                                                                        className={`flex cursor-pointer flex-col overflow-hidden rounded-xl border bg-white transition hover:border-teal-300 hover:shadow-sm ${
                                                                            focusedTargetId === target.id
                                                                                ? "border-[#0f5c6e] ring-1 ring-teal-200"
                                                                                : "border-slate-200"
                                                                        }`}
                                                                    >
                                                                        {target.coverImageUrl ? (
                                                                            // eslint-disable-next-line @next/next/no-img-element
                                                                            <img
                                                                                src={target.coverImageUrl}
                                                                                alt={target.name}
                                                                                className="h-36 w-full object-cover"
                                                                            />
                                                                        ) : (
                                                                            <div className="grid h-36 place-items-center bg-slate-100 text-slate-400">
                                                                                <ImageIcon size={24} />
                                                                            </div>
                                                                        )}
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
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={(e) => {
                                                                                        e.stopPropagation();
                                                                                        setDetailTarget(target);
                                                                                    }}
                                                                                    className="text-xs font-semibold text-[#0f5c6e] hover:underline"
                                                                                >
                                                                                    Xem chi tiết →
                                                                                </button>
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
                                            key: "overview",
                                            label: `Tiêu chí & Văn bản đính kèm (${documents.length})`,
                                            children: (
                                                <div className="space-y-5 py-2">
                                                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                                                        <h3 className="text-sm font-bold text-slate-900">Đối tượng thụ hưởng &amp; tiêu chí tiếp nhận</h3>
                                                        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                                                            {program.eligibilitySummary}
                                                        </p>
                                                    </div>

                                                    <div className="rounded-xl border border-slate-200 p-4">
                                                        <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                                                            <FileText size={16} className="text-[#0f5c6e]" />
                                                            <span>Văn bản chính thức đính kèm (Thư ngỏ / Kế hoạch / Công văn)</span>
                                                        </div>
                                                        {documents.length > 0 ? (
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
                                                        ) : (
                                                            <p className="text-xs text-slate-500">Chưa có văn bản đính kèm cho chương trình này.</p>
                                                        )}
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
                                            label: "Kết quả công khai",
                                            children: (
                                                <div className="grid grid-cols-1 gap-4 py-3 sm:grid-cols-3">
                                                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                                                        <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                                                            <span>Lượt nhận hỗ trợ</span>
                                                            <UsersRound size={16} className="text-[#0f5c6e]" />
                                                        </div>
                                                        <p className="mt-2 text-2xl font-bold text-[#0f5c6e]">{summary.supportInstances.toLocaleString("vi-VN")}</p>
                                                    </div>
                                                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                                                        <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                                                            <span>Tiền mặt đã trao</span>
                                                            <Banknote size={16} className="text-teal-700" />
                                                        </div>
                                                        <p className="mt-2 text-2xl font-bold text-teal-700">{summary.deliveredCashAmount.toLocaleString("vi-VN")} đ</p>
                                                    </div>
                                                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                                                        <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                                                            <span>Lượt trao hiện vật</span>
                                                            <HandCoins size={16} className="text-amber-700" />
                                                        </div>
                                                        <p className="mt-2 text-2xl font-bold text-amber-700">{summary.deliveredItemCount.toLocaleString("vi-VN")}</p>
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

            <PublicTargetDetailModal
                slug={slug}
                target={detailTarget}
                open={Boolean(detailTarget)}
                onClose={() => setDetailTarget(null)}
            />
        </PublicAssistanceLayout>
    );
}
