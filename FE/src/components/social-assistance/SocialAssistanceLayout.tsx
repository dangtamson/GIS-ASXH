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
        <ConfigProvider locale={viVN} theme={{ components: { Form: { itemMarginBottom: 20 } } }}>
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
        <section aria-label={title} className="min-w-0 rounded-2xl border border-amber-200/70 bg-white/95 p-4 shadow-sm shadow-stone-200/60 backdrop-blur-sm sm:p-5">
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-red-50 text-[#b91c1c] ring-1 ring-red-100">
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
        { href: basePath, label: "Trang chủ & Bản đồ" },
        { href: `${basePath}/chuong-trinh`, label: "Chương trình vận động" },
        { href: `${basePath}/phan-bo`, label: "Công văn hỗ trợ" }
    ];
    return (
        <ConfigProvider locale={viVN} theme={{
            token: {
                colorPrimary: "#b91c1c",
                colorLink: "#b91c1c",
                colorLinkHover: "#991b1b",
                colorBgBase: "#ffffff",
                colorTextBase: "#0f172a",
                colorBorder: "#d6d3d1",
                borderRadius: 10,
                controlHeight: 42,
                fontFamily: "var(--font-plus-jakarta), sans-serif"
            },
            components: {
                Form: { itemMarginBottom: 20 },
                Table: {
                    headerBg: "#fafaf9",
                    headerColor: "#334155",
                    borderColor: "#e7e5e4",
                    rowHoverBg: "#fefce8"
                },
                Segmented: {
                    trackBg: "#f5f5f4",
                    itemSelectedBg: "#ffffff",
                    itemSelectedColor: "#b91c1c"
                },
                Button: {
                    borderRadius: 10,
                    fontWeight: 600
                }
            }
        }}>
            <App>
                <div
                    className="relative flex min-h-screen flex-col bg-[#fdfbf7] font-sans text-slate-900 antialiased [letter-spacing:0] [&_.ant-input]:!text-base sm:[&_.ant-input]:!text-sm"
                    style={{
                        fontFamily: "var(--font-plus-jakarta), sans-serif",
                        backgroundImage:
                            "radial-gradient(circle at 8% 0%, rgba(185, 28, 28, 0.06), transparent 34%), radial-gradient(circle at 92% 0%, rgba(15, 118, 110, 0.08), transparent 36%)"
                    }}
                >
                    <header className="sticky top-0 z-40 border-b border-amber-200/70 bg-white/95 shadow-xs shadow-stone-200/50 backdrop-blur-xl">
                        {/* Cần Thơ & MTTQ Việt Nam tri-tone top accent stripe */}
                        <div className="h-1.5 w-full bg-gradient-to-r from-[#991b1b] via-[#d97706] to-[#0f766e]" aria-hidden="true" />
                        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-x-5 gap-y-3 px-4 py-3 sm:px-6 lg:px-8">
                            <Link href={basePath} className="group flex min-w-0 items-center gap-3 !text-slate-900">
                                <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-red-50 p-0.5 shadow-sm ring-1 ring-amber-300/80 transition-transform duration-200 group-hover:scale-[1.04]">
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
                                    <strong className="block text-sm font-bold uppercase tracking-tight text-[#991b1b] sm:text-base">
                                        Bản đồ An sinh Xã hội số
                                    </strong>
                                    <span className="block text-xs font-semibold text-teal-800">
                                        Ủy ban Mặt trận Tổ quốc Việt Nam TP. Cần Thơ
                                    </span>
                                </span>
                            </Link>

                            <nav aria-label="Điều hướng an sinh" className="grid w-full grid-cols-3 gap-1 rounded-xl bg-stone-100/90 p-1 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
                                {links.map(({ href, label }) => {
                                    const isActive = href === basePath
                                        ? pathname === basePath || pathname === `${basePath}/ban-do`
                                        : pathname === href || pathname.startsWith(`${href}/`);
                                    return (
                                        <Link
                                            key={href}
                                            href={href}
                                            aria-current={isActive ? "page" : undefined}
                                            className={`inline-flex min-h-9 items-center justify-center rounded-lg px-2.5 py-1.5 text-center text-xs font-semibold transition-all duration-150 sm:px-4 sm:text-sm ${
                                                isActive
                                                    ? "!bg-white !text-[#b91c1c] shadow-xs ring-1 ring-red-200/80"
                                                    : "!text-slate-600 hover:!bg-white/75 hover:!text-[#b91c1c]"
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
                                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl !bg-gradient-to-r !from-[#991b1b] !to-[#b91c1c] px-4 text-center text-xs font-semibold !text-white shadow-sm shadow-red-900/20 transition-all duration-150 hover:!from-[#7f1d1d] hover:!to-[#991b1b] hover:shadow-md sm:px-5 sm:text-sm"
                                >
                                    <LogIn size={15} />
                                    <span>Đăng nhập</span>
                                </Link>
                            </div>
                        </div>
                    </header>

                    <main className="mx-auto w-full min-w-0 max-w-[1600px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
                        {!hidePageHeader ? (
                            <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-200/70 bg-white/95 px-5 py-4 shadow-xs backdrop-blur-sm sm:px-6">
                                <div className="min-w-0 space-y-1">
                                    {badge ? (
                                        <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#b91c1c] ring-1 ring-red-100">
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
                                        className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-stone-200 !bg-stone-50 px-3.5 text-sm font-semibold !text-slate-700 transition-colors hover:border-red-200 hover:!bg-red-50 hover:!text-[#b91c1c]"
                                    >
                                        <ArrowLeft size={16} />
                                        <span>Trang chủ &amp; Bản đồ</span>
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
