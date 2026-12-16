import BottomNav from "@/components/BottomNav";
import TopBar from "@/components/TopBar";
import { publicApi } from "@/services/api";
import { shareContentOnZalo } from "@/services/zalo";
import type { PublicProgramNews } from "@/types/social-assistance";
import { formatDateVi } from "@/utils/format";
import { Calendar, FolderHeart, HandHeart, MapPin, Share2 } from "lucide-react";
import { useEffect, useState } from "react";
import { ImageViewer, Page, Spinner, useNavigate, useParams } from "zmp-ui";

export default function NewsDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [article, setArticle] = useState<PublicProgramNews | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewerVisible, setViewerVisible] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const items = await publicApi.getProgramNews();
        if (!active) return;
        setArticle(items.find((n) => n.id === id) ?? null);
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
  }, [id]);

  const photoUrls = (article?.photos ?? [])
    .map((p) => p.previewUrl)
    .filter((u): u is string => Boolean(u));

  const handleShare = () => {
    if (!article) return;
    void shareContentOnZalo({
      title: article.title,
      description: article.summary || article.content.slice(0, 140),
      thumbnail: photoUrls[0]
    });
  };

  return (
    <Page className="zma-page-pad min-h-screen bg-[#fffaf5]">
      <TopBar title="Chi tiết tin triển khai" subtitle="An sinh xã hội TP. Cần Thơ" showBack />

      {loading ? (
        <div className="flex justify-center py-14">
          <Spinner visible />
        </div>
      ) : !article ? (
        <div className="px-4 py-12 text-center">
          <p className="text-sm font-semibold text-slate-600">Không tìm thấy bài viết này.</p>
          <button
            type="button"
            onClick={() => navigate("/news")}
            className="mt-3 rounded-xl border-0 bg-[#b93815] px-4 py-2 text-xs font-bold text-white"
          >
            Quay lại danh sách tin
          </button>
        </div>
      ) : (
        <article className="space-y-4 px-3.5 pt-3">
          <div className="rounded-2xl border border-orange-200/80 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-500">
              <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-0.5 font-bold text-[#9a2810]">
                <Calendar size={12} />
                {formatDateVi(article.publishedDate)}
              </span>
              {article.locationText ? (
                <span className="inline-flex items-center gap-1">
                  <MapPin size={12} className="text-[#b93815]" />
                  {article.locationText}
                </span>
              ) : null}
            </div>

            <h1 className="m-0 mt-2.5 text-base font-extrabold leading-snug text-slate-900">
              {article.title}
            </h1>

            {article.programTitle ? (
              <button
                type="button"
                onClick={() => navigate(`/programs/${article.programId}`)}
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50/70 px-3 py-1.5 text-left text-xs font-bold text-[#9a2810]"
              >
                <FolderHeart size={14} className="shrink-0" />
                <span className="line-clamp-1">{article.programTitle}</span>
              </button>
            ) : null}

            {article.summary ? (
              <div className="mt-3 rounded-xl border-l-4 border-[#b93815] bg-orange-50/60 p-3 text-xs font-semibold leading-5 text-slate-800">
                {article.summary}
              </div>
            ) : null}

            {/* Primary photo (never cropped) */}
            {photoUrls.length > 0 ? (
              <div className="mt-3.5 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setViewerIndex(0);
                    setViewerVisible(true);
                  }}
                  className="block w-full overflow-hidden rounded-xl border border-orange-100 bg-slate-900/5 p-0"
                >
                  <img
                    src={photoUrls[0]}
                    alt={article.title}
                    className="max-h-72 w-full object-contain"
                  />
                </button>
                {photoUrls.length > 1 ? (
                  <div className="grid grid-cols-3 gap-2">
                    {photoUrls.slice(1).map((url, idx) => (
                      <button
                        key={url}
                        type="button"
                        onClick={() => {
                          setViewerIndex(idx + 1);
                          setViewerVisible(true);
                        }}
                        className="aspect-[4/3] overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-0"
                      >
                        <img src={url} alt="" className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="mt-4 whitespace-pre-line text-[13.5px] leading-6 text-slate-700">
              {article.content}
            </div>

            <div className="mt-5 flex gap-2 border-t border-orange-100 pt-3.5">
              {article.programId ? (
                <button
                  type="button"
                  onClick={() => navigate(`/pledge?programId=${encodeURIComponent(article.programId)}`)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border-0 bg-[#c81e1e] py-2.5 text-xs font-bold text-white shadow-sm active:scale-95"
                >
                  <HandHeart size={15} />
                  <span>Ủng hộ chương trình</span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50 px-3.5 py-2.5 text-xs font-bold text-[#9a2810] active:scale-95"
              >
                <Share2 size={14} />
                <span>Chia sẻ</span>
              </button>
            </div>
          </div>
        </article>
      )}

      <ImageViewer
        visible={viewerVisible}
        onClose={() => setViewerVisible(false)}
        activeIndex={viewerIndex}
        images={photoUrls.map((src) => ({ src, alt: article?.title || "" }))}
      />

      <BottomNav />
    </Page>
  );
}
