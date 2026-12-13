import ThemeTogglerTwo from "@/components/common/ThemeTogglerTwo";
import { ThemeProvider } from "@/context/ThemeContext";
import { HandHeart, MapPinned, ShieldCheck, Sparkles } from "lucide-react";
import Image from "next/image";
import React from "react";

const COMMUNITY_PILLARS = [
  {
    icon: MapPinned,
    title: "Bản đồ số TP. Cần Thơ",
    description: "Theo dõi không gian an sinh xã hội trực quan đến từng xã/phường.",
    accent: "from-amber-400/25 to-yellow-500/25 text-amber-200",
  },
  {
    icon: HandHeart,
    title: "Vận động & Kết nối",
    description: "Đăng nhu cầu chương trình vận động, kết nối doanh nghiệp & nhà hảo tâm.",
    accent: "from-emerald-400/25 to-teal-500/25 text-emerald-200",
  },
  {
    icon: ShieldCheck,
    title: "Công khai & Minh bạch",
    description: "Công khai công văn hỗ trợ và số liệu tổng hợp, bảo vệ dữ liệu công dân.",
    accent: "from-rose-400/25 to-red-500/25 text-rose-200",
  },
];

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      className="relative z-1 min-h-screen overflow-hidden bg-slate-50 font-sans text-slate-900 antialiased dark:bg-slate-950 dark:text-slate-100"
      style={{
        fontFamily: "var(--font-plus-jakarta), sans-serif",
        backgroundImage:
          "radial-gradient(circle at 10% 8%, rgba(185, 28, 28, 0.08), transparent 36%), radial-gradient(circle at 86% 90%, rgba(15, 118, 110, 0.08), transparent 34%)",
      }}
    >
      <ThemeProvider>
        <div className="relative flex min-h-screen flex-col lg:flex-row">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#991b1b] via-[#d97706] to-[#0f766e] lg:hidden" aria-hidden="true" />

          <div className="pointer-events-none absolute inset-0 lg:hidden" aria-hidden="true">
            <div className="absolute -right-14 -top-14 h-56 w-56 rounded-full bg-blue-500/10 blur-3xl" />
            <div className="absolute -left-14 bottom-12 h-56 w-56 rounded-full bg-emerald-500/10 blur-3xl" />
            <div
              className="absolute inset-0 opacity-35"
              style={{
                backgroundImage:
                  "linear-gradient(to right, rgba(148,163,184,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.12) 1px, transparent 1px)",
                backgroundSize: "40px 40px",
              }}
            />
          </div>

          {children}

          <aside className="relative hidden overflow-hidden border-l border-white/10 bg-[#0c2d3e] lg:flex lg:w-[52%] lg:flex-col xl:w-[56%]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/cantho/cantho-banner.jpg"
              alt="Thành phố Cần Thơ - Cầu Cần Thơ và Bến Ninh Kiều"
              className="absolute inset-0 h-full w-full object-cover object-center opacity-80"
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "linear-gradient(155deg, rgba(10, 35, 52, 0.84) 0%, rgba(14, 52, 72, 0.62) 48%, rgba(15, 76, 92, 0.72) 100%)",
              }}
              aria-hidden="true"
            />

            <div className="relative z-10 flex h-full flex-col justify-between px-10 py-10 text-white xl:px-14 xl:py-12">
              <div className="flex items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2.5 rounded-full bg-white/12 py-1.5 pl-1.5 pr-4 text-xs font-semibold text-amber-100 ring-1 ring-amber-300/35 backdrop-blur-md">
                  <Image
                    src="/images/logo/mttq-logo.png"
                    alt="Ủy ban MTTQ Việt Nam TP. Cần Thơ"
                    width={28}
                    height={28}
                    unoptimized
                    className="h-7 w-7 rounded-full object-contain"
                  />
                  <span>Ủy ban MTTQ Việt Nam TP. Cần Thơ</span>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-400/20 px-3 py-1 text-xs font-semibold text-teal-100 ring-1 ring-teal-300/30 backdrop-blur-md">
                  <Sparkles size={13} className="text-amber-300" />
                  Thành phố Cần Thơ
                </span>
              </div>

              <div className="my-auto space-y-8 py-8">
                <div className="space-y-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-200/95">
                    Nền tảng điều hành &amp; kết nối nguồn lực
                  </p>
                  <h2 className="text-3xl font-bold tracking-tight text-white xl:text-5xl">
                    Bản đồ An sinh Xã hội số
                  </h2>
                  <p className="max-w-xl text-sm leading-7 text-amber-50/90 xl:text-base">
                    Số hóa bản đồ không gian an sinh xã hội TP. Cần Thơ, đăng tải chương trình vận động và công khai đầy đủ thông tin hỗ trợ đến từng địa bàn.
                  </p>
                </div>

                <div className="grid max-w-2xl gap-3.5 sm:grid-cols-3">
                  {COMMUNITY_PILLARS.map(({ icon: Icon, title, description, accent }) => (
                    <div
                      key={title}
                      className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-md"
                    >
                      <span className={`grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br ${accent}`}>
                        <Icon size={19} />
                      </span>
                      <h3 className="mt-3.5 text-sm font-bold text-white">{title}</h3>
                      <p className="mt-1.5 text-xs leading-5 text-sky-100/80">{description}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/12 pt-5 text-xs text-sky-100/70">
                <span>An sinh cộng đồng · Nền tảng số</span>
                <span>Minh bạch · Kịp thời · Vì cộng đồng</span>
              </div>
            </div>
          </aside>

          <div className="fixed bottom-6 right-6 z-50 hidden sm:block">
            <ThemeTogglerTwo />
          </div>
        </div>
      </ThemeProvider>
    </div>
  );
}
