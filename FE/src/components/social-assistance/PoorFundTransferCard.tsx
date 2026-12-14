"use client";

import type { PublicPoorFundAccount, PublicPortalOverviewResponse } from "@/types/social-assistance";
import { Building2, Check, Copy, QrCode, ShieldCheck, X, ZoomIn } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type Props = {
    fundAccount?: PublicPortalOverviewResponse["fundAccount"] | null;
    fundAccounts?: PublicPortalOverviewResponse["fundAccounts"] | null;
    variant?: "modal" | "sidebar";
};

type NormalizedAccount = {
    id: string;
    accountName: string;
    bankName: string;
    accountNumber: string;
    transferNote: string;
    qrImageUrl: string;
};

const FALLBACK_ACCOUNT: NormalizedAccount = {
    id: "primary",
    accountName: 'Ủy ban MTTQ Việt Nam TP. Cần Thơ - Quỹ "Vì người nghèo"',
    bankName: "Kho bạc Nhà nước khu vực / Ngân hàng TMCP theo cấu hình đơn vị",
    accountNumber: "Đang cập nhật theo thông báo chính thức",
    transferNote: "Ung ho Quy Vi nguoi ngheo TP Can Tho",
    qrImageUrl: ""
};

const normalizeAccount = (raw: PublicPoorFundAccount, index: number): NormalizedAccount => ({
    id: raw.id?.trim() || `account-${index + 1}`,
    accountName: raw.accountName?.trim() || FALLBACK_ACCOUNT.accountName,
    bankName: raw.bankName?.trim() || FALLBACK_ACCOUNT.bankName,
    accountNumber: raw.accountNumber?.trim() || FALLBACK_ACCOUNT.accountNumber,
    transferNote: raw.transferNote?.trim() || FALLBACK_ACCOUNT.transferNote,
    qrImageUrl: raw.qrImageUrl?.trim() || ""
});

function CopyChip({ value, label = "Sao chép" }: { value: string; label?: string }) {
    const [copied, setCopied] = useState(false);

    const handleCopy = async () => {
        if (!value) return;
        try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1800);
        } catch {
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
            className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                copied
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-orange-200/90 bg-white text-[#b93815] hover:border-[#b93815] hover:bg-orange-50"
            }`}
        >
            {copied ? <Check size={12} /> : <Copy size={12} />}
            <span>{copied ? "Đã chép" : label}</span>
        </button>
    );
}

function UnifiedAccountQrCard({
    account,
    index,
    showIndexBadge,
    onZoomQr
}: {
    account: NormalizedAccount;
    index: number;
    showIndexBadge: boolean;
    onZoomQr: (account: NormalizedAccount) => void;
}) {
    return (
        <div className="flex h-full flex-col overflow-hidden rounded-xl border border-orange-200/80 bg-gradient-to-b from-orange-50/45 via-white to-white shadow-2xs">
            {/* Bank Header inside QR Card */}
            <div className="flex items-start justify-between gap-2 border-b border-orange-100 bg-orange-50/70 px-3.5 py-2.5">
                <div className="flex min-w-0 items-start gap-2">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white text-[#b93815] shadow-2xs ring-1 ring-orange-200/70">
                        <Building2 size={13} />
                    </span>
                    <div className="min-w-0">
                        <p className="!m-0 text-[10px] font-bold uppercase tracking-wide text-[#b93815]">
                            {showIndexBadge ? `Tài khoản #${index + 1}` : "Ngân hàng / Kho bạc"}
                        </p>
                        <p className="!m-0 line-clamp-2 text-xs font-extrabold leading-snug text-slate-900">
                            {account.bankName}
                        </p>
                    </div>
                </div>
            </div>

            {/* QR Area */}
            <div className="flex flex-col items-center px-3.5 pb-3 pt-3.5 text-center">
                {account.qrImageUrl ? (
                    <button
                        type="button"
                        title="Bấm để phóng to mã QR"
                        onClick={() => onZoomQr(account)}
                        className="group relative flex h-44 w-44 items-center justify-center overflow-hidden rounded-xl border-2 border-[#b93815]/20 bg-white p-2 shadow-xs transition hover:border-[#b93815]"
                    >
                        <span className="pointer-events-none absolute left-1.5 top-1.5 h-3 w-3 rounded-tl border-l-2 border-t-2 border-[#b93815]" />
                        <span className="pointer-events-none absolute right-1.5 top-1.5 h-3 w-3 rounded-tr border-r-2 border-t-2 border-[#b93815]" />
                        <span className="pointer-events-none absolute bottom-1.5 left-1.5 h-3 w-3 rounded-bl border-b-2 border-l-2 border-[#b93815]" />
                        <span className="pointer-events-none absolute bottom-1.5 right-1.5 h-3 w-3 rounded-br border-b-2 border-r-2 border-[#b93815]" />
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src={account.qrImageUrl}
                            alt={`Mã QR ${account.bankName}`}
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
                    <div className="flex h-36 w-36 flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-white/90 p-3 text-slate-400">
                        <QrCode size={36} strokeWidth={1.5} className="text-slate-300" />
                        <p className="!m-0 text-[11px] leading-snug text-slate-500">
                            Chưa có ảnh QR
                        </p>
                    </div>
                )}
                <p className="!mb-0 !mt-1.5 text-[11px] text-slate-500">
                    {account.qrImageUrl ? "Mở app ngân hàng quét mã · Bấm ảnh để phóng to" : "Chuyển khoản theo thông tin bên dưới"}
                </p>
            </div>

            {/* Integrated Beneficiary Name, Account Number & Transfer Note right inside QR Card */}
            <div className="mt-auto space-y-2 border-t border-dashed border-orange-200/90 bg-white px-3.5 py-3 text-left">
                <div>
                    <p className="!m-0 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                        Tên tài khoản
                    </p>
                    <p className="!mb-0 !mt-0.5 text-xs font-bold leading-snug text-slate-900">
                        {account.accountName}
                    </p>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg border border-orange-200/80 bg-orange-50/55 px-2.5 py-2">
                    <div className="min-w-0">
                        <p className="!m-0 text-[10px] font-semibold uppercase tracking-wide text-[#b93815]">
                            Số tài khoản
                        </p>
                        <p className="!mb-0 !mt-0.5 break-all font-mono text-sm font-extrabold tracking-wide text-[#7c1d12]">
                            {account.accountNumber}
                        </p>
                    </div>
                    <CopyChip value={account.accountNumber} />
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-200/80 bg-amber-50/55 px-2.5 py-2">
                    <div className="min-w-0">
                        <p className="!m-0 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                            Nội dung chuyển khoản
                        </p>
                        <p className="!mb-0 !mt-0.5 break-words font-mono text-xs font-semibold text-slate-800">
                            {account.transferNote}
                        </p>
                    </div>
                    <CopyChip value={account.transferNote} />
                </div>
            </div>
        </div>
    );
}

export default function PoorFundTransferCard({ fundAccount, fundAccounts, variant = "modal" }: Props) {
    const [zoomedAccount, setZoomedAccount] = useState<NormalizedAccount | null>(null);
    const [selectedIndex, setSelectedIndex] = useState(0);

    const accounts = useMemo<NormalizedAccount[]>(() => {
        if (fundAccounts && fundAccounts.length > 0) {
            return fundAccounts.map((acc, idx) => normalizeAccount(acc, idx));
        }
        if (fundAccount) {
            return [normalizeAccount(fundAccount, 0)];
        }
        return [FALLBACK_ACCOUNT];
    }, [fundAccount, fundAccounts]);

    const safeSelectedIndex = Math.min(selectedIndex, Math.max(0, accounts.length - 1));
    const activeAccount = accounts[safeSelectedIndex] ?? accounts[0] ?? FALLBACK_ACCOUNT;
    const hasMultiple = accounts.length > 1;
    const isModal = variant === "modal";

    useEffect(() => {
        if (!zoomedAccount) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") setZoomedAccount(null);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [zoomedAccount]);

    const shortBankLabel = (bankName: string, idx: number) => {
        const clean = bankName.trim();
        if (!clean) return `Tài khoản ${idx + 1}`;
        return clean.length > 24 ? `${clean.slice(0, 22).trim()}…` : clean;
    };

    return (
        <>
            <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
                {/* Official MTTQ Top Header */}
                <div className="relative bg-gradient-to-r from-[#6e1c11] via-[#9e2b15] to-[#c84b18] px-4 py-3 text-white sm:px-5 sm:py-3.5">
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white p-1 shadow-xs ring-2 ring-amber-300/60 sm:h-10 sm:w-10">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src="/images/logo/mttq-logo.webp"
                                    alt="Ủy ban MTTQ Việt Nam TP. Cần Thơ"
                                    className="h-full w-full object-contain"
                                />
                            </span>
                            <div className="min-w-0">
                                <p className="!m-0 truncate text-[10px] font-semibold uppercase tracking-wider text-amber-200 sm:text-[11px]">
                                    Ủy ban MTTQ Việt Nam TP. Cần Thơ
                                </p>
                                <h3 className="!m-0 truncate text-sm font-extrabold tracking-tight text-white sm:text-base">
                                    QUỸ &ldquo;VÌ NGƯỜI NGHÈO&rdquo; TP. CẦN THƠ
                                </h3>
                            </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                            {hasMultiple ? (
                                <span className="inline-flex items-center rounded-full bg-amber-300/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-100 ring-1 ring-amber-200/40">
                                    {accounts.length} tài khoản
                                </span>
                            ) : null}
                            <span className="hidden items-center gap-1 rounded-full border border-white/25 bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs sm:inline-flex">
                                <ShieldCheck size={13} className="text-amber-300" />
                                <span>Chính thức</span>
                            </span>
                        </div>
                    </div>
                    <div className="absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500" />
                </div>

                {/* Body: Responsive multi-account presentation */}
                <div className="p-4 sm:p-5">
                    {isModal ? (
                        <>
                            {/* Mobile (<md) account switcher when multiple accounts so modal stays compact */}
                            {hasMultiple ? (
                                <div className="mb-3 md:hidden">
                                    <div className="flex gap-1.5 overflow-x-auto pb-1">
                                        {accounts.map((acc, idx) => {
                                            const active = idx === safeSelectedIndex;
                                            return (
                                                <button
                                                    key={acc.id}
                                                    type="button"
                                                    onClick={() => setSelectedIndex(idx)}
                                                    className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                                                        active
                                                            ? "bg-[#b93815] text-white shadow-xs"
                                                            : "border border-orange-200/80 bg-orange-50/50 text-slate-700 hover:bg-orange-50"
                                                    }`}
                                                >
                                                    #{idx + 1} · {shortBankLabel(acc.bankName, idx)}
                                                </button>
                                            );
                                        })}
                                    </div>
                                    <div className="mt-2">
                                        <UnifiedAccountQrCard
                                            account={activeAccount}
                                            index={safeSelectedIndex}
                                            showIndexBadge={hasMultiple}
                                            onZoomQr={setZoomedAccount}
                                        />
                                    </div>
                                </div>
                            ) : null}

                            {/* Desktop (md+) side-by-side grid (or centered single card on all screens when 1 account) */}
                            <div
                                className={
                                    !hasMultiple
                                        ? "mx-auto max-w-sm"
                                        : `hidden max-h-[68vh] gap-4 overflow-y-auto pr-0.5 md:grid ${
                                              accounts.length === 2
                                                  ? "md:grid-cols-2"
                                                  : "md:grid-cols-2 lg:grid-cols-3"
                                          }`
                                }
                            >
                                {accounts.map((acc, idx) => (
                                    <UnifiedAccountQrCard
                                        key={acc.id}
                                        account={acc}
                                        index={idx}
                                        showIndexBadge={hasMultiple}
                                        onZoomQr={setZoomedAccount}
                                    />
                                ))}
                            </div>
                        </>
                    ) : (
                        /* Sidebar variant: clean bank selector pills + single unified QR & Info card */
                        <div className="space-y-3">
                            {hasMultiple ? (
                                <div className="flex flex-wrap gap-1.5">
                                    {accounts.map((acc, idx) => {
                                        const active = idx === safeSelectedIndex;
                                        return (
                                            <button
                                                key={acc.id}
                                                type="button"
                                                onClick={() => setSelectedIndex(idx)}
                                                className={`max-w-full truncate rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                                                    active
                                                        ? "bg-[#b93815] text-white shadow-xs"
                                                        : "border border-orange-200/80 bg-orange-50/50 text-slate-700 hover:border-[#b93815]/50 hover:text-[#b93815]"
                                                }`}
                                                title={acc.bankName}
                                            >
                                                #{idx + 1} · {shortBankLabel(acc.bankName, idx)}
                                            </button>
                                        );
                                    })}
                                </div>
                            ) : null}
                            <UnifiedAccountQrCard
                                account={activeAccount}
                                index={safeSelectedIndex}
                                showIndexBadge={hasMultiple}
                                onZoomQr={setZoomedAccount}
                            />
                        </div>
                    )}
                </div>

                {/* Subtle Bottom Assurance Bar */}
                <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/80 px-4 py-2 text-[11px] text-slate-500 sm:px-5">
                    <span>Mọi đóng góp được tiếp nhận công khai, minh bạch theo quy định.</span>
                    <span className="hidden font-semibold text-[#b93815] sm:inline">An sinh số TP. Cần Thơ</span>
                </div>
            </div>

            {zoomedAccount && zoomedAccount.qrImageUrl ? (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={`Mã QR ${zoomedAccount.bankName}`}
                    onClick={() => setZoomedAccount(null)}
                    className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="relative flex w-full max-w-md flex-col items-center gap-3 rounded-2xl bg-white p-4 shadow-2xl"
                    >
                        <div className="flex w-full items-center justify-between gap-3">
                            <div className="min-w-0">
                                <p className="!m-0 truncate text-sm font-bold text-slate-900">
                                    {zoomedAccount.bankName}
                                </p>
                                <p className="!m-0 truncate text-xs text-slate-500">
                                    {zoomedAccount.accountName}
                                </p>
                            </div>
                            <button
                                type="button"
                                aria-label="Đóng"
                                onClick={() => setZoomedAccount(null)}
                                className="shrink-0 rounded-full bg-slate-100 p-1.5 text-slate-600 hover:bg-slate-200"
                            >
                                <X size={16} />
                            </button>
                        </div>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src={zoomedAccount.qrImageUrl}
                            alt={`Mã QR ${zoomedAccount.bankName}`}
                            className="max-h-[60vh] w-auto rounded-xl border border-slate-200 object-contain"
                        />
                        <div className="w-full space-y-1.5 rounded-xl border border-orange-100 bg-orange-50/60 p-3 text-center">
                            <p className="!m-0 font-mono text-sm font-extrabold text-[#7c1d12]">
                                STK: {zoomedAccount.accountNumber}
                            </p>
                            <p className="!m-0 font-mono text-xs font-medium text-slate-700">
                                ND: {zoomedAccount.transferNote}
                            </p>
                        </div>
                    </div>
                </div>
            ) : null}
        </>
    );
}
