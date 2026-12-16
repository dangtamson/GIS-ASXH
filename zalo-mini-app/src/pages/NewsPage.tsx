import BottomNav from "@/components/BottomNav";
import TopBar from "@/components/TopBar";
import { publicApi } from "@/services/api";
import { openUrlInApp } from "@/services/zalo";
import type { PublicDispatch, PublicProgramNews } from "@/types/social-assistance";
import { formatDateVi, normalizeVi } from "@/utils/format";
import { Calendar, ChevronRight, FileText, MapPin, Newspaper, Pin, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Page, Spinner, useNavigate, useSearchParams } from "zmp-ui";

type NewsTabKey = "news" | "dispatches";

export default function NewsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab: NewsTabKey = searchParams.get("tab") === "dispatches" ? "dispatches" : "news";

  const [tab, setTab] = useState<NewsTabKey>(initialTab);
  const [newsList, setNewsList] = useState<PublicProgramNews[]>([]);
  const [dispatches, setDispatches] = useState<PublicDispatch[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const paramTab = searchParams.get("tab");
    if (paramTab === "dispatches") setTab("dispatches");
    else if (paramTab === "news") setTab("news");
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [n, d] = await Promise.all([publicApi.getProgramNews(), publicApi.getDispatches()]);
        if (!active) return;
        setNewsList(n);
        setDispatches(d);
      } catch {
        // Non-blocking
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const filteredNews = useMemo(() => {
    const q = normalizeVi(search);
    if (!q) return newsList;
    return newsList.filter((item) =>
      normalizeVi(
        `${item.title} ${item.summary || ""} ${item.programTitle || ""} ${item.locationText || ""}`
      ).includes(q)
    );
  }, [newsList, search]);

  const filteredDispatches = useMemo(() => {
    const q = normalizeVi(search);
    if (!q) return dispatches;
    return dispatches.filter((item) =>
      normalizeVi(`${item.documentNumber} ${item.title} ${item.content} ${item.programTitle || ""}`).includes(q)
    );
  }, [dispatches, search]);

  const switchTab = (next: NewsTabKey) => {
    setTab(next);
    setSearchParams(next === "dispatches" ? { tab: "dispatches" } : {}, { replace: true });
  };

  return (
    <Page className="zma-page-pad min-h-screen bg-[#fffaf5]">
      <TopBar title="Tin tức & Công văn" subtitle="Cập nhật triển khai & văn bản hỗ trợ" />

      <div className="space-y-3 px-3.5 pt-3">
        {/* Segmented Tab Bar */}
        <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-orange-200/80 bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => switchTab("news")}
            className={`flex items-center justify-center gap-1.5 rounded-xl border-0 py-2 text-xs font-extrabold transition ${
              tab === "news"
                ? "bg-gradient-to-r from-[#9a2810] to-[#c94a18] text-white shadow-xs"
                : "bg-transparent text-slate-600"
            }`}
          >
            <Newspaper size={14} />
            <span>Tin triển khai ({newsList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => switchTab("dispatches")}
            className={`flex items-center justify-center gap-1.5 rounded-xl border-0 py-2 text-xs font-extrabold transition ${
              tab === "dispatches"
                ? "bg-gradient-to-r from-[#0f766e] to-[#0d9488] text-white shadow-xs"
                : "bg-transparent text-slate-600"
            }`}
          >
            <FileText size={14} />
            <span>Công văn ({dispatches.length})</span>
          </button>
        </div>

        {/* Search box */}
        <div className="relative">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tab === "news" ? "Tìm tin tức, chương trình..." : "Tìm số công văn, trích yếu..."}
            className="w-full rounded-xl border border-orange-200/80 bg-white py-2.5 pl-9 pr-8 text-xs text-slate-800 outline-none focus:border-[#b93815]"
          />
          {search ? (
            <button
              type="button"
              aria-label="Xóa từ khóa"
              onClick={() => setSearch("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 border-0 bg-transparent p-1 text-slate-400"
            >
              <X size={14} />
            </button>
          ) : null}
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Spinner visible />
          </div>
        ) : tab === "news" ? (
          filteredNews.length === 0 ? (
            <div className="rounded-2xl border border-orange-200/70 bg-white py-10 text-center text-xs text-slate-500">
              Chưa có bài viết tin triển khai phù hợp.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredNews.map((item) => {
                const thumb = item.photos?.find((p) => p.previewUrl)?.previewUrl;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(`/news/${item.id}`)}
                    className="flex w-full gap-3 rounded-2xl border border-orange-200/80 bg-white p-3 text-left shadow-xs active:scale-[0.99]"
                  >
                    {thumb ? (
                      <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-orange-100 bg-orange-50">
                        <img src={thumb} alt={item.title} className="h-full w-full object-cover" />
                      </div>
                    ) : (
                      <div className="grid h-24 w-24 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-200/70">
                        <Newspaper size={26} />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-slate-500">
                        {item.isPinned ? (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 font-bold text-amber-800">
                            <Pin size={10} /> Ghim
                          </span>
                        ) : null}
                        <span className="inline-flex items-center gap-0.5">
                          <Calendar size={11} />
                          {formatDateVi(item.publishedDate)}
                        </span>
                      </div>
                      <h3 className="m-0 mt-1 line-clamp-2 text-[13px] font-extrabold leading-snug text-slate-900">
                        {item.title}
                      </h3>
                      {item.summary ? (
                        <p className="m-0 mt-1 line-clamp-2 text-[11.5px] leading-4 text-slate-600">{item.summary}</p>
                      ) : null}
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        {item.locationText ? (
                          <span className="inline-flex min-w-0 items-center gap-0.5 truncate text-[10.5px] font-medium text-slate-500">
                            <MapPin size={11} className="shrink-0 text-[#b93815]" />
                            <span className="truncate">{item.locationText}</span>
                          </span>
                        ) : (
                          <span className="text-[10.5px] font-semibold text-[#b93815]">Xem chi tiết</span>
                        )}
                        <ChevronRight size={14} className="shrink-0 text-slate-400" />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )
        ) : filteredDispatches.length === 0 ? (
          <div className="rounded-2xl border border-teal-200/70 bg-white py-10 text-center text-xs text-slate-500">
            Không tìm thấy công văn hỗ trợ phù hợp.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredDispatches.map((d) => (
              <div
                key={d.id}
                className="rounded-2xl border border-teal-200/80 bg-white p-3.5 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-extrabold text-teal-800 ring-1 ring-teal-200">
                    Số {d.documentNumber}
                  </span>
                  <span className="text-[11px] font-medium text-slate-500">{formatDateVi(d.documentDate)}</span>
                </div>

                <h3 className="m-0 mt-2 text-[13px] font-extrabold leading-snug text-slate-900">{d.title}</h3>

                {d.programTitle ? (
                  <button
                    type="button"
                    onClick={() => d.programId && navigate(`/programs/${d.programId}`)}
                    className="mt-1.5 inline-flex items-center gap-1 rounded-lg border-0 bg-orange-50 px-2 py-1 text-[11px] font-bold text-[#9a2810]"
                  >
                    <span>Chương trình: {d.programTitle}</span>
                  </button>
                ) : null}

                {d.content ? (
                  <p className="m-0 mt-2 line-clamp-3 whitespace-pre-line text-xs leading-5 text-slate-600">
                    {d.content}
                  </p>
                ) : null}

                {d.files && d.files.length > 0 ? (
                  <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-2.5">
                    {d.files.map((f) => (
                      <button
                        key={f.uuid}
                        type="button"
                        onClick={() => void openUrlInApp(publicApi.getDispatchFileUrl(d.id, f.uuid))}
                        className="flex w-full items-center justify-between gap-2 rounded-xl border border-teal-200/80 bg-teal-50/50 px-3 py-2 text-left text-xs font-bold text-teal-900 active:scale-[0.99]"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <FileText size={15} className="shrink-0 text-teal-700" />
                          <span className="truncate">{f.fileName}</span>
                        </span>
                        <span className="shrink-0 rounded-md bg-teal-700 px-2 py-0.5 text-[10.5px] font-bold text-white">
                          Xem PDF
                        </span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>

      <BottomNav />
    </Page>
  );
}
