"use client";

import { endpoints } from "@/lib/endpoints";
import { publicApiGet } from "@/lib/public-api";
import type { SocialAssistanceDispatch, SocialAssistanceProgram } from "@/types/social-assistance";
import { Alert, Button, Empty, Input, Pagination, Select, Spin, Tag } from "antd";
import dayjs from "dayjs";
import { Calendar, Download, Eye, FileText, Paperclip, RotateCcw, Search } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PublicDispatchPdfPreviewModal, {
    formatDispatchFileSize,
    isPreviewableDispatchFile,
    type PublicDispatchPreviewTarget
} from "./PublicDispatchPdfPreviewModal";
import { PublicAssistanceLayout, PublicAssistanceToolbar } from "./SocialAssistanceLayout";

type DispatchListResponse = { items: SocialAssistanceDispatch[] };
type ProgramListResponse = { items: SocialAssistanceProgram[] };

export default function PublicAllocationPage({ slug }: { slug: string }) {
    const [dispatches, setDispatches] = useState<SocialAssistanceDispatch[]>([]);
    const [programs, setPrograms] = useState<SocialAssistanceProgram[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [search, setSearch] = useState("");
    const [programFilter, setProgramFilter] = useState<string>();
    const [openingFileId, setOpeningFileId] = useState<string | null>(null);
    const [previewTarget, setPreviewTarget] = useState<PublicDispatchPreviewTarget | null>(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(5);
    const listTopRef = useRef<HTMLDivElement | null>(null);
    const basePath = `/an-sinh/${encodeURIComponent(slug)}`;

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [dispatchRes, programRes] = await Promise.allSettled([
                publicApiGet<DispatchListResponse>(endpoints.socialAssistance.publicDispatches(slug)),
                publicApiGet<ProgramListResponse>(endpoints.socialAssistance.publicPrograms(slug))
            ]);
            if (dispatchRes.status === "fulfilled") {
                setDispatches(dispatchRes.value.items ?? []);
            } else {
                setError("Chưa thể tải danh sách công văn hỗ trợ. Vui lòng thử lại sau.");
            }
            if (programRes.status === "fulfilled") {
                setPrograms(programRes.value.items ?? []);
            }
        } finally {
            setLoading(false);
        }
    }, [slug]);

    useEffect(() => {
        void loadData();
    }, [loadData]);

    const visibleDispatches = useMemo(() => {
        const keyword = search.trim().toLocaleLowerCase("vi");
        return dispatches.filter((item) => {
            if (programFilter && item.programId !== programFilter) return false;
            if (!keyword) return true;
            return `${item.documentNumber} ${item.title} ${item.content} ${item.programTitle ?? ""}`
                .toLocaleLowerCase("vi")
                .includes(keyword);
        });
    }, [dispatches, programFilter, search]);

    const totalPages = Math.max(1, Math.ceil(visibleDispatches.length / pageSize));
    const safeCurrentPage = Math.min(currentPage, totalPages);
    const paginatedDispatches = useMemo(() => {
        const start = (safeCurrentPage - 1) * pageSize;
        return visibleDispatches.slice(start, start + pageSize);
    }, [visibleDispatches, safeCurrentPage, pageSize]);

    const openFile = async (dispatchId: string, fileId: string) => {
        setOpeningFileId(fileId);
        try {
            const response = await publicApiGet<{ downloadUrl?: string }>(
                endpoints.socialAssistance.publicDispatchFileDownload(slug, dispatchId, fileId)
            );
            if (response.downloadUrl) {
                window.open(response.downloadUrl, "_blank", "noopener,noreferrer");
            }
        } catch {
            // Silently ignore transient error
        } finally {
            setOpeningFileId(null);
        }
    };

    return (
        <PublicAssistanceLayout
            slug={slug}
            title="Công văn hỗ trợ công khai"
            subtitle="Tra cứu số công văn, nội dung và xem trực tiếp tệp văn bản đính kèm từ Ủy ban MTTQ Việt Nam TP. Cần Thơ."
            badge="Minh bạch thông tin hỗ trợ"
        >
            <div className="space-y-6">
                {error ? <Alert type="warning" showIcon message={error} className="!rounded-xl" /> : null}

                <PublicAssistanceToolbar
                    title="Tìm kiếm công văn hỗ trợ"
                    subtitle="Lọc theo số công văn, từ khóa tiêu đề/nội dung hoặc chương trình vận động liên quan"
                >
                    <Input
                        aria-label="Tìm công văn"
                        allowClear
                        prefix={<Search size={15} className="text-slate-400" />}
                        placeholder="Nhập số công văn, tiêu đề hoặc nội dung..."
                        value={search}
                        onChange={(event) => {
                            setSearch(event.target.value);
                            setCurrentPage(1);
                        }}
                    />
                    <Select
                        aria-label="Chương trình vận động"
                        allowClear
                        showSearch
                        optionFilterProp="label"
                        placeholder="Tất cả chương trình vận động"
                        value={programFilter}
                        options={programs.map((program) => ({ value: program.id, label: program.title }))}
                        onChange={(value) => {
                            setProgramFilter(value);
                            setCurrentPage(1);
                        }}
                    />
                    {(search || programFilter) ? (
                        <Button
                            icon={<RotateCcw size={15} />}
                            onClick={() => {
                                setSearch("");
                                setProgramFilter(undefined);
                                setCurrentPage(1);
                            }}
                        >
                            Đặt lại
                        </Button>
                    ) : null}
                    <span className="self-center text-sm font-medium text-slate-500 lg:ml-auto">
                        {visibleDispatches.length} công văn công khai
                    </span>
                </PublicAssistanceToolbar>

                <div ref={listTopRef} className="scroll-mt-24">
                    <Spin spinning={loading}>
                        {visibleDispatches.length > 0 ? (
                            <div className="space-y-5">
                                <div className="grid gap-4">
                                    {paginatedDispatches.map((dispatch) => {
                                const firstPreviewableFile = dispatch.files?.find((file) => isPreviewableDispatchFile(file)) ?? null;
                                return (
                                    <article
                                        key={dispatch.id}
                                        className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs transition hover:border-orange-200 hover:shadow-md sm:p-6"
                                    >
                                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                            <div className="min-w-0 flex-1 space-y-2">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-orange-50 px-2.5 py-1 text-xs font-bold text-[#b93815] ring-1 ring-orange-200/80">
                                                        <FileText size={13} />
                                                        Số: {dispatch.documentNumber}
                                                    </span>
                                                    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                                                        <Calendar size={13} />
                                                        Ban hành: {dayjs(dispatch.documentDate).format("DD/MM/YYYY")}
                                                    </span>
                                                    {dispatch.programTitle ? (
                                                        dispatch.programId ? (
                                                            <Link
                                                                href={`${basePath}/chuong-trinh/${encodeURIComponent(dispatch.programId)}`}
                                                                title="Xem chi tiết chương trình vận động liên kết"
                                                                className="inline-flex items-center rounded-md border border-cyan-200 bg-cyan-50 px-2 py-0.5 text-xs font-semibold !text-cyan-800 transition hover:border-cyan-400 hover:bg-cyan-100"
                                                            >
                                                                {dispatch.programTitle}
                                                            </Link>
                                                        ) : (
                                                            <Tag color="cyan" className="!m-0">
                                                                {dispatch.programTitle}
                                                            </Tag>
                                                        )
                                                    ) : null}
                                                </div>
                                                <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                                                    {dispatch.title}
                                                </h2>
                                            </div>
                                            {firstPreviewableFile ? (
                                                <Button
                                                    type="primary"
                                                    icon={<Eye size={15} />}
                                                    onClick={() =>
                                                        setPreviewTarget({ dispatch, file: firstPreviewableFile })
                                                    }
                                                    className="shrink-0 self-start !rounded-xl !border-[#b93815] !bg-[#b93815] font-semibold hover:!bg-[#93290e]"
                                                >
                                                    Xem trước PDF
                                                </Button>
                                            ) : null}
                                        </div>

                                        <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                                            {dispatch.content}
                                        </p>

                                        <div className="mt-4 border-t border-stone-100 pt-4">
                                            {dispatch.files?.length ? (
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                                                        <Paperclip size={13} />
                                                        Tệp đính kèm:
                                                    </span>
                                                    {dispatch.files.map((file) => {
                                                        const canPreview = isPreviewableDispatchFile(file);
                                                        const sizeLabel = formatDispatchFileSize(file.fileSize);
                                                        return (
                                                            <div
                                                                key={file.uuid}
                                                                className="flex min-w-0 max-w-full flex-wrap items-center gap-2 rounded-xl border border-orange-100 bg-orange-50/50 px-3 py-1.5"
                                                            >
                                                                <span
                                                                    className="max-w-[200px] truncate text-xs font-semibold text-slate-700 sm:max-w-[300px]"
                                                                    title={file.fileName}
                                                                >
                                                                    {file.fileName}
                                                                </span>
                                                                {sizeLabel ? (
                                                                    <span className="text-[11px] font-medium text-slate-400">
                                                                        {sizeLabel}
                                                                    </span>
                                                                ) : null}
                                                                <div className="flex items-center gap-1.5">
                                                                    {canPreview ? (
                                                                        <Button
                                                                            size="small"
                                                                            type="primary"
                                                                            ghost
                                                                            icon={<Eye size={13} />}
                                                                            onClick={() =>
                                                                                setPreviewTarget({ dispatch, file })
                                                                            }
                                                                            className="!h-7 !rounded-lg !border-[#b93815] !text-[#b93815] hover:!bg-orange-100/70"
                                                                        >
                                                                            Xem trước
                                                                        </Button>
                                                                    ) : null}
                                                                    <Button
                                                                        size="small"
                                                                        loading={openingFileId === file.uuid}
                                                                        icon={<Download size={13} />}
                                                                        onClick={() => void openFile(dispatch.id, file.uuid)}
                                                                        className="!h-7 !rounded-lg !border-stone-200 !text-slate-700 hover:!border-[#b93815] hover:!text-[#b93815]"
                                                                    >
                                                                        Tải về
                                                                    </Button>
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            ) : (
                                                <span className="text-xs text-slate-400">Công văn dạng thông báo trực tuyến (không có tệp đính kèm).</span>
                                            )}
                                        </div>
                                    </article>
                                    );
                                })}
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/90 bg-white px-4 py-3 shadow-xs">
                                    <span className="text-xs font-medium text-slate-500">
                                        Hiển thị{" "}
                                        <strong className="text-slate-800">
                                            {(safeCurrentPage - 1) * pageSize + 1}–
                                            {Math.min(safeCurrentPage * pageSize, visibleDispatches.length)}
                                        </strong>{" "}
                                        trong tổng số <strong className="text-slate-800">{visibleDispatches.length}</strong> công văn
                                    </span>
                                    <Pagination
                                        current={safeCurrentPage}
                                        pageSize={pageSize}
                                        total={visibleDispatches.length}
                                        showSizeChanger
                                        pageSizeOptions={["5", "10", "20", "50"]}
                                        responsive
                                        onChange={(nextPage, nextSize) => {
                                            if (nextSize !== pageSize) {
                                                setPageSize(nextSize);
                                                setCurrentPage(1);
                                            } else {
                                                setCurrentPage(nextPage);
                                            }
                                            listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                                        }}
                                    />
                                </div>
                            </div>
                        ) : (
                            <div className="rounded-2xl border border-stone-200 bg-white py-14">
                                <Empty description="Hiện chưa có công văn hỗ trợ công khai phù hợp" />
                            </div>
                        )}
                    </Spin>
                </div>
            </div>

            <PublicDispatchPdfPreviewModal
                slug={slug}
                target={previewTarget}
                onClose={() => setPreviewTarget(null)}
                onSelectFile={(file) =>
                    setPreviewTarget((prev) => (prev ? { ...prev, file } : null))
                }
            />
        </PublicAssistanceLayout>
    );
}
