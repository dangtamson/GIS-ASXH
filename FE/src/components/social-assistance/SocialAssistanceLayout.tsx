"use client";

import { App, Breadcrumb, ConfigProvider } from "antd";
import viVN from "antd/locale/vi_VN";
import { ArrowLeft, LogIn, ShieldCheck, SlidersHorizontal, Sparkles, type LucideIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function SocialAssistancePage({ title, icon: Icon, actions, children }: {
    title: string;
    icon: LucideIcon;
    actions?: ReactNode;
    children: ReactNode;
}) {
    return (
        <ConfigProvider locale={viVN} theme={{ token: { zIndexPopupBase: 1050 }, components: { Form: { itemMarginBottom: 20 } } }}>
            <div className="min-w-0 space-y-5 [&_.ant-table-cell]:break-words [&_.ant-table-thead>tr>th]:!bg-gray-50">
                <header className="space-y-4 border-b border-gray-200 pb-5">
                    <Breadcrumb items={[{ title: <Link href="/">Trang chủ</Link> }, { title: "An sinh xã hội" }, { title }]} />
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-red-100 bg-red-50 text-red-700"><Icon size={22} /></span>
                            <h1 className="min-w-0 break-words text-xl font-semibold text-gray-900">{title}</h1>
                        </div>
                        {actions ? <div className="flex w-full flex-wrap gap-2 sm:w-auto [&_.ant-btn]:min-h-9">{actions}</div> : null}
                    </div>
                </header>
                {children}
            </div>
        </ConfigProvider>
    );
}

export function SocialAssistanceToolbar({ children, title = "Bộ lọc", layout = "wrap" }: {
    children: ReactNode;
    title?: string;
    layout?: "wrap" | "grid";
}) {
    return (
        <section aria-label={title} className="min-w-0 border-b border-gray-200 bg-gray-50/70 px-4 py-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-gray-700"><SlidersHorizontal size={16} className="text-red-700" />{title}</div>
            <div className={`min-w-0 items-end gap-3 ${layout === "grid" ? "grid grid-cols-2" : "flex flex-wrap"} sm:flex sm:flex-wrap [&>.ant-select]:!w-full [&>.ant-select]:min-w-0 sm:[&>.ant-select]:!w-56 [&>.ant-input-affix-wrapper]:!w-full sm:[&>.ant-input-affix-wrapper]:!w-72`}>{children}</div>
        </section>
    );
}

export function PublicAssistanceToolbar({ children, title = "Bộ lọc", subtitle, layout = "wrap" }: {
    children: ReactNode;
    title?: string;
    subtitle?: string;
    layout?: "wrap" | "grid";
}) {
    return (
        <section aria-label={title} className="min-w-0 rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-xs backdrop-blur-sm sm:p-5">
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-teal-50 text-[#0f5c6e] ring-1 ring-teal-100">
                        <SlidersHorizontal size={15} />
                    </span>
                    <div>
                        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
                        {subtitle ? <p className="text-xs text-slate-500">{subtitle}</p> : null}
                    </div>
                </div>
            </div>
            <div className={`min-w-0 items-end gap-3 ${layout === "grid" ? "grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap" : "flex flex-wrap"} [&>.ant-select]:!w-full [&>.ant-select]:min-w-0 lg:[&>.ant-select]:!w-56 [&>.ant-input-affix-wrapper]:!w-full lg:[&>.ant-input-affix-wrapper]:!w-72`}>
                {children}
            </div>
        </section>
    );
}

export function PublicAssistanceLayout({
    slug,
    title,
    subtitle,
    badge,
    hidePageHeader = false,
    children
}: {
    slug: string;
    title: string;
    subtitle?: string;
    badge?: string;
    hidePageHeader?: boolean;
    children: ReactNode;
}) {
    const pathname = usePathname();
    const basePath = `/an-sinh/${encodeURIComponent(slug)}`;
    const links = [
        { href: basePath, label: "Trang chủ" },
        { href: `${basePath}/ban-do`, label: "Bản đồ số" },
        { href: `${basePath}/chuong-trinh`, label: "Chương trình vận động" },
        { href: `${basePath}/phan-bo`, label: "Công văn hỗ trợ" },
        { href: `${basePath}/ung-ho`, label: "Đăng ký ủng hộ" }
    ];
    return (
        <ConfigProvider locale={viVN} theme={{
            token: {
                colorPrimary: "#0f5c6e",
                colorLink: "#0f5c6e",
                colorLinkHover: "#0c4756",
                colorBgBase: "#ffffff",
                colorTextBase: "#0f172a",
                colorBorder: "#cbd5e1",
                borderRadius: 10,
                controlHeight: 42,
                fontFamily: "var(--font-plus-jakarta), sans-serif"
            },
            components: {
                Form: { itemMarginBottom: 20 },
                Table: {
                    headerBg: "#f8fafc",
                    headerColor: "#334155",
                    borderColor: "#e2e8f0",
                    rowHoverBg: "#f0fdfa"
                },
                Segmented: {
                    trackBg: "#f1f5f9",
                    itemSelectedBg: "#ffffff",
                    itemSelectedColor: "#0f5c6e"
                },
                Button: {
                    borderRadius: 10,
                    fontWeight: 600
                }
            }
        }}>
            <App>
                <div
                    className="relative flex min-h-screen flex-col bg-[#f8fafb] font-sans text-slate-900 antialiased [letter-spacing:0] [&_.ant-input]:!text-base sm:[&_.ant-input]:!text-sm"
                    style={{
                        fontFamily: "var(--font-plus-jakarta), sans-serif",
                        backgroundImage:
                            "radial-gradient(circle at 12% 0%, rgba(15, 92, 110, 0.06), transparent 36%), radial-gradient(circle at 88% 0%, rgba(217, 119, 6, 0.05), transparent 32%)"
                    }}
                >
                    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 shadow-xs shadow-slate-200/40 backdrop-blur-xl">
                        {/* Refined Cần Thơ Mekong-Teal & MTTQ Crimson-Gold accent line */}
                        <div className="h-1 w-full bg-gradient-to-r from-[#b91c1c] via-[#d97706] to-[#0f766e]" aria-hidden="true" />
                        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-x-5 gap-y-3 px-4 py-3 sm:px-6 lg:px-8">
                            <Link href={basePath} className="group flex min-w-0 items-center gap-3 !text-slate-900">
                                <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-amber-50/70 p-0.5 shadow-xs ring-1 ring-amber-300/80 transition-transform duration-200 group-hover:scale-[1.04]">
                                    <Image
                                        src="/images/logo/mttq-cantho-emblem.svg"
                                        alt="Biểu tượng Ủy ban MTTQ Việt Nam TP. Cần Thơ"
                                        width={40}
                                        height={40}
                                        className="h-10 w-10"
                                        priority
                                    />
                                </span>
                                <span className="min-w-0">
                                    <strong className="block text-sm font-bold uppercase tracking-tight text-[#0c3547] sm:text-base">
                                        Bản đồ An sinh Xã hội số
                                    </strong>
                                    <span className="block text-xs font-semibold text-[#b91c1c]">
                                        Ủy ban Mặt trận Tổ quốc Việt Nam TP. Cần Thơ
                                    </span>
                                </span>
                            </Link>

                            <nav aria-label="Điều hướng an sinh" className="grid w-full grid-cols-2 gap-1 rounded-xl bg-slate-100/90 p-1 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
                                {links.map(({ href, label }) => {
                                    const isActive = href === basePath
                                        ? pathname === basePath
                                        : pathname === href || pathname.startsWith(`${href}/`);
                                    return (
                                        <Link
                                            key={href}
                                            href={href}
                                            aria-current={isActive ? "page" : undefined}
                                            className={`inline-flex min-h-9 items-center justify-center rounded-lg px-2.5 py-1.5 text-center text-xs font-semibold transition-all duration-150 sm:px-4 sm:text-sm ${
                                                isActive
                                                    ? "!bg-white !text-[#0f5c6e] shadow-xs ring-1 ring-slate-200/80"
                                                    : "!text-slate-600 hover:!bg-white/75 hover:!text-[#0f5c6e]"
                                            }`}
                                        >
                                            {label}
                                        </Link>
                                    );
                                })}
                            </nav>

                            <div className="flex items-center justify-end">
                                <Link
                                    href="/signin"
                                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl !bg-gradient-to-r !from-[#0c3547] !to-[#0f6b75] px-4 text-center text-xs font-semibold !text-white shadow-sm shadow-slate-900/15 transition-all duration-150 hover:!from-[#092735] hover:!to-[#0c565e] hover:shadow-md sm:px-5 sm:text-sm"
                                >
                                    <LogIn size={15} />
                                    <span>Đăng nhập</span>
                                </Link>
                            </div>
                        </div>
                    </header>

                    <main className="mx-auto w-full min-w-0 max-w-[1600px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
                        {!hidePageHeader ? (
                            <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white/95 px-5 py-4 shadow-xs backdrop-blur-sm sm:px-6">
                                <div className="min-w-0 space-y-1">
                                    {badge ? (
                                        <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#0f5c6e] ring-1 ring-teal-100">
                                            <Sparkles size={12} />
                                            {badge}
                                        </span>
                                    ) : null}
                                    <div className="flex min-w-0 items-center gap-2.5">
                                        <h1 className="min-w-0 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{title}</h1>
                                        {pathname === basePath ? (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800 ring-1 ring-teal-200/80">
                                                <ShieldCheck size={14} aria-label="Dữ liệu tổng hợp công khai" />
                                                <span className="hidden sm:inline">Công khai minh bạch</span>
                                            </span>
                                        ) : null}
                                    </div>
                                    {subtitle ? <p className="text-sm text-slate-500">{subtitle}</p> : null}
                                </div>
                                {pathname !== basePath ? (
                                    <Link
                                        href={basePath}
                                        className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 !bg-slate-50 px-3.5 text-sm font-semibold !text-slate-700 transition-colors hover:border-teal-200 hover:!bg-teal-50 hover:!text-[#0f5c6e]"
                                    >
                                        <ArrowLeft size={16} />
                                        <span>Về trang chủ</span>
                                    </Link>
                                ) : null}
                            </div>
                        ) : null}
                        {children}
                    </main>
                </div>
            </App>
        </ConfigProvider>
    );
}
