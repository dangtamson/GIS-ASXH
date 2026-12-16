import TargetDetailSheet from "@/components/TargetDetailSheet";
import TopBar from "@/components/TopBar";
import { publicApi } from "@/services/api";
import { openUrlInApp, shareContentOnZalo } from "@/services/zalo";
import type {
  PublicFileAttachment,
  PublicProgram,
  PublicProgramNews,
  PublicTarget
} from "@/types/social-assistance";
import {
  formatCompactVnd,
  formatDateVi,
  formatVnd,
  getCategoryLabel,
  resolveTargetCoverImage,
  resolveTargetStatusMeta
} from "@/utils/format";
import {
  Calendar,
  Download,
  FileText,
  HandHeart,
  MapPin,
  Newspaper,
  Share2
} from "lucide-react";
import { useEffect, useState } from "react";
import { Page, Spinner, Tabs, useNavigate, useParams } from "zmp-ui";

export default function ProgramDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [program, setProgram] = useState<PublicProgram | null>(null);
  const [targets, setTargets] = useState<PublicTarget[]>([]);
  const [documents, setDocuments] = useState<PublicFileAttachment[]>([]);
  const [newsList, setNewsList] = useState<PublicProgramNews[]>([]);
  const [selectedTarget, setSelectedTarget] = useState<PublicTarget | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    Promise.allSettled([
      publicApi.getPrograms(),
      publicApi.getTargets({ programId: id }),
      publicApi.getProgramDocuments(id),
      publicApi.getProgramNews({ programId: id })
    ]).then(([progsRes, tgtsRes, docsRes, newsRes]) => {
      if (!active) return;
      if (progsRes.status === "fulfilled") {
        setProgram(progsRes.value.find((p) => p.id === id) ?? null);
      }
      if (tgtsRes.status === "fulfilled") {
        setTargets(tgtsRes.value.filter((t) => t.sourceKind !== "REQUEST"));
      }
      if (docsRes.status === "fulfilled") setDocuments(docsRes.value);
      if (newsRes.status === "fulfilled") setNewsList(newsRes.value);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <Page hideScrollbar className="bg-[#fdfaf7]">
        <TopBar title="Chi tiết chương trình" showBack />
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      </Page>
    );
  }

  if (!program) {
    return (
      <Page hideScrollbar className="bg-[#fdfaf7]">
        <TopBar title="Chi tiết chương trình" showBack />
        <div className="p-6 text-center text-sm text-slate-500">Không tìm thấy chương trình vận động.</div>
      </Page>
    );
  }

  const budget = program.targetEstimatedBudget ?? 0;
  const raised = program.totalRaisedAmount ?? program.confirmedPledgeAmount ?? 0;
  const pct = budget > 0 ? Math.min(100, Math.round((raised / budget) * 100)) : 0;
  const linkedDispatches = program.linkedDispatches ?? [];
  const confirmedPledges = program.confirmedPledges ?? [];

  return (
    <Page hideScrollbar className="flex h-full flex-col overflow-hidden bg-[#fdfaf7]">
      <TopBar title="Chi tiết chương trình" subtitle={getCategoryLabel(program.category)} showBack />

      <main className="no-scrollbar mx-auto w-full max-w-lg flex-1 space-y-3 overflow-y-auto px-3.5 pb-6 pt-3">
        {/* Program Header Card */}
        <section className="rounded-2xl border border-orange-200/80 bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {program.isFeatured ? (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                  ★ Nổi bật
                </span>
              ) : null}
              <span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-[11px] font-bold text-[#9a2810]">
                {getCategoryLabel(program.category)}
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                void shareContentOnZalo({
                  title: program.title,
                  description: program.publicDescription
                })
              }
              className="inline-flex items-center gap-1 rounded-lg border border-orange-200 bg-orange-50/70 px-2.5 py-1 text-[11px] font-bold text-[#9a2810]"
            >
              <Share2 size={12} />
              Chia sẻ
            </button>
          </div>

          <h2 className="m-0 mt-2 text-base font-extrabold leading-snug text-slate-900">{program.title}</h2>
          <p className="m-0 mt-1 flex items-center gap-1 text-xs text-slate-500">
            <Calendar size={12} />
            {formatDateVi(program.startDate)} – {formatDateVi(program.endDate)}
          </p>
          <p className="m-0 mt-2.5 whitespace-pre-line text-xs leading-relaxed text-slate-700">
            {program.publicDescription}
          </p>

          <div className="mt-3 rounded-xl bg-orange-50/70 p-3 ring-1 ring-orange-200/70">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-emerald-700">Đã tiếp nhận: {formatVnd(raised)}</span>
              <span className="font-semibold text-slate-600">Nhu cầu: {formatCompactVnd(budget)}</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#b93815] to-emerald-600"
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="m-0 mt-1 text-[11px] text-slate-500">
              {confirmedPledges.length} lượt ủng hộ đã xác nhận · {targets.length} đối tượng cần hỗ trợ
            </p>
          </div>
        </section>

        {/* Ordered 4 Tabs matching Web: Đối tượng -> Tiến độ -> Tiêu chí & Công văn -> Tin tức */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          <Tabs defaultActiveKey="targets" scrollable>
            <Tabs.Tab key="targets" label={`Đối tượng (${targets.length})`}>
              <div className="space-y-2.5 p-3">
                {targets.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">Chưa có đối tượng cần hỗ trợ trong chương trình này.</p>
                ) : (
                  targets.map((target) => {
                    const cover = resolveTargetCoverImage(target);
                    const statusMeta = resolveTargetStatusMeta(target);
                    return (
                      <article
                        key={target.id}
                        onClick={() => setSelectedTarget(target)}
                        className="flex gap-3 rounded-xl border border-slate-200 bg-slate-50/40 p-2.5 active:scale-[0.99]"
                      >
                        <img
                          src={cover.url}
                          alt={target.name}
                          className="h-16 w-20 shrink-0 rounded-lg border border-slate-200 object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[10px] font-bold text-[#9a2810]">
                              {target.targetType}
                            </span>
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${statusMeta.badgeClass}`}>
                              {statusMeta.label}
                            </span>
                          </div>
                          <h4 className="m-0 mt-1 line-clamp-1 text-xs font-extrabold text-slate-900">{target.name}</h4>
                          <p className="m-0 mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                            <MapPin size={11} className="mr-0.5 inline text-[#b93815]" />
                            {target.wardName || target.address || "TP. Cần Thơ"}
                          </p>
                          {target.estimatedBudget ? (
                            <p className="m-0 mt-1 text-xs font-bold text-[#b91c1c]">
                              {formatVnd(target.estimatedBudget)}
                            </p>
                          ) : null}
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </Tabs.Tab>

            <Tabs.Tab key="progress" label={`Tiến độ (${confirmedPledges.length})`}>
              <div className="space-y-2 p-3">
                {confirmedPledges.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">Chưa có lượt ủng hộ nào được xác nhận công khai.</p>
                ) : (
                  confirmedPledges.map((pledge) => (
                    <div
                      key={pledge.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-emerald-100 bg-emerald-50/40 p-3"
                    >
                      <div className="min-w-0">
                        <p className="m-0 truncate text-xs font-extrabold text-slate-900">{pledge.donorName}</p>
                        <p className="m-0 mt-0.5 text-[11px] text-slate-500">
                          {pledge.donorType === "ORGANIZATION" ? "Tổ chức/DN" : "Cá nhân"}
                          {pledge.receivedAt ? ` · ${formatDateVi(pledge.receivedAt)}` : ""}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <span className="text-xs font-extrabold text-emerald-700">
                          {pledge.pledgeType === "CASH" && pledge.amount
                            ? formatVnd(pledge.amount)
                            : pledge.itemDescription || "Hiện vật"}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Tabs.Tab>

            <Tabs.Tab key="docs" label={`Tiêu chí & CV (${linkedDispatches.length + documents.length})`}>
              <div className="space-y-3 p-3">
                {program.eligibilitySummary ? (
                  <div className="rounded-xl bg-orange-50/60 p-3 text-xs leading-relaxed text-slate-700 ring-1 ring-orange-200/60">
                    <strong className="mb-1 block text-[#9a2810]">Đối tượng thụ hưởng &amp; Tiêu chí</strong>
                    {program.eligibilitySummary}
                  </div>
                ) : null}

                {linkedDispatches.length > 0 ? (
                  <div className="space-y-2">
                    <p className="m-0 text-xs font-bold text-slate-700">Công văn liên kết ({linkedDispatches.length})</p>
                    {linkedDispatches.map((d) => (
                      <div key={d.id} className="rounded-xl border border-teal-200/80 bg-teal-50/30 p-3">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-teal-800">Số: {d.documentNumber}</span>
                          <span className="text-slate-400">{formatDateVi(d.documentDate)}</span>
                        </div>
                        <p className="m-0 mt-1 text-xs font-semibold text-slate-900">{d.title}</p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {(d.files ?? []).map((file) => (
                            <button
                              key={file.uuid}
                              type="button"
                              onClick={() => void openUrlInApp(publicApi.getDispatchFileUrl(d.id, file.uuid))}
                              className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-2.5 py-1 text-[11px] font-bold text-teal-800"
                            >
                              <Download size={12} />
                              <span className="max-w-[210px] truncate">{file.fileName}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}

                {documents.length > 0 ? (
                  <div className="space-y-1.5">
                    <p className="m-0 text-xs font-bold text-slate-700">Văn bản đính kèm ({documents.length})</p>
                    {documents.map((doc) => (
                      <button
                        key={doc.uuid}
                        type="button"
                        onClick={() => void openUrlInApp(publicApi.getProgramDocumentUrl(program.id, doc.uuid))}
                        className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs font-semibold text-slate-800"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <FileText size={14} className="shrink-0 text-[#b93815]" />
                          <span className="truncate">{doc.fileName}</span>
                        </span>
                        <Download size={14} className="shrink-0 text-slate-400" />
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </Tabs.Tab>

            <Tabs.Tab key="news" label={`Tin tức (${newsList.length})`}>
              <div className="space-y-2.5 p-3">
                {newsList.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">Chưa có tin tức &amp; hình ảnh triển khai.</p>
                ) : (
                  newsList.map((news) => (
                    <article
                      key={news.id}
                      onClick={() => navigate(`/news/${news.id}`)}
                      className="flex gap-3 rounded-xl border border-amber-200/70 bg-amber-50/20 p-2.5 active:scale-[0.99]"
                    >
                      {news.photos?.[0]?.previewUrl ? (
                        <img
                          src={news.photos[0].previewUrl}
                          alt={news.title}
                          className="h-16 w-20 shrink-0 rounded-lg object-cover"
                        />
                      ) : (
                        <span className="grid h-16 w-20 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-700">
                          <Newspaper size={20} />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="m-0 text-[10.5px] text-slate-500">{formatDateVi(news.publishedDate)}</p>
                        <h4 className="m-0 mt-0.5 line-clamp-2 text-xs font-extrabold text-slate-900">{news.title}</h4>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </Tabs.Tab>
          </Tabs>
        </section>
      </main>

      {/* Bottom Donate CTA anchored cleanly at page footer */}
      <div className="zma-bottom-nav shrink-0 border-t border-orange-200 bg-white px-4 py-2.5 shadow-[0_-4px_16px_rgba(124,29,18,0.06)]">
        <button
          type="button"
          onClick={() => navigate(`/pledge?programId=${encodeURIComponent(program.id)}`)}
          className="flex w-full items-center justify-center gap-2 rounded-xl border-0 bg-[#c81e1e] px-4 py-3 text-sm font-extrabold text-white shadow-md active:scale-[0.99]"
        >
          <HandHeart size={18} />
          <span>Đăng ký ủng hộ chương trình này</span>
        </button>
      </div>

      <TargetDetailSheet target={selectedTarget} onClose={() => setSelectedTarget(null)} />
    </Page>
  );
}
