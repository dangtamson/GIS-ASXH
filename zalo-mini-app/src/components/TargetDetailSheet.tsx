import { openUrlInApp } from "@/services/zalo";
import type { PublicTarget } from "@/types/social-assistance";
import { formatVnd, resolveTargetCoverImage, resolveTargetStatusMeta } from "@/utils/format";
import { HandHeart, MapPin, MapPinned, Navigation } from "lucide-react";
import { useState } from "react";
import { ImageViewer, Sheet, useNavigate } from "zmp-ui";

interface TargetDetailSheetProps {
  target: PublicTarget | null;
  onClose: () => void;
  showMapButton?: boolean;
}

export default function TargetDetailSheet({
  target,
  onClose,
  showMapButton = true
}: TargetDetailSheetProps) {
  const navigate = useNavigate();
  const [viewerVisible, setViewerVisible] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);

  if (!target) return null;

  const cover = resolveTargetCoverImage(target);
  const statusMeta = resolveTargetStatusMeta(target);
  const realPhotoUrls = [
    ...(target.photos ?? []).map((p) => p.previewUrl).filter((u): u is string => Boolean(u)),
    ...(target.imageUrl ? [target.imageUrl] : [])
  ].filter((url, idx, arr) => arr.indexOf(url) === idx);

  const isCommunityRequest = target.sourceKind === "REQUEST";
  const canDonate = isCommunityRequest ? Boolean(target.canPledge || target.requestStatus === "VERIFIED") : true;
  const rawRequestId = target.requestId || (target.id.startsWith("req:") ? target.id.slice(4) : target.id);
  const hasCoords = typeof target.latitude === "number" && typeof target.longitude === "number";
  const addressDisplay =
    target.address && target.wardName && target.address.includes(target.wardName)
      ? target.address
      : [target.wardName, target.address].filter(Boolean).join(" · ");

  const customEntries = Object.entries(target.customFields ?? {}).filter(
    ([k]) => !(isCommunityRequest && (k === "Tình trạng" || k === "Đã hỗ trợ"))
  );

  const handleDonate = () => {
    onClose();
    if (isCommunityRequest) {
      navigate(`/pledge?requestId=${encodeURIComponent(rawRequestId)}`);
    } else if (target.programId) {
      navigate(`/pledge?programId=${encodeURIComponent(target.programId)}`);
    } else {
      navigate("/pledge");
    }
  };

  const handleViewOnMap = () => {
    onClose();
    navigate(`/map?targetId=${encodeURIComponent(target.id)}`);
  };

  const handleDirections = () => {
    if (!hasCoords) return;
    void openUrlInApp(`https://www.google.com/maps/dir/?api=1&destination=${target.latitude},${target.longitude}`);
  };

  return (
    <>
      <Sheet visible={Boolean(target)} onClose={onClose} autoHeight mask handler swipeToClose>
        <div className="max-h-[82vh] overflow-y-auto px-4 pb-6 pt-1">
          <div className="flex gap-3">
            <button
              type="button"
              disabled={cover.isDefault}
              onClick={() => {
                if (!cover.isDefault && realPhotoUrls.length > 0) {
                  setViewerIndex(0);
                  setViewerVisible(true);
                }
              }}
              className={`relative h-24 w-28 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-0 ${
                cover.isDefault ? "cursor-default" : "cursor-zoom-in"
              }`}
            >
              <img src={cover.url} alt={target.name} className="h-full w-full object-cover" />
              {!cover.isDefault && realPhotoUrls.length > 1 ? (
                <span className="absolute bottom-1 right-1 rounded-md bg-slate-900/75 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  +{realPhotoUrls.length - 1}
                </span>
              ) : null}
            </button>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-bold text-[#9a2810] ring-1 ring-orange-200">
                  {target.targetType}
                </span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${statusMeta.badgeClass}`}>
                  {statusMeta.label}
                </span>
              </div>
              <h3 className="m-0 line-clamp-2 text-sm font-extrabold leading-snug text-slate-900">
                {target.name}
              </h3>
              {addressDisplay ? (
                <p className="m-0 flex items-start gap-1 text-xs text-slate-500">
                  <MapPin size={13} className="mt-0.5 shrink-0 text-[#b93815]" />
                  <span className="line-clamp-2">{addressDisplay}</span>
                </p>
              ) : null}
            </div>
          </div>

          {!cover.isDefault && realPhotoUrls.length > 1 ? (
            <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
              {realPhotoUrls.map((url, idx) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => {
                    setViewerIndex(idx);
                    setViewerVisible(true);
                  }}
                  className="h-14 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200 p-0"
                >
                  <img src={url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          ) : null}

          <div className="mt-3 grid grid-cols-2 gap-2">
            {target.estimatedBudget != null && target.estimatedBudget > 0 ? (
              <div className="rounded-xl bg-rose-50/75 p-2.5 ring-1 ring-rose-200/80">
                <p className="m-0 text-[10.5px] font-semibold text-rose-700">Nhu cầu kinh phí</p>
                <p className="m-0 mt-0.5 text-sm font-extrabold text-[#991b1b]">{formatVnd(target.estimatedBudget)}</p>
              </div>
            ) : null}
            {target.quantityLabel ? (
              <div className="rounded-xl bg-amber-50/75 p-2.5 ring-1 ring-amber-200/80">
                <p className="m-0 text-[10.5px] font-semibold text-amber-800">Quy mô / Số lượng</p>
                <p className="m-0 mt-0.5 text-sm font-bold text-slate-900">{target.quantityLabel}</p>
              </div>
            ) : null}
          </div>

          {target.programTitle ? (
            <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
              Thuộc chương trình: <strong className="text-slate-900">{target.programTitle}</strong>
            </div>
          ) : null}

          {target.description ? (
            <p className="m-0 mt-3 whitespace-pre-line text-xs leading-5 text-slate-700">{target.description}</p>
          ) : null}

          {customEntries.length > 0 ? (
            <div className="mt-3 space-y-1.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
              {customEntries.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-2 text-xs">
                  <span className="text-slate-500">{k}</span>
                  <span className="text-right font-semibold text-slate-800">{v}</span>
                </div>
              ))}
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap gap-2">
            {canDonate ? (
              <button
                type="button"
                onClick={handleDonate}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border-0 bg-[#c81e1e] px-3.5 py-2.5 text-xs font-bold text-white shadow-sm active:scale-95"
              >
                <HandHeart size={15} />
                <span>{isCommunityRequest ? "Chung tay hỗ trợ" : "Ủng hộ ngay"}</span>
              </button>
            ) : null}

            {showMapButton && hasCoords ? (
              <button
                type="button"
                onClick={handleViewOnMap}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50 px-3 py-2.5 text-xs font-bold text-[#9a2810] active:scale-95"
              >
                <MapPinned size={15} />
                <span>Xem bản đồ</span>
              </button>
            ) : null}

            {hasCoords ? (
              <button
                type="button"
                onClick={handleDirections}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 active:scale-95"
              >
                <Navigation size={14} />
                <span>Chỉ đường</span>
              </button>
            ) : null}
          </div>
        </div>
      </Sheet>

      <ImageViewer
        visible={viewerVisible}
        onClose={() => setViewerVisible(false)}
        activeIndex={viewerIndex}
        images={realPhotoUrls.map((src) => ({ src, alt: target.name }))}
      />
    </>
  );
}
