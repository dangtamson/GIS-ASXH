import PoorFundSheet from "@/components/PoorFundSheet";
import TargetDetailSheet from "@/components/TargetDetailSheet";
import TopBar from "@/components/TopBar";
import { publicApi } from "@/services/api";
import { openUrlInApp } from "@/services/zalo";
import type {
  PublicDispatch,
  PublicOverview,
  PublicProgram,
  PublicProgramNews,
  PublicTarget
} from "@/types/social-assistance";
import {
  formatCompactVnd,
  formatDateVi,
  getCategoryLabel,
  resolveTargetCoverImage,
  resolveTargetStatusMeta
} from "@/utils/format";
import {
  ArrowRight,
  Calendar,
  FileText,
  FolderHeart,
  HandHeart,
  HeartHandshake,
  Landmark,
  MapPin,
  MapPinned,
  Newspaper,
  Sparkles
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Page, Spinner, useNavigate } from "zmp-ui";

const HERO_SLIDES = [
  { src: "./images/cantho/cantho-banner-800.webp", caption: "Cầu Cần Thơ" },
  { src: "./images/cantho/cantho-banner-2-800.webp", caption: "Bến Ninh Kiều" },
  { src: "./images/cantho/cantho-banner-3-800.webp", caption: "Cầu Trần Hoàng Na" },
  { src: "./images/cantho/cantho-banner-4-800.webp", caption: "Chợ nổi Cái Răng" }
];

export default function HomePage() {
  const navigate = useNavigate();
  const [slideIdx, setSlideIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<PublicOverview | null>(null);
  const [programs, setPrograms] = useState<PublicProgram[]>([]);
  const [targets, setTargets] = useState<PublicTarget[]>([]);
  const [newsList, setNewsList] = useState<PublicProgramNews[]>([]);
  const [dispatches, setDispatches] = useState<PublicDispatch[]>([]);
  const [fundSheetOpen, setFundSheetOpen] = useState(false);
  const [selectedTarget, setSelectedTarget] = useState<PublicTarget | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      publicApi.getOverview(),
      publicApi.getPrograms(),
      publicApi.getTargets(),
      publicApi.getProgramNews(),
      publicApi.getDispatches()
    ]).then(([ovRes, progRes, tgtRes, newsRes, dispRes]) => {
      if (!active) return;
      if (ovRes.status === "fulfilled") setOverview(ovRes.value);
      if (progRes.status === "fulfilled") setPrograms(progRes.value);
      if (tgtRes.status === "fulfilled") setTargets(tgtRes.value);
      if (newsRes.status === "fulfilled") setNewsList(newsRes.value);
      if (dispRes.status === "fulfilled") setDispatches(dispRes.value);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const fundAccounts = useMemo(() => {
    if (overview?.fundAccounts && overview.fundAccounts.length > 0) return overview.fundAccounts;
    if (overview?.fundAccount) return [overview.fundAccount];
    return [];
  }, [overview]);

  const stats = overview?.communityStats;

  return (
    <Page hideScrollbar className="zma-safe-bottom-page bg-[#fdfaf7]">
      <TopBar
        title="BẢN ĐỒ AN SINH XÃ HỘI SỐ"
        subtitle="Ủy ban MTTQ Việt Nam TP. Cần Thơ"
      />

      <main className="mx-auto max-w-lg space-y-4 px-3.5 pt-3">
        {/* Compact Rotating Hero Banner */}
        <section className="relative h-44 overflow-hidden rounded-2xl shadow-md">
          {HERO_SLIDES.map((slide, idx) => (
            <img
              key={slide.src}
              src={slide.src}
              alt={slide.caption}
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
                idx === slideIdx ? "opacity-100" : "opacity-0"
              }`}
            />
          ))}
          <div className="absolute inset-0 bg-gradient-to-t from-[#2a0904]/90 via-[#4a1208]/45 to-black/15" />
          <div className="relative z-10 flex h-full flex-col justify-between p-3.5 text-white">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-0.5 text-[10.5px] font-bold backdrop-blur-md">
                <Sparkles size={11} className="text-amber-300" />
                Kết nối an sinh số
              </span>
              <span className="rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-semibold backdrop-blur-xs">
                {HERO_SLIDES[slideIdx]?.caption}
              </span>
            </div>
            <div>
              <h2 className="m-0 text-base font-extrabold leading-snug text-white drop-shadow-sm">
                Chung tay vì cộng đồng TP. Cần Thơ
              </h2>
              <p className="m-0 mt-0.5 text-[11.5px] leading-4 text-orange-50/95 drop-shadow-xs">
                Công khai chương trình vận động, đối tượng cần trợ giúp và tiếp nhận ủng hộ minh bạch.
              </p>
            </div>
          </div>
        </section>

        {/* 3 Primary Quick Actions (matching Homepage 2-way Connection) */}
        <section className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => navigate("/request")}
            className="relative flex flex-col items-start justify-between overflow-hidden rounded-2xl border border-rose-200/90 bg-white p-3 text-left shadow-xs active:scale-[0.98]"
          >
            <img
              src="./images/cantho/trong-dong.webp"
              alt=""
              className="pointer-events-none absolute -right-5 -top-5 h-16 w-16 opacity-20"
            />
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[#dc2626] to-[#991b1b] text-white shadow-xs">
              <HeartHandshake size={18} />
            </span>
            <div className="mt-2.5">
              <strong className="block text-[11.5px] font-extrabold leading-snug text-slate-900">
                Đề nghị hỗ trợ
              </strong>
              <span className="mt-0.5 block text-[10px] text-slate-500">Gửi hồ sơ &amp; ảnh</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate("/pledge", { animate: false })}
            className="relative flex flex-col items-start justify-between overflow-hidden rounded-2xl border border-orange-200/90 bg-white p-3 text-left shadow-xs active:scale-[0.98]"
          >
            <img
              src="./images/cantho/trong-dong.webp"
              alt=""
              className="pointer-events-none absolute -right-5 -top-5 h-16 w-16 opacity-20"
            />
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[#c2410c] to-[#9a2810] text-white shadow-xs">
              <HandHeart size={18} />
            </span>
            <div className="mt-2.5">
              <strong className="block text-[11.5px] font-extrabold leading-snug text-slate-900">
                Đăng ký ủng hộ
              </strong>
              <span className="mt-0.5 block text-[10px] text-slate-500">Tiền mặt / Hiện vật</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setFundSheetOpen(true)}
            className="relative flex flex-col items-start justify-between overflow-hidden rounded-2xl border border-amber-200/90 bg-white p-3 text-left shadow-xs active:scale-[0.98]"
          >
            <img
              src="./images/cantho/trong-dong.webp"
              alt=""
              className="pointer-events-none absolute -right-5 -top-5 h-16 w-16 opacity-20"
            />
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[#d97706] to-[#92400e] text-white shadow-xs">
              <Landmark size={18} />
            </span>
            <div className="mt-2.5">
              <strong className="block text-[11.5px] font-extrabold leading-snug text-slate-900">
                Quỹ Vì người nghèo
              </strong>
              <span className="mt-0.5 block text-[10px] text-slate-500">STK &amp; Mã QR</span>
            </div>
          </button>
        </section>

        {/* Live Community Stats Strip + Map Shortcut */}
        <section className="overflow-hidden rounded-2xl border border-orange-200/80 bg-white shadow-xs">
          <div className="grid grid-cols-4 divide-x divide-orange-100 px-1 py-2.5 text-center">
            <div>
              <p className="m-0 text-sm font-extrabold text-[#b93815]">{stats?.activeProgramsCount ?? programs.length}</p>
              <p className="m-0 text-[10px] font-medium text-slate-500">Chương trình</p>
            </div>
            <div>
              <p className="m-0 text-sm font-extrabold text-rose-700">{targets.length}</p>
              <p className="m-0 text-[10px] font-medium text-slate-500">Đối tượng</p>
            </div>
            <div>
              <p className="m-0 text-sm font-extrabold text-emerald-700">
                {formatCompactVnd(stats?.totalRaisedAmount ?? 0)}
              </p>
              <p className="m-0 text-[10px] font-medium text-slate-500">Đã vận động</p>
            </div>
            <div>
              <p className="m-0 text-sm font-extrabold text-teal-700">{dispatches.length}</p>
              <p className="m-0 text-[10px] font-medium text-slate-500">Công văn</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate("/map", { animate: false })}
            className="flex w-full items-center justify-between border-0 border-t border-orange-100 bg-gradient-to-r from-orange-50/90 to-amber-50/70 px-3.5 py-2.5 text-left active:bg-orange-100/70"
          >
            <span className="flex items-center gap-2 text-xs font-bold text-[#9a2810]">
              <MapPinned size={16} />
              Khám phá Bản đồ số An sinh 103 xã, phường
            </span>
            <ArrowRight size={15} className="text-[#b93815]" />
          </button>
        </section>

        {loading ? (
          <div className="flex justify-center py-10">
            <Spinner />
          </div>
        ) : (
          <>
            {/* Section 1: Programs */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-orange-100 text-[#b93815]">
                    <FolderHeart size={15} />
                  </span>
                  <h3 className="m-0 text-sm font-extrabold text-slate-900">Chương trình vận động</h3>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/programs", { animate: false })}
                  className="inline-flex items-center gap-1 border-0 bg-transparent text-xs font-bold text-[#b93815]"
                >
                  Xem tất cả <ArrowRight size={13} />
                </button>
              </div>

              <div className="space-y-2.5">
                {programs.slice(0, 3).map((program) => {
                  const budget = program.targetEstimatedBudget ?? 0;
                  const raised = program.totalRaisedAmount ?? program.confirmedPledgeAmount ?? 0;
                  const pct = budget > 0 ? Math.min(100, Math.round((raised / budget) * 100)) : 0;
                  return (
                    <article
                      key={program.id}
                      onClick={() => navigate(`/programs/${program.id}`)}
                      className={`overflow-hidden rounded-2xl border bg-white p-3.5 shadow-xs active:scale-[0.99] ${
                        program.isFeatured ? "border-amber-300 ring-1 ring-amber-200/70" : "border-orange-200/70"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {program.isFeatured ? (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-bold text-amber-900">
                              ★ Nổi bật
                            </span>
                          ) : null}
                          <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[10.5px] font-semibold text-[#9a2810]">
                            {getCategoryLabel(program.category)}
                          </span>
                        </div>
                        <span className="text-[10.5px] text-slate-400">
                          {formatDateVi(program.startDate)} – {formatDateVi(program.endDate)}
                        </span>
                      </div>

                      <h4 className="m-0 mt-2 line-clamp-2 text-sm font-extrabold text-slate-900">
                        {program.title}
                      </h4>
                      <p className="m-0 mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
                        {program.publicDescription}
                      </p>

                      {budget > 0 ? (
                        <div className="mt-2.5 space-y-1">
                          <div className="flex justify-between text-[11px]">
                            <span className="font-bold text-emerald-700">Đã nhận: {formatCompactVnd(raised)}</span>
                            <span className="font-semibold text-slate-500">Nhu cầu: {formatCompactVnd(budget)}</span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#b93815] to-emerald-600"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      ) : null}

                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                        <span className="text-xs font-semibold text-[#9a2810]">Xem chi tiết →</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/pledge?programId=${encodeURIComponent(program.id)}`);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border-0 bg-[#c81e1e] px-3 py-1.5 text-xs font-bold text-white shadow-xs active:scale-95"
                        >
                          <HandHeart size={13} />
                          Ủng hộ ngay
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            {/* Section 2: Support Targets */}
            {targets.length > 0 ? (
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="grid h-7 w-7 place-items-center rounded-lg bg-rose-100 text-rose-700">
                      <MapPin size={15} />
                    </span>
                    <h3 className="m-0 text-sm font-extrabold text-slate-900">Đối tượng cần hỗ trợ</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate("/map", { animate: false })}
                    className="inline-flex items-center gap-1 border-0 bg-transparent text-xs font-bold text-rose-700"
                  >
                    Bản đồ ({targets.length}) <ArrowRight size={13} />
                  </button>
                </div>

                <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
                  {targets.slice(0, 8).map((target) => {
                    const cover = resolveTargetCoverImage(target);
                    const statusMeta = resolveTargetStatusMeta(target);
                    return (
                      <article
                        key={target.id}
                        onClick={() => setSelectedTarget(target)}
                        className="w-60 shrink-0 overflow-hidden rounded-2xl border border-rose-200/70 bg-white shadow-xs active:scale-[0.98]"
                      >
                        <div className="relative h-28 bg-slate-100">
                          <img src={cover.url} alt={target.name} className="h-full w-full object-cover" />
                          <span
                            className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-bold backdrop-blur-md ${statusMeta.badgeClass}`}
                          >
                            {statusMeta.label}
                          </span>
                        </div>
                        <div className="p-3">
                          <span className="text-[10.5px] font-bold text-[#9a2810]">{target.targetType}</span>
                          <h4 className="m-0 mt-0.5 line-clamp-1 text-xs font-extrabold text-slate-900">
                            {target.name}
                          </h4>
                          <p className="m-0 mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                            {target.wardName || target.address || "TP. Cần Thơ"}
                          </p>
                          {target.estimatedBudget ? (
                            <p className="m-0 mt-1.5 text-xs font-extrabold text-[#b91c1c]">
                              {formatCompactVnd(target.estimatedBudget)}
                            </p>
                          ) : null}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ) : null}

            {/* Section 3: Implementation News */}
            {newsList.length > 0 ? (
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="grid h-7 w-7 place-items-center rounded-lg bg-amber-100 text-amber-800">
                      <Newspaper size={15} />
                    </span>
                    <h3 className="m-0 text-sm font-extrabold text-slate-900">Tin tức triển khai</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate("/news", { animate: false })}
                    className="inline-flex items-center gap-1 border-0 bg-transparent text-xs font-bold text-amber-800"
                  >
                    Xem tất cả <ArrowRight size={13} />
                  </button>
                </div>

                <div className="space-y-2">
                  {newsList.slice(0, 3).map((news) => {
                    const thumb = news.photos?.[0]?.previewUrl;
                    return (
                      <article
                        key={news.id}
                        onClick={() => navigate(`/news/${news.id}`)}
                        className="flex gap-3 rounded-2xl border border-amber-200/70 bg-white p-3 shadow-xs active:scale-[0.99]"
                      >
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={news.title}
                            className="h-20 w-24 shrink-0 rounded-xl border border-slate-100 object-cover"
                          />
                        ) : null}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-[10.5px] text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <Calendar size={11} />
                              {formatDateVi(news.publishedDate)}
                            </span>
                            {news.locationText ? <span className="truncate">· {news.locationText}</span> : null}
                          </div>
                          <h4 className="m-0 mt-1 line-clamp-2 text-xs font-extrabold leading-snug text-slate-900">
                            {news.title}
                          </h4>
                          {news.summary ? (
                            <p className="m-0 mt-1 line-clamp-2 text-[11px] text-slate-500">{news.summary}</p>
                          ) : null}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ) : null}

            {/* Section 4: Official Support Dispatches */}
            {dispatches.length > 0 ? (
              <section className="space-y-2.5 pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="grid h-7 w-7 place-items-center rounded-lg bg-teal-100 text-teal-800">
                      <FileText size={15} />
                    </span>
                    <h3 className="m-0 text-sm font-extrabold text-slate-900">Công văn hỗ trợ công khai</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate("/news?tab=dispatches", { animate: false })}
                    className="inline-flex items-center gap-1 border-0 bg-transparent text-xs font-bold text-teal-800"
                  >
                    Xem tất cả ({dispatches.length}) <ArrowRight size={13} />
                  </button>
                </div>

                <div className="space-y-2">
                  {dispatches.slice(0, 3).map((d) => {
                    const firstFile = d.files?.[0];
                    return (
                      <article
                        key={d.id}
                        className="rounded-2xl border border-teal-200/70 bg-white p-3 shadow-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[10.5px] font-bold text-teal-800">
                            Số: {d.documentNumber}
                          </span>
                          <span className="text-[10.5px] text-slate-400">{formatDateVi(d.documentDate)}</span>
                        </div>
                        <h4 className="m-0 mt-1.5 line-clamp-2 text-xs font-bold leading-snug text-slate-900">
                          {d.title}
                        </h4>
                        {firstFile ? (
                          <button
                            type="button"
                            onClick={() => void openUrlInApp(publicApi.getDispatchFileUrl(d.id, firstFile.uuid))}
                            className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50/70 px-2.5 py-1 text-[11px] font-bold text-teal-800 active:scale-95"
                          >
                            <FileText size={12} />
                            <span className="max-w-[220px] truncate">{firstFile.fileName}</span>
                          </button>
                        ) : null}
                      </article>
                    );
                  })}
                </div>
              </section>
            ) : null}
          </>
        )}
      </main>

      <PoorFundSheet
        visible={fundSheetOpen}
        onClose={() => setFundSheetOpen(false)}
        accounts={fundAccounts}
      />

      <TargetDetailSheet
        target={selectedTarget}
        onClose={() => setSelectedTarget(null)}
      />
    </Page>
  );
}
