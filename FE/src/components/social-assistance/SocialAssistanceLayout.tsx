"use client";

import { App, Breadcrumb, ConfigProvider, Drawer } from "antd";
import viVN from "antd/locale/vi_VN";
import {
    ArrowLeft,
    FileText,
    FolderHeart,
    HandHeart,
    HeartHandshake,
    Home,
    LogIn,
    MapPinned,
    Menu,
    ShieldCheck,
    SlidersHorizontal,
    Sparkles,
    X,
    type LucideIcon
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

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
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-orange-50 text-[#b93815] ring-1 ring-orange-200/80">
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
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const basePath = `/an-sinh/${encodeURIComponent(slug)}`;
    const links: Array<{ href: string; label: string; icon: LucideIcon }> = [
        { href: basePath, label: "Trang chủ", icon: Home },
        { href: `${basePath}/ban-do`, label: "Bản đồ số", icon: MapPinned },
        { href: `${basePath}/chuong-trinh`, label: "Chương trình vận động", icon: FolderHeart },
        { href: `${basePath}/phan-bo`, label: "Công văn hỗ trợ", icon: FileText }
    ];
    const mobileBottomItems: Array<{ href: string; label: string; icon: LucideIcon; isCenter?: boolean }> = [
        { href: basePath, label: "Trang chủ", icon: Home },
        { href: `${basePath}/chuong-trinh`, label: "Vận động", icon: FolderHeart },
        { href: `${basePath}/ban-do`, label: "Bản đồ", icon: MapPinned, isCenter: true },
        { href: `${basePath}/phan-bo`, label: "Công văn", icon: FileText },
        { href: `${basePath}/ung-ho`, label: "Ủng hộ", icon: HandHeart }
    ];

    const isRouteActive = (href: string) =>
        href === basePath ? pathname === basePath : pathname === href || pathname.startsWith(`${href}/`);
    return (
        <ConfigProvider locale={viVN} theme={{
            token: {
                colorPrimary: "#b93815",
                colorLink: "#b93815",
                colorLinkHover: "#93290e",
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
                    headerBg: "#faf7f5",
                    headerColor: "#334155",
                    borderColor: "#e7e0da",
                    rowHoverBg: "#fff7ed"
                },
                Segmented: {
                    trackBg: "#f5f0ec",
                    itemSelectedBg: "#ffffff",
                    itemSelectedColor: "#b93815"
                },
                Button: {
                    borderRadius: 10,
                    fontWeight: 600
                }
            }
        }}>
            <App>
                <div
                    className="relative flex min-h-screen flex-col bg-[#fdfaf7] font-sans text-slate-900 antialiased [letter-spacing:0] [&_.ant-input]:!text-base sm:[&_.ant-input]:!text-sm"
                    style={{
                        fontFamily: "var(--font-plus-jakarta), sans-serif",
                        backgroundImage:
                            "radial-gradient(circle at 12% 0%, rgba(185, 56, 21, 0.055), transparent 38%), radial-gradient(circle at 88% 0%, rgba(217, 119, 6, 0.055), transparent 34%)"
                    }}
                >
                    <header className="sticky top-0 z-40 border-b border-orange-200/60 bg-white/95 shadow-xs shadow-orange-950/5 backdrop-blur-xl">
                        {/* Refined MTTQ Crimson · Red-Orange · Gold accent line */}
                        <div className="h-1 w-full bg-gradient-to-r from-[#991b1b] via-[#c2410c] to-[#d97706]" aria-hidden="true" />
                        <div className="mx-auto flex max-w-[1600px] flex-nowrap items-center justify-between gap-2 px-3 py-2 sm:gap-4 sm:px-6 sm:py-2.5 lg:px-8 lg:py-3">
                            <Link href={basePath} className="group flex min-w-0 flex-1 items-center gap-2.5 !text-slate-900 sm:gap-3 lg:flex-initial">
                                <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full bg-amber-50/80 p-0.5 shadow-xs ring-1 ring-amber-300/80 transition-transform duration-200 group-hover:scale-[1.04] sm:h-10 sm:w-10 lg:h-11 lg:w-11">
                                    <Image
                                        src="/images/logo/mttq-logo.png"
                                        alt="Biểu tượng Ủy ban MTTQ Việt Nam TP. Cần Thơ"
                                        width={40}
                                        height={40}
                                        unoptimized
                                        className="h-8 w-8 object-contain sm:h-9 sm:w-9 lg:h-10 lg:w-10"
                                        priority
                                    />
                                </span>
                                <span className="min-w-0">
                                    <strong className="block truncate text-[13px] font-bold uppercase leading-tight tracking-tight text-[#7c1d12] sm:text-sm lg:text-base">
                                        Bản đồ An sinh Xã hội số
                                    </strong>
                                    <span className="block truncate text-[11px] font-semibold leading-tight text-[#c2410c] sm:text-xs">
                                        <span className="sm:hidden">Ủy ban MTTQ TP. Cần Thơ</span>
                                        <span className="hidden sm:inline">Ủy ban Mặt trận Tổ quốc Việt Nam TP. Cần Thơ</span>
                                    </span>
                                </span>
                            </Link>

                            {/* Desktop Navigation */}
                            <nav aria-label="Điều hướng an sinh" className="hidden shrink-0 items-center gap-1 rounded-xl bg-orange-50/80 p-1 ring-1 ring-orange-200/50 lg:flex">
                                {links.map(({ href, label }) => {
                                    const isActive = isRouteActive(href);
                                    return (
                                        <Link
                                            key={href}
                                            href={href}
                                            aria-current={isActive ? "page" : undefined}
                                            className={`inline-flex min-h-9 items-center justify-center whitespace-nowrap rounded-lg px-3.5 py-1.5 text-center text-sm font-semibold transition-all duration-150 xl:px-4 ${
                                                isActive
                                                    ? "!bg-white !text-[#b93815] shadow-xs ring-1 ring-orange-200/80"
                                                    : "!text-slate-600 hover:!bg-white/80 hover:!text-[#b93815]"
                                            }`}
                                        >
                                            {label}
                                        </Link>
                                    );
                                })}
                            </nav>

                            {/* Desktop Login Button */}
                            <div className="hidden shrink-0 items-center justify-end lg:flex">
                                <Link
                                    href="/signin"
                                    className="inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl !bg-gradient-to-r !from-[#9a2810] !to-[#c84b18] px-4 text-center text-sm font-semibold !text-white shadow-sm shadow-orange-950/15 transition-all duration-150 hover:!from-[#7c1f0c] hover:!to-[#a63b10] hover:shadow-md xl:px-5"
                                >
                                    <LogIn size={15} />
                                    <span>Đăng nhập</span>
                                </Link>
                            </div>

                            {/* Mobile / Tablet Compact Menu Button */}
                            <div className="flex shrink-0 items-center gap-1.5 lg:hidden">
                                <button
                                    type="button"
                                    aria-label={mobileMenuOpen ? "Đóng menu điều hướng" : "Mở menu điều hướng"}
                                    aria-expanded={mobileMenuOpen}
                                    onClick={() => setMobileMenuOpen((prev) => !prev)}
                                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-orange-200/80 bg-orange-50/70 text-[#9a2810] transition-colors hover:border-[#b93815] hover:bg-orange-100/70 hover:text-[#7c1d12]"
                                >
                                    {mobileMenuOpen ? <X size={19} /> : <Menu size={19} />}
                                </button>
                            </div>
                        </div>
                    </header>

                    {/* Mobile / Tablet Slide-out Navigation Drawer */}
                    <Drawer
                        open={mobileMenuOpen}
                        onClose={() => setMobileMenuOpen(false)}
                        placement="right"
                        size={300}
                        zIndex={1200}
                        title={
                            <div className="flex items-center gap-2.5 pr-2">
                                <Image
                                    src="/images/logo/mttq-logo.png"
                                    alt="Ủy ban MTTQ Việt Nam TP. Cần Thơ"
                                    width={30}
                                    height={30}
                                    unoptimized
                                    className="h-7 w-7 shrink-0 object-contain"
                                />
                                <div className="min-w-0">
                                    <p className="!m-0 truncate text-xs font-bold uppercase text-[#7c1d12]">
                                        Bản đồ An sinh số
                                    </p>
                                    <p className="!m-0 truncate text-[11px] font-semibold text-[#c2410c]">
                                        MTTQ TP. Cần Thơ
                                    </p>
                                </div>
                            </div>
                        }
                        styles={{
                            body: { padding: "14px 16px" },
                            header: { padding: "12px 16px" }
                        }}
                        footer={
                            <Link
                                href="/signin"
                                onClick={() => setMobileMenuOpen(false)}
                                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl !bg-gradient-to-r !from-[#9a2810] !to-[#c84b18] px-4 text-sm font-semibold !text-white shadow-xs transition hover:!from-[#7c1f0c] hover:!to-[#a63b10]"
                            >
                                <LogIn size={16} />
                                <span>Đăng nhập cán bộ</span>
                            </Link>
                        }
                    >
                        <div className="space-y-5">
                            <div>
                                <p className="!mb-2 px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                    Điều hướng cổng thông tin
                                </p>
                                <nav aria-label="Điều hướng di động" className="space-y-1">
                                    {links.map(({ href, label, icon: NavIcon }) => {
                                        const isActive = isRouteActive(href);
                                        return (
                                            <Link
                                                key={href}
                                                href={href}
                                                aria-current={isActive ? "page" : undefined}
                                                onClick={() => setMobileMenuOpen(false)}
                                                className={`flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                                                    isActive
                                                        ? "!bg-orange-50 !text-[#b93815] ring-1 ring-orange-200/80"
                                                        : "!text-slate-700 hover:!bg-orange-50/60 hover:!text-[#b93815]"
                                                }`}
                                            >
                                                <NavIcon size={17} className={isActive ? "text-[#c2410c]" : "text-slate-400"} />
                                                <span>{label}</span>
                                            </Link>
                                        );
                                    })}
                                </nav>
                            </div>

                            <div className="border-t border-slate-100 pt-4">
                                <p className="!mb-2 px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                    Kết nối nhanh
                                </p>
                                <div className="space-y-2">
                                    <Link
                                        href={`${basePath}/dang-ky?source=WEBSITE`}
                                        onClick={() => setMobileMenuOpen(false)}
                                        className="flex min-h-11 items-center gap-3 rounded-xl border border-rose-200/90 !bg-rose-50/70 px-3.5 py-2.5 text-sm font-semibold !text-[#b91c1c] transition hover:!bg-rose-50"
                                    >
                                        <HeartHandshake size={17} className="shrink-0" />
                                        <span>Đề nghị hỗ trợ khó khăn</span>
                                    </Link>
                                    <Link
                                        href={`${basePath}/ung-ho`}
                                        onClick={() => setMobileMenuOpen(false)}
                                        className="flex min-h-11 items-center gap-3 rounded-xl border border-orange-200/90 !bg-orange-50/70 px-3.5 py-2.5 text-sm font-semibold !text-[#b93815] transition hover:!bg-orange-50"
                                    >
                                        <HandHeart size={17} className="shrink-0" />
                                        <span>Đăng ký ủng hộ trực tuyến</span>
                                    </Link>
                                </div>
                            </div>
                        </div>
                    </Drawer>

                    <main className="mx-auto w-full min-w-0 max-w-[1600px] flex-1 px-3 pb-24 pt-4 sm:px-6 sm:pb-24 sm:pt-6 lg:px-8 lg:py-8">
                        {!hidePageHeader ? (
                            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-orange-200/60 bg-white/95 px-4 py-3 shadow-xs backdrop-blur-sm sm:mb-6 sm:rounded-2xl sm:px-6 sm:py-4">
                                <div className="min-w-0 space-y-1">
                                    {badge ? (
                                        <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#b93815] ring-1 ring-orange-200/70">
                                            <Sparkles size={12} />
                                            {badge}
                                        </span>
                                    ) : null}
                                    <div className="flex min-w-0 items-center gap-2">
                                        <h1 className="min-w-0 text-lg font-bold tracking-tight text-slate-900 sm:text-2xl">{title}</h1>
                                        {pathname === basePath ? (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-semibold text-[#9a2810] ring-1 ring-orange-200/80">
                                                <ShieldCheck size={14} aria-label="Dữ liệu tổng hợp công khai" />
                                                <span className="hidden sm:inline">Công khai minh bạch</span>
                                            </span>
                                        ) : null}
                                    </div>
                                    {subtitle ? <p className="text-xs text-slate-500 sm:text-sm">{subtitle}</p> : null}
                                </div>
                                {pathname !== basePath ? (
                                    <Link
                                        href={basePath}
                                        className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-orange-200/80 !bg-orange-50/50 px-3 text-xs font-semibold !text-[#9a2810] transition-colors hover:border-[#b93815] hover:!bg-orange-50 hover:!text-[#b93815] sm:min-h-10 sm:gap-2 sm:px-3.5 sm:text-sm"
                                    >
                                        <ArrowLeft size={15} />
                                        <span>Về trang chủ</span>
                                    </Link>
                                ) : null}
                            </div>
                        ) : null}
                        {children}
                    </main>

                    {/* App-Style Mobile / Tablet Bottom Navigation Bar (Map Centered) */}
                    <nav
                        aria-label="Thanh điều hướng nhanh di động"
                        className="fixed inset-x-0 bottom-0 z-[1040] border-t border-orange-200/80 bg-white/95 shadow-[0_-4px_20px_rgba(124,29,18,0.08)] backdrop-blur-xl lg:hidden"
                        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
                    >
                        <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-end px-1 pb-1.5">
                            {mobileBottomItems.map(({ href, label, icon: ItemIcon, isCenter }) => {
                                const isActive = isRouteActive(href);
                                if (isCenter) {
                                    return (
                                        <Link
                                            key={href}
                                            href={href}
                                            aria-current={isActive ? "page" : undefined}
                                            className="group flex flex-col items-center justify-end gap-0.5"
                                        >
                                            <span
                                                className={`-mt-6 grid h-13 w-13 place-items-center rounded-full border-4 border-white shadow-lg transition-transform duration-150 group-active:scale-95 ${
                                                    isActive
                                                        ? "bg-gradient-to-br from-[#9a2810] to-[#d94e18] text-white shadow-orange-900/35 ring-2 ring-amber-300/80"
                                                        : "bg-gradient-to-br from-[#b93815] to-[#dc5820] text-white shadow-orange-900/25"
                                                }`}
                                            >
                                                <ItemIcon size={22} strokeWidth={2.2} />
                                            </span>
                                            <span
                                                className={`text-[10.5px] font-bold leading-tight ${
                                                    isActive ? "text-[#b93815]" : "text-slate-700"
                                                }`}
                                            >
                                                {label}
                                            </span>
                                        </Link>
                                    );
                                }

                                return (
                                    <Link
                                        key={href}
                                        href={href}
                                        aria-current={isActive ? "page" : undefined}
                                        className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1 transition-colors ${
                                            isActive
                                                ? "!text-[#b93815]"
                                                : "!text-slate-500 hover:!text-[#b93815]"
                                        }`}
                                    >
                                        <span
                                            className={`grid h-7 w-10 place-items-center rounded-full transition-colors ${
                                                isActive ? "bg-orange-50 text-[#b93815]" : ""
                                            }`}
                                        >
                                            <ItemIcon size={19} strokeWidth={isActive ? 2.3 : 1.9} />
                                        </span>
                                        <span className={`text-[10.5px] leading-tight ${isActive ? "font-bold" : "font-medium"}`}>
                                            {label}
                                        </span>
                                    </Link>
                                );
                            })}
                        </div>
                    </nav>
                </div>
            </App>
        </ConfigProvider>
    );
}
