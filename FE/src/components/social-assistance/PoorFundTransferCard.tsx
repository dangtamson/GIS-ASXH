"use client";

import type { PublicPortalOverviewResponse } from "@/types/social-assistance";
import { Building2, Check, Copy, QrCode, ShieldCheck, X, ZoomIn } from "lucide-react";
import { useEffect, useState } from "react";

type Props = {
    fundAccount?: PublicPortalOverviewResponse["fundAccount"] | null;
    variant?: "modal" | "sidebar";
};

function CopyChip({ value, label = "Sao chép" }: { value: string; label?: string }) {
    const [copied, setCopied] = useState(false);

    const handleCopy = async () => {
        if (!value) return;
        try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1800);
        } catch {
            // Fallback for older browsers
            const textarea = document.createElement("textarea");
            textarea.value = value;
            textarea.style.position = "fixed";
            textarea.style.opacity = "0";
            document.body.appendChild(textarea);
            textarea.select();
            document.execCommand("copy");
            document.body.removeChild(textarea);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1800);
        }
    };

    return (
        <button
            type="button"
            onClick={() => void handleCopy()}
            className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                copied
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-orange-200/90 bg-white text-[#b93815] hover:border-[#b93815] hover:bg-orange-50"
            }`}
        >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            <span>{copied ? "Đã chép" : label}</span>
        </button>
    );
}

export default function PoorFundTransferCard({ fundAccount, variant = "modal" }: Props) {
    const [qrZoomOpen, setQrZoomOpen] = useState(false);

    const accountName =
        fundAccount?.accountName?.trim() || 'Ủy ban MTTQ Việt Nam TP. Cần Thơ - Quỹ "Vì người nghèo"';
    const bankName =
        fundAccount?.bankName?.trim() || "Kho bạc Nhà nước khu vực / Ngân hàng TMCP theo cấu hình đơn vị";
    const accountNumber =
        fundAccount?.accountNumber?.trim() || "Đang cập nhật theo thông báo chính thức";
    const transferNote =
        fundAccount?.transferNote?.trim() || "Ung ho Quy Vi nguoi ngheo TP Can Tho";
    const qrImageUrl = fundAccount?.qrImageUrl?.trim() || "";

    useEffect(() => {
        if (!qrZoomOpen) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") setQrZoomOpen(false);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [qrZoomOpen]);

    const isModal = variant === "modal";

    return (
        <>
            <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
                {/* Official Bank-Slip Top Header */}
                <div className="relative bg-gradient-to-r from-[#6e1c11] via-[#9e2b15] to-[#c84b18] px-5 py-3.5 text-white">
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white p-1 shadow-xs ring-2 ring-amber-300/60">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src="/images/logo/mttq-logo.png"
                                    alt="Ủy ban MTTQ Việt Nam TP. Cần Thơ"
                                    className="h-full w-full object-contain"
                                />
                            </span>
                            <div className="min-w-0">
                                <p className="!m-0 truncate text-[11px] font-semibold uppercase tracking-wider text-amber-200">
                                    Ủy ban MTTQ Việt Nam TP. Cần Thơ
                                </p>
                                <h3 className="!m-0 truncate text-sm font-extrabold tracking-tight text-white sm:text-base">
                                    QUỸ &ldquo;VÌ NGƯỜI NGHÈO&rdquo; TP. CẦN THƠ
                                </h3>
                            </div>
                        </div>
                        <span className="hidden shrink-0 items-center gap-1 rounded-full border border-white/25 bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs sm:inline-flex">
                            <ShieldCheck size={13} className="text-amber-300" />
                            <span>Chính thức</span>
                        </span>
                    </div>
                    <div className="absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500" />
                </div>

                {/* Main Slip Content */}
                <div
                    className={`grid gap-4 p-4 sm:p-5 ${
                        isModal ? "sm:grid-cols-[205px_1fr] sm:items-stretch" : "grid-cols-1"
                    }`}
                >
                    {/* QR Column */}
                    <div className="flex flex-col items-center justify-center rounded-xl border border-orange-100 bg-gradient-to-b from-orange-50/50 to-amber-50/40 p-3.5 text-center">
                        <span className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#b93815] shadow-2xs ring-1 ring-orange-200/80">
                            <QrCode size={12} />
                            <span>Mã QR chuyển khoản</span>
                        </span>

                        {qrImageUrl ? (
                            <button
                                type="button"
                                title="Bấm để phóng to mã QR"
                                onClick={() => setQrZoomOpen(true)}
                                className="group relative flex h-44 w-44 items-center justify-center overflow-hidden rounded-xl border-2 border-[#b93815]/20 bg-white p-2 shadow-xs transition hover:border-[#b93815]"
                            >
                                {/* Corner brackets */}
                                <span className="pointer-events-none absolute left-1.5 top-1.5 h-3 w-3 rounded-tl border-l-2 border-t-2 border-[#b93815]" />
                                <span className="pointer-events-none absolute right-1.5 top-1.5 h-3 w-3 rounded-tr border-r-2 border-t-2 border-[#b93815]" />
                                <span className="pointer-events-none absolute bottom-1.5 left-1.5 h-3 w-3 rounded-bl border-b-2 border-l-2 border-[#b93815]" />
                                <span className="pointer-events-none absolute bottom-1.5 right-1.5 h-3 w-3 rounded-br border-b-2 border-r-2 border-[#b93815]" />
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src={qrImageUrl}
                                    alt='Mã QR Quỹ "Vì người nghèo" TP. Cần Thơ'
                                    className="h-full w-full object-contain"
                                />
                                <span className="absolute inset-0 flex items-center justify-center bg-black/0 transition group-hover:bg-black/25">
                                    <span className="inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-white opacity-0 transition group-hover:opacity-100">
                                        <ZoomIn size={12} />
                                        Phóng to
                                    </span>
                                </span>
                            </button>
                        ) : (
                            <div className="flex h-40 w-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white/90 p-3 text-slate-400">
                                <QrCode size={42} strokeWidth={1.5} className="text-slate-300" />
                                <p className="!m-0 text-[11px] leading-snug text-slate-500">
                                    Chưa tải ảnh mã QR. Vui lòng chuyển khoản theo số tài khoản bên cạnh.
                                </p>
                            </div>
                        )}

                        <p className="!mb-0 !mt-2 text-[11px] leading-snug text-slate-500">
                            {qrImageUrl
                                ? "Mở ứng dụng ngân hàng để quét mã nhanh"
                                : "Quản trị có thể tải ảnh mã QR tại Cấu hình Quỹ"}
                        </p>
                    </div>

                    {/* Bank Transfer Fields Column */}
                    <div className="flex flex-col justify-between gap-2.5">
                        {/* Bank Name */}
                        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5">
                            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                                <Building2 size={12} className="text-[#b93815]" />
                                <span>Ngân hàng / Kho bạc</span>
                            </div>
                            <p className="!mb-0 !mt-0.5 text-sm font-bold leading-snug text-slate-900">
                                {bankName}
                            </p>
                        </div>

                        {/* Beneficiary */}
                        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5">
                            <p className="!m-0 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                                Đơn vị thụ hưởng
                            </p>
                            <p className="!mb-0 !mt-0.5 text-sm font-bold leading-snug text-slate-900">
                                {accountName}
                            </p>
                        </div>

                        {/* Account Number (Primary Highlight) */}
                        <div className="rounded-xl border border-orange-200/90 bg-orange-50/60 px-3.5 py-2.5">
                            <div className="flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                    <p className="!m-0 text-[11px] font-semibold uppercase tracking-wide text-[#b93815]">
                                        Số tài khoản
                                    </p>
                                    <p className="!mb-0 !mt-0.5 break-all font-mono text-base font-extrabold tracking-wide text-[#7c1d12]">
                                        {accountNumber}
                                    </p>
                                </div>
                                <CopyChip value={accountNumber} />
                            </div>
                        </div>

                        {/* Suggested Transfer Memo */}
                        <div className="rounded-xl border border-amber-200/90 bg-amber-50/60 px-3.5 py-2.5">
                            <div className="flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                    <p className="!m-0 text-[11px] font-semibold uppercase tracking-wide text-amber-800">
                                        Nội dung chuyển khoản gợi ý
                                    </p>
                                    <p className="!mb-0 !mt-0.5 break-words font-mono text-[13px] font-semibold text-slate-900">
                                        {transferNote}
                                    </p>
                                </div>
                                <CopyChip value={transferNote} />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Subtle Bottom Assurance Bar */}
                <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/80 px-4 py-2 text-[11px] text-slate-500 sm:px-5">
                    <span>Mọi đóng góp được tiếp nhận công khai, minh bạch theo quy định.</span>
                    <span className="hidden font-semibold text-[#b93815] sm:inline">An sinh số TP. Cần Thơ</span>
                </div>
            </div>

            {qrZoomOpen && qrImageUrl ? (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label='Mã QR Quỹ "Vì người nghèo" TP. Cần Thơ'
                    onClick={() => setQrZoomOpen(false)}
                    className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="relative flex max-w-md flex-col items-center gap-3 rounded-2xl bg-white p-4 shadow-2xl"
                    >
                        <div className="flex w-full items-center justify-between gap-3">
                            <span className="text-sm font-bold text-slate-900">
                                Quét mã QR · Quỹ &ldquo;Vì người nghèo&rdquo;
                            </span>
                            <button
                                type="button"
                                aria-label="Đóng"
                                onClick={() => setQrZoomOpen(false)}
                                className="rounded-full bg-slate-100 p-1.5 text-slate-600 hover:bg-slate-200"
                            >
                                <X size={16} />
                            </button>
                        </div>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src={qrImageUrl}
                            alt='Mã QR Quỹ "Vì người nghèo" TP. Cần Thơ'
                            className="max-h-[70vh] w-auto rounded-xl border border-slate-200 object-contain"
                        />
                        <p className="!m-0 text-center font-mono text-xs font-semibold text-[#b93815]">
                            STK: {accountNumber}
                        </p>
                    </div>
                </div>
            ) : null}
        </>
    );
}
