import BottomNav from "@/components/BottomNav";
import TopBar from "@/components/TopBar";
import { publicApi } from "@/services/api";
import type { PublicProgram } from "@/types/social-assistance";
import {
  formatCompactVnd,
  formatDateVi,
  getCategoryLabel,
  NEED_CATEGORY_OPTIONS,
  normalizeVi
} from "@/utils/format";
import { HandHeart, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Page, Spinner, useNavigate } from "zmp-ui";

export default function ProgramsPage() {
  const navigate = useNavigate();
  const [programs, setPrograms] = useState<PublicProgram[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("");

  useEffect(() => {
    let active = true;
    publicApi
      .getPrograms()
      .then((items) => {
        if (active) setPrograms(items);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = normalizeVi(search);
    return programs.filter((p) => {
      if (category && p.category !== category) return false;
      if (!q) return true;
      return (
        normalizeVi(p.title).includes(q) ||
        normalizeVi(p.publicDescription || "").includes(q) ||
        normalizeVi(p.eligibilitySummary || "").includes(q)
      );
    });
  }, [category, programs, search]);

  const totals = useMemo(() => {
    let targetCount = 0;
    let totalBudget = 0;
    let totalRaised = 0;
    for (const p of programs) {
      targetCount += p.targetCount ?? 0;
      totalBudget += p.targetEstimatedBudget ?? 0;
      totalRaised += p.totalRaisedAmount ?? p.confirmedPledgeAmount ?? 0;
    }
    return { targetCount, totalBudget, totalRaised };
  }, [programs]);

  return (
    <Page className="zma-safe-bottom-page bg-[#fdfaf7]">
      <TopBar title="Chương trình vận động" subtitle="Ủy ban MTTQ Việt Nam TP. Cần Thơ" />

      <main className="mx-auto max-w-lg space-y-3 px-3.5 pt-3">
        {/* Compact Bronze Drum Summary Banner */}
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#6c190e] via-[#9a2810] to-[#c94a18] p-4 text-white shadow-sm">
          <img
            src="./images/cantho/trong-dong.webp"
            alt=""
            className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 opacity-25"
          />
          <p className="relative z-10 m-0 text-[10px] font-bold uppercase tracking-wider text-amber-200">
            Chung tay vì cộng đồng TP. Cần Thơ
          </p>
          <h2 className="relative z-10 m-0 mt-0.5 text-base font-extrabold text-white">
            Các chương trình đang vận động
          </h2>
          <p className="relative z-10 m-0 mt-2 text-[11px] font-semibold text-amber-100/95">
            {programs.length} chương trình · {totals.targetCount} đối tượng · Nhu cầu {formatCompactVnd(totals.totalBudget)} · Đã vận động{" "}
            {formatCompactVnd(totals.totalRaised)}
          </p>
        </section>

        {/* Search + Category Pills */}
        <div className="space-y-2">
          <div className="relative">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm chương trình vận động..."
              className="w-full rounded-xl border border-orange-200/80 bg-white py-2.5 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-[#b93815]"
            />
          </div>

          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setCategory("")}
              className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold ${
                !category
                  ? "border-[#b93815] bg-[#b93815] text-white"
                  : "border-orange-200 bg-white text-slate-600"
              }`}
            >
              Tất cả
            </button>
            {NEED_CATEGORY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setCategory(opt.value)}
                className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold ${
                  category === opt.value
                    ? "border-[#b93815] bg-[#b93815] text-white"
                    : "border-orange-200 bg-white text-slate-600"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Program Cards */}
        {loading ? (
          <div className="flex justify-center py-10">
            <Spinner />
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-orange-200 bg-white p-8 text-center text-xs text-slate-500">
            Không tìm thấy chương trình vận động phù hợp.
          </div>
        ) : (
          <div className="space-y-3 pb-2">
            {filtered.map((program) => {
              const budget = program.targetEstimatedBudget ?? 0;
              const raised = program.totalRaisedAmount ?? program.confirmedPledgeAmount ?? 0;
              const pct = budget > 0 ? Math.min(100, Math.round((raised / budget) * 100)) : 0;
              return (
                <article
                  key={program.id}
                  onClick={() => navigate(`/programs/${program.id}`)}
                  className={`rounded-2xl border bg-white p-3.5 shadow-xs active:scale-[0.99] ${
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

                  <h3 className="m-0 mt-2 text-sm font-extrabold leading-snug text-slate-900">
                    {program.title}
                  </h3>

                  <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10.5px] font-semibold">
                    {(program.targetCount ?? 0) > 0 ? (
                      <span className="rounded-md bg-rose-50 px-2 py-0.5 text-rose-700">
                        {program.targetCount} đối tượng
                      </span>
                    ) : null}
                    {(program.linkedDispatches?.length ?? 0) > 0 ? (
                      <span className="rounded-md bg-teal-50 px-2 py-0.5 text-teal-800">
                        {program.linkedDispatches?.length} công văn
                      </span>
                    ) : null}
                    {(program.newsCount ?? 0) > 0 ? (
                      <span className="rounded-md bg-amber-50 px-2 py-0.5 text-amber-800">
                        {program.newsCount} tin triển khai
                      </span>
                    ) : null}
                  </div>

                  <p className="m-0 mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
                    {program.publicDescription}
                  </p>

                  {budget > 0 ? (
                    <div className="mt-2.5 space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="font-bold text-emerald-700">Đã tiếp nhận: {formatCompactVnd(raised)}</span>
                        <span className="font-semibold text-slate-500">Dự kiến: {formatCompactVnd(budget)}</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#b93815] to-emerald-600"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  ) : null}

                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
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
        )}
      </main>

      <BottomNav />
    </Page>
  );
}
