"use client";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { GeoJSON, MapContainer, Marker, Popup, TileLayer, ZoomControl, useMap } from "react-leaflet";
import type { FeatureCollection, Geometry } from "geojson";
import { getPublicSocialAssistanceMapMeasureValue } from "@/lib/social-assistance-utils";
import type { SocialAssistanceMapMeasure } from "@/lib/social-assistance-utils";
import { normalizeVietnameseLookupKey, resolveTargetCoverImage, TARGET_STATUS_LABELS } from "@/lib/social-assistance-target-import";
import { useEffect, useMemo, useRef, useState } from "react";
import type {
    SocialAssistanceProgramTarget,
    SocialAssistancePublicMapItem,
    SocialAssistanceTargetStatus
} from "@/types/social-assistance";
import { ChevronLeft, ChevronRight, HandHeart, Layers, Maximize2, Navigation, X, ZoomIn } from "lucide-react";

const GOOGLE_SUBDOMAINS = ["mt0", "mt1", "mt2", "mt3"];
const BASE_LAYERS = {
    streets: { label: "Đường phố", lyrs: "m" },
    satellite: { label: "Vệ tinh", lyrs: "s" },
    hybrid: { label: "Kết hợp", lyrs: "y" }
} as const;
type BaseLayerKey = keyof typeof BASE_LAYERS;

type WardProperties = { adcode?: number; name?: string; parent?: { adcode?: number } };

type Props = {
    features: FeatureCollection<Geometry, WardProperties>;
    items?: SocialAssistancePublicMapItem[];
    targets?: SocialAssistanceProgramTarget[];
    focusedTargetId?: string | null;
    highlightedWardCode?: string | null;
    publicSlug?: string;
    selectActionLabel?: string;
    onFocusTarget?: (target: SocialAssistanceProgramTarget) => void;
    onSelectTarget?: (target: SocialAssistanceProgramTarget) => void;
    onSelectWard?: (wardCode: string) => void;
    measure?: SocialAssistanceMapMeasure;
    heightClassName?: string;
    showLayerControls?: boolean;
    defaultLayerPanelOpen?: boolean;
    scrollWheelZoom?: boolean;
    fitPadding?: [number, number];
    boundsPadRatio?: number;
    initialZoomOffset?: number;
};

type LayerVisualMeta = {
    key: string;
    label: string;
    color: string;
    iconKind: "bridge" | "house" | "school" | "health" | "people" | "default";
};

const DYNAMIC_COLORS = ["#7c3aed", "#0891b2", "#be123c", "#0f766e", "#4f46e5", "#b45309"];

const resolveTargetLayerVisual = (rawType: string): LayerVisualMeta => {
    const normalized = normalizeVietnameseLookupKey(rawType || "Đối tượng hỗ trợ");
    if (normalized.includes("yeu cau")) {
        return { key: "yeu-cau-ho-tro", label: "Yêu cầu hỗ trợ", color: "#e11d48", iconKind: "people" };
    }
    if (normalized.includes("cau") || normalized.includes("bridge")) {
        return { key: "cau", label: rawType.trim() || "Cầu", color: "#0284c7", iconKind: "bridge" };
    }
    if (normalized.includes("nha") || normalized.includes("house") || normalized.includes("housing")) {
        return { key: "nha-o", label: rawType.trim() || "Nhà ở", color: "#d97706", iconKind: "house" };
    }
    if (normalized.includes("truong") || normalized.includes("hoc") || normalized.includes("giao duc")) {
        return { key: `type:${normalized}`, label: rawType.trim(), color: "#7c3aed", iconKind: "school" };
    }
    if (normalized.includes("y te") || normalized.includes("suc khoe") || normalized.includes("benh")) {
        return { key: `type:${normalized}`, label: rawType.trim(), color: "#e11d48", iconKind: "health" };
    }
    if (normalized.includes("ho ") || normalized === "ho" || normalized.includes("gia dinh") || normalized.includes("hoan canh")) {
        return { key: `type:${normalized}`, label: rawType.trim(), color: "#dc2626", iconKind: "people" };
    }
    let hash = 0;
    for (let i = 0; i < normalized.length; i++) hash = (hash * 31 + normalized.charCodeAt(i)) >>> 0;
    return {
        key: `type:${normalized || "other"}`,
        label: rawType.trim() || "Đối tượng hỗ trợ",
        color: DYNAMIC_COLORS[hash % DYNAMIC_COLORS.length],
        iconKind: "default"
    };
};

const getInnerGlyphSvg = (iconKind: LayerVisualMeta["iconKind"]): string => {
    switch (iconKind) {
        case "bridge":
            // Stylized arch bridge glyph
            return `<path d="M9.5 21h17M11.5 21v-4.5c1.8-3 11.2-3 13 0V21M14.5 16.5V21M21.5 16.5V21M18 14.5V21" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
        case "house":
            // Stylized house glyph
            return `<path d="M10.5 17.5L18 11.5l7.5 6M12.5 16.2V22h11v-5.8M16.2 22v-3.5h3.6V22" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
        case "school":
            return `<path d="M10 15.5l8-3.5 8 3.5-8 3.5-8-3.5zM13 17.2v3.6c1.5 1.2 8.5 1.2 10 0v-3.6" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
        case "health":
            return `<path d="M18 12v10M13 17h10" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>`;
        case "people":
            return `<circle cx="18" cy="14" r="2.6" fill="#ffffff"/><path d="M13 22c0-2.6 2.2-4.2 5-4.2s5 1.6 5 4.2" stroke="#ffffff" stroke-width="1.9" stroke-linecap="round" fill="none"/>`;
        default:
            return `<circle cx="18" cy="16.5" r="4.5" fill="#ffffff"/>`;
    }
};

const STATUS_DOT_COLOR: Record<SocialAssistanceTargetStatus, string> = {
    NEEDING_SUPPORT: "#ef4444",
    IN_PROGRESS: "#0284c7",
    COMPLETED: "#10b981"
};

const createTargetPinIcon = (
    targetType: string,
    status: SocialAssistanceTargetStatus,
    isFocused: boolean
) => {
    const visual = resolveTargetLayerVisual(targetType);
    const statusDot = STATUS_DOT_COLOR[status] ?? STATUS_DOT_COLOR.NEEDING_SUPPORT;
    const width = isFocused ? 42 : 34;
    const height = Math.round(width * 1.24);

    const svg = `
      <div style="position:relative;display:flex;align-items:center;justify-content:center;width:${width}px;height:${height}px;">
        ${isFocused ? `<span style="position:absolute;top:-3px;left:-3px;right:-3px;bottom:4px;border-radius:999px;background:${visual.color};opacity:0.28;"></span>` : ""}
        <svg viewBox="0 0 36 45" width="${width}" height="${height}" style="filter:drop-shadow(0 3px 6px rgba(15,23,42,0.34));position:relative;">
          <path d="M18 2C9.7 2 3 8.7 3 17c0 10.7 13.4 23.4 14.1 24a1.3 1.3 0 0 0 1.8 0C19.6 40.4 33 27.7 33 17 33 8.7 26.3 2 18 2z" fill="${visual.color}" stroke="#ffffff" stroke-width="2.4"/>
          ${getInnerGlyphSvg(visual.iconKind)}
          <circle cx="29" cy="8" r="5" fill="${statusDot}" stroke="#ffffff" stroke-width="1.8"/>
        </svg>
      </div>
    `;
    return L.divIcon({
        className: "sa-target-pin-marker",
        html: svg,
        iconSize: [width, height],
        iconAnchor: [width / 2, height - 2],
        popupAnchor: [0, -(height - 4)]
    });
};

function LayerBadgeIcon({ iconKind, color }: { iconKind: LayerVisualMeta["iconKind"]; color: string }) {
    return (
        <span
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white shadow-xs"
            style={{ backgroundColor: color }}
        >
            <svg viewBox="8.5 9.5 19 15" className="h-[18px] w-[18px]" aria-hidden="true">
                <g dangerouslySetInnerHTML={{ __html: getInnerGlyphSvg(iconKind) }} />
            </svg>
        </span>
    );
}

const DEFAULT_CITY_FIT_PADDING: [number, number] = [10, 10];

const computeLockedCityBounds = (bounds: L.LatLngBounds, padRatio = 0.05): L.LatLngBounds =>
    bounds.pad(padRatio);

const computeCityMinZoom = (
    map: L.Map,
    bounds: L.LatLngBounds,
    fitPadding: [number, number],
    zoomOffset = 0
): number => {
    const rawZoom = map.getBoundsZoom(bounds, false, L.point(fitPadding[0] * 2, fitPadding[1] * 2));
    if (!Number.isFinite(rawZoom)) return 9;
    // Snap cleanly to 0.25 zoom steps so the entire Can Tho boundary fits snugly without zooming out too far
    const snapped = Math.floor((rawZoom + zoomOffset) * 4) / 4;
    return Math.max(8, snapped);
};

function FitMapContent({
    data,
    cityBounds,
    lockedCityBounds,
    fitPadding,
    initialZoomOffset,
    targets,
    highlightedWardCode,
    hasFocusedTarget,
    fitTrigger
}: {
    data: FeatureCollection<Geometry, WardProperties>;
    cityBounds: L.LatLngBounds | null;
    lockedCityBounds: L.LatLngBounds | null;
    fitPadding: [number, number];
    initialZoomOffset: number;
    targets: SocialAssistanceProgramTarget[];
    highlightedWardCode?: string | null;
    hasFocusedTarget?: boolean;
    fitTrigger: number;
}) {
    const map = useMap();

    const fitPadX = fitPadding[0];
    const fitPadY = fitPadding[1];

    useEffect(() => {
        const paddingTuple: [number, number] = [fitPadX, fitPadY];
        let fittedMinZoom: number | null = null;
        if (cityBounds && cityBounds.isValid() && lockedCityBounds && lockedCityBounds.isValid()) {
            fittedMinZoom = computeCityMinZoom(map, cityBounds, paddingTuple, initialZoomOffset);
            map.setMaxBounds(lockedCityBounds);
            map.setMinZoom(fittedMinZoom);
        }

        if (fitTrigger > 0) {
            const coords = targets
                .filter((t) => typeof t.latitude === "number" && typeof t.longitude === "number")
                .map((t) => [t.latitude as number, t.longitude as number] as [number, number]);
            if (coords.length > 0) {
                const bounds = L.latLngBounds(coords);
                if (bounds.isValid()) {
                    map.fitBounds(bounds, { padding: [56, 56], maxZoom: 15, animate: true });
                    return;
                }
            }
        }

        if (hasFocusedTarget && fitTrigger === 0) {
            return;
        }

        if (highlightedWardCode) {
            const wardFeature = data.features.find(
                (f) => String(f.properties?.adcode ?? "") === highlightedWardCode
            );
            if (wardFeature) {
                const wardBounds = L.geoJSON(wardFeature).getBounds();
                if (wardBounds.isValid()) {
                    map.fitBounds(wardBounds, { padding: [48, 48], maxZoom: 13, animate: true });
                    return;
                }
            }
        }

        if (cityBounds && cityBounds.isValid()) {
            if (initialZoomOffset !== 0 && fittedMinZoom !== null) {
                map.setView(cityBounds.getCenter(), fittedMinZoom, { animate: false });
            } else {
                map.fitBounds(cityBounds, {
                    paddingTopLeft: [fitPadX, Math.round(fitPadY * 1.18)],
                    paddingBottomRight: [fitPadX, Math.round(fitPadY * 0.82)],
                    animate: false
                });
            }
        }
    }, [cityBounds, data, fitPadX, fitPadY, fitTrigger, hasFocusedTarget, highlightedWardCode, initialZoomOffset, lockedCityBounds, map, targets]);

    return null;
}

function MapResizeObserver({
    cityBounds,
    lockedCityBounds,
    fitPadding,
    initialZoomOffset
}: {
    cityBounds: L.LatLngBounds | null;
    lockedCityBounds: L.LatLngBounds | null;
    fitPadding: [number, number];
    initialZoomOffset: number;
}) {
    const map = useMap();
    const fitPadX = fitPadding[0];
    const fitPadY = fitPadding[1];
    useEffect(() => {
        const container = map.getContainer();
        if (!container) return;
        let rafId: number | null = null;
        const invalidate = () => {
            if (rafId !== null) window.cancelAnimationFrame(rafId);
            rafId = window.requestAnimationFrame(() => {
                map.invalidateSize({ animate: false });
                if (cityBounds && cityBounds.isValid() && lockedCityBounds && lockedCityBounds.isValid()) {
                    const fittedMinZoom = computeCityMinZoom(map, cityBounds, [fitPadX, fitPadY], initialZoomOffset);
                    map.setMaxBounds(lockedCityBounds);
                    map.setMinZoom(fittedMinZoom);
                    if (map.getZoom() < fittedMinZoom) {
                        map.setView(cityBounds.getCenter(), fittedMinZoom, { animate: false });
                    }
                }
            });
        };
        const observer = new ResizeObserver(invalidate);
        observer.observe(container);
        return () => {
            observer.disconnect();
            if (rafId !== null) window.cancelAnimationFrame(rafId);
        };
    }, [cityBounds, fitPadX, fitPadY, initialZoomOffset, lockedCityBounds, map]);
    return null;
}

function FocusTargetController({
    focusedTargetId,
    targets,
    markerRefs
}: {
    focusedTargetId?: string | null;
    targets: SocialAssistanceProgramTarget[];
    markerRefs: React.MutableRefObject<Record<string, L.Marker | null>>;
}) {
    const map = useMap();
    useEffect(() => {
        if (!focusedTargetId) return;
        const target = targets.find((t) => t.id === focusedTargetId);
        if (!target || typeof target.latitude !== "number" || typeof target.longitude !== "number") return;
        const targetLatLng = L.latLng(target.latitude, target.longitude);
        const targetZoom = Math.max(map.getZoom(), 15);
        let opened = false;
        const openPopupSafely = () => {
            if (opened) return;
            const marker = markerRefs.current[focusedTargetId];
            if (marker) {
                opened = true;
                marker.openPopup();
            }
        };

        const alreadyAtTarget =
            map.getCenter().distanceTo(targetLatLng) < 15 && map.getZoom() >= targetZoom;
        if (alreadyAtTarget) {
            const immediateTimer = window.setTimeout(openPopupSafely, 60);
            return () => window.clearTimeout(immediateTimer);
        }

        const fallbackTimer = window.setTimeout(openPopupSafely, 700);
        const openAfterMove = () => {
            window.clearTimeout(fallbackTimer);
            window.requestAnimationFrame(openPopupSafely);
        };
        map.once("moveend", openAfterMove);
        map.flyTo(targetLatLng, targetZoom, { duration: 0.55 });
        return () => {
            window.clearTimeout(fallbackTimer);
            map.off("moveend", openAfterMove);
        };
    }, [focusedTargetId, map, markerRefs, targets]);
    return null;
}

const formatBudget = (amount: number | null | undefined) =>
    amount != null && amount > 0 ? `${amount.toLocaleString("vi-VN")} đ` : null;

function TargetPopupBody({
    target,
    publicSlug,
    selectActionLabel,
    onSelectTarget,
    onOpenLightbox
}: {
    target: SocialAssistanceProgramTarget;
    publicSlug?: string;
    selectActionLabel?: string;
    onSelectTarget?: (target: SocialAssistanceProgramTarget) => void;
    onOpenLightbox: (urls: string[], title: string, startIndex: number) => void;
}) {
    const realPhotos = useMemo(() => {
        const urls: string[] = [];
        for (const p of target.photos ?? []) {
            if (p.previewUrl) urls.push(p.previewUrl);
        }
        if (target.imageUrl && !urls.includes(target.imageUrl)) {
            urls.push(target.imageUrl);
        }
        return urls;
    }, [target]);

    const hasRealPhotos = realPhotos.length > 0;
    const thumbUrl = realPhotos[0] ?? resolveTargetCoverImage(target);
    const isCommunityRequest = target.sourceKind === "REQUEST";
    const isSupportedRequest = isCommunityRequest && target.requestStatus === "SUPPORTED";
    const isVerifiedRequest = isCommunityRequest && target.requestStatus === "VERIFIED";
    const isVerifyingRequest = isCommunityRequest && !isSupportedRequest && !isVerifiedRequest;
    const rawRequestId = target.requestId || (target.id.startsWith("req:") ? target.id.slice(4) : target.id);
    const statusLabel = isCommunityRequest
        ? (isSupportedRequest ? "Đã hỗ trợ" : isVerifiedRequest ? "Đã xác minh" : "Đang xác minh")
        : (TARGET_STATUS_LABELS[target.status] ?? "Đang kêu gọi");
    const budgetText = formatBudget(target.estimatedBudget);
    const customEntries = Object.entries(target.customFields ?? {}).filter(
        ([key]) => !(isCommunityRequest && (key === "Đã hỗ trợ" || key === "Tình trạng"))
    );
    const hasExactCoords = typeof target.latitude === "number" && typeof target.longitude === "number";
    const mapsUrl = hasExactCoords
        ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
            `${target.latitude},${target.longitude}`
        )}&travelmode=driving`
        : null;
    const pledgeUrl = publicSlug
        ? isVerifiedRequest
            ? `/an-sinh/${encodeURIComponent(publicSlug)}/ung-ho?requestId=${encodeURIComponent(rawRequestId)}`
            : target.programId
                ? `/an-sinh/${encodeURIComponent(publicSlug)}/ung-ho?programId=${encodeURIComponent(target.programId)}`
                : null
        : null;
    const programDetailUrl = publicSlug && target.programId
        ? `/an-sinh/${encodeURIComponent(publicSlug)}/chuong-trinh/${encodeURIComponent(target.programId)}`
        : null;

    return (
        <div
            className="space-y-2.5 text-slate-800"
            style={{ fontFamily: "var(--font-plus-jakarta), sans-serif", width: 344 }}
        >
            {/* Compact Top Row: Thumbnail on Left + Identity on Right (Zero Scroll!) */}
            <div className="flex items-start gap-3">
                {hasRealPhotos ? (
                    <button
                        type="button"
                        title="Bấm để phóng to hình ảnh"
                        onClick={(e) => {
                            e.stopPropagation();
                            onOpenLightbox(realPhotos, target.name, 0);
                        }}
                        className="group relative h-[78px] w-[92px] shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100"
                    >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src={thumbUrl}
                            alt={target.name}
                            width={92}
                            height={78}
                            className="h-full w-full object-cover transition duration-200 group-hover:scale-105"
                        />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/0 transition group-hover:bg-black/30">
                            <ZoomIn size={16} className="text-white opacity-0 drop-shadow transition group-hover:opacity-100" />
                        </span>
                        <span className="absolute bottom-1 right-1 rounded bg-black/65 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            {realPhotos.length > 1 ? `1/${realPhotos.length}` : "Phóng to"}
                        </span>
                    </button>
                ) : (
                    <div className="h-[78px] w-[92px] shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src={thumbUrl}
                            alt={target.name}
                            width={92}
                            height={78}
                            className="h-full w-full object-cover"
                        />
                    </div>
                )}

                <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1">
                        <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[10px] font-semibold text-[#b93815] ring-1 ring-orange-200/80">
                            {target.targetType}
                        </span>
                        <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                target.status === "COMPLETED"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : target.status === "IN_PROGRESS"
                                        ? "bg-sky-50 text-sky-700"
                                        : "bg-red-50 text-red-700"
                            }`}
                        >
                            {statusLabel}
                        </span>
                    </div>
                    <p className="!m-0 line-clamp-2 text-[13px] font-bold leading-snug text-slate-900">
                        {target.name}
                    </p>
                    {target.programTitle ? (
                        programDetailUrl ? (
                            <a
                                href={programDetailUrl}
                                className="block truncate text-[11px] font-medium text-[#b93815] hover:underline"
                            >
                                {target.programTitle}
                            </a>
                        ) : (
                            <p className="!m-0 truncate text-[11px] font-medium text-[#b93815]">
                                {target.programTitle}
                            </p>
                        )
                    ) : null}
                </div>
            </div>

            {(target.address || target.wardName) ? (
                <p className="!m-0 text-xs leading-snug text-slate-600">
                    <strong className="text-slate-700">Địa điểm:</strong>{" "}
                    {[target.address, target.wardName].filter(Boolean).join(", ")}
                </p>
            ) : null}

            {(target.quantityLabel || budgetText) ? (
                <div className="rounded-lg bg-slate-50 px-2.5 py-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                        {target.quantityLabel ? (
                            <span><strong>Quy mô:</strong> {target.quantityLabel}</span>
                        ) : null}
                        {budgetText ? (
                            <span>
                                <strong>Kinh phí dự kiến:</strong>{" "}
                                <span className="font-bold text-[#b91c1c]">{budgetText}</span>
                            </span>
                        ) : null}
                    </div>
                </div>
            ) : null}

            {isSupportedRequest && target.supportDetails ? (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/75 px-2.5 py-2 text-xs text-emerald-900">
                    <div className="font-bold text-emerald-800">Kết quả đã hỗ trợ:</div>
                    <p className="!mb-0 !mt-0.5 line-clamp-3 leading-snug text-emerald-900">
                        {target.supportDetails}
                    </p>
                    {target.raisedAmount > 0 ? (
                        <div className="mt-1 font-mono text-[11px] font-bold text-emerald-700">
                            Kinh phí: {target.raisedAmount.toLocaleString("vi-VN")} đ
                        </div>
                    ) : null}
                </div>
            ) : null}

            {target.description ? (
                <p className="!m-0 line-clamp-3 text-xs leading-relaxed text-slate-600">
                    {target.description}
                </p>
            ) : null}

            {customEntries.length > 0 ? (
                <div className="flex flex-wrap gap-1 text-[11px]">
                    {customEntries.map(([key, val]) => (
                        <span key={key} className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700">
                            {key}: <strong>{val}</strong>
                        </span>
                    ))}
                </div>
            ) : null}

            <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                {isSupportedRequest ? (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                        Đã hoàn thành hỗ trợ
                    </span>
                ) : isVerifyingRequest ? (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700">
                        Đang xác minh thực tế
                    </span>
                ) : pledgeUrl ? (
                    <a
                        href={pledgeUrl}
                        className="inline-flex items-center gap-1.5 rounded-lg !bg-[#c81e1e] px-3 py-1.5 text-xs font-bold !text-white hover:!bg-[#a61818]"
                    >
                        <HandHeart size={13} />
                        <span>{isCommunityRequest ? "Chung tay hỗ trợ" : "Ủng hộ ngay"}</span>
                    </a>
                ) : onSelectTarget ? (
                    <button
                        type="button"
                        onClick={() => onSelectTarget(target)}
                        className="rounded-lg bg-[#b93815] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#93290e]"
                    >
                        {selectActionLabel || "Chỉnh sửa"}
                    </button>
                ) : (
                    <span />
                )}
                {mapsUrl ? (
                    <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold !text-[#b93815] hover:border-orange-200 hover:bg-orange-50"
                    >
                        <Navigation size={12} />
                        <span>Chỉ đường</span>
                    </a>
                ) : null}
            </div>
        </div>
    );
}

export default function PublicResultsLeafletMap({
    features,
    items = [],
    targets = [],
    focusedTargetId = null,
    highlightedWardCode = null,
    publicSlug,
    selectActionLabel,
    onFocusTarget,
    onSelectTarget,
    onSelectWard,
    measure = "recipients",
    heightClassName = "h-[62vh] min-h-[420px]",
    showLayerControls = true,
    defaultLayerPanelOpen = false,
    scrollWheelZoom = true,
    fitPadding = DEFAULT_CITY_FIT_PADDING,
    boundsPadRatio = 0.05,
    initialZoomOffset = 0
}: Props) {
    const [baseLayer, setBaseLayer] = useState<BaseLayerKey>("streets");
    const [showBoundaries, setShowBoundaries] = useState(true);
    const [controlsOpen, setControlsOpen] = useState(defaultLayerPanelOpen);
    const [fitTrigger, setFitTrigger] = useState(0);
    const [hiddenLayerKeys, setHiddenLayerKeys] = useState<Record<string, boolean>>({});
    const [lightbox, setLightbox] = useState<{ urls: string[]; title: string; index: number } | null>(null);
    const markerRefs = useRef<Record<string, L.Marker | null>>({});

    useEffect(() => {
        if (!lightbox) return;
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setLightbox(null);
            } else if (event.key === "ArrowLeft" && lightbox.urls.length > 1) {
                setLightbox((prev) =>
                    prev ? { ...prev, index: (prev.index - 1 + prev.urls.length) % prev.urls.length } : null
                );
            } else if (event.key === "ArrowRight" && lightbox.urls.length > 1) {
                setLightbox((prev) =>
                    prev ? { ...prev, index: (prev.index + 1) % prev.urls.length } : null
                );
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [lightbox]);

    const wardCentroidMap = useMemo(() => {
        const map = new Map<string, [number, number]>();
        for (const feature of features.features ?? []) {
            const code = String(feature.properties?.adcode ?? "");
            if (!code) continue;
            try {
                const center = L.geoJSON(feature).getBounds().getCenter();
                if (Number.isFinite(center.lat) && Number.isFinite(center.lng)) {
                    map.set(code, [center.lat, center.lng]);
                }
            } catch {
                // Skip invalid feature geometry
            }
        }
        return map;
    }, [features]);

    const geoTargets = useMemo(() => {
        const resolved: SocialAssistanceProgramTarget[] = [];
        const wardSlotCounts = new Map<string, number>();
        for (const t of targets) {
            if (
                typeof t.latitude === "number" &&
                typeof t.longitude === "number" &&
                Number.isFinite(t.latitude) &&
                Number.isFinite(t.longitude)
            ) {
                resolved.push(t);
                continue;
            }
            // Fallback to ward centroid (with subtle spiral offset) for verified/supported community requests without GPS pin
            if (t.wardCode) {
                const centroid = wardCentroidMap.get(t.wardCode);
                if (centroid) {
                    const slot = wardSlotCounts.get(t.wardCode) ?? 0;
                    wardSlotCounts.set(t.wardCode, slot + 1);
                    const angle = slot * 2.39996;
                    const radius = slot === 0 ? 0 : 0.0022 * Math.sqrt(slot);
                    resolved.push({
                        ...t,
                        latitude: centroid[0] + Math.sin(angle) * radius,
                        longitude: centroid[1] + Math.cos(angle) * radius
                    });
                }
            }
        }
        return resolved;
    }, [targets, wardCentroidMap]);

    // Build independent toggleable layers: preset Cầu, Nhà ở, Yêu cầu hỗ trợ + all dynamic target types
    const targetLayers = useMemo(() => {
        const layerMap = new Map<string, LayerVisualMeta & { count: number }>();
        layerMap.set("cau", { key: "cau", label: "Cầu", color: "#0284c7", iconKind: "bridge", count: 0 });
        layerMap.set("nha-o", { key: "nha-o", label: "Nhà ở", color: "#d97706", iconKind: "house", count: 0 });
        layerMap.set("yeu-cau-ho-tro", { key: "yeu-cau-ho-tro", label: "Yêu cầu hỗ trợ", color: "#e11d48", iconKind: "people", count: 0 });

        for (const target of geoTargets) {
            const visual = resolveTargetLayerVisual(target.targetType);
            const existing = layerMap.get(visual.key);
            if (existing) {
                existing.count += 1;
            } else {
                layerMap.set(visual.key, { ...visual, count: 1 });
            }
        }
        return [...layerMap.values()];
    }, [geoTargets]);

    const visibleGeoTargets = useMemo(
        () =>
            geoTargets.filter((target) => {
                const visual = resolveTargetLayerVisual(target.targetType);
                return !hiddenLayerKeys[visual.key];
            }),
        [geoTargets, hiddenLayerKeys]
    );

    const toggleLayerKey = (key: string) => {
        setHiddenLayerKeys((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    const setAllLayersVisible = (visible: boolean) => {
        if (visible) {
            setHiddenLayerKeys({});
            return;
        }
        const next: Record<string, boolean> = {};
        for (const layer of targetLayers) next[layer.key] = true;
        setHiddenLayerKeys(next);
    };

    const wardTotals = useMemo(() => {
        const totals = new Map<string, { recipientCount: number; deliveredCashAmount: number; deliveredItemCount: number }>();
        for (const item of items) {
            const key = `${item.provinceCode}:${item.wardCode}`;
            const current = totals.get(key) ?? { recipientCount: 0, deliveredCashAmount: 0, deliveredItemCount: 0 };
            current.recipientCount += item.recipientCount;
            current.deliveredCashAmount += item.deliveredCashAmount;
            current.deliveredItemCount += item.deliveredItemCount;
            totals.set(key, current);
        }
        return totals;
    }, [items]);

    const cityBounds = useMemo(() => {
        const bounds = L.geoJSON(features).getBounds();
        return bounds.isValid() ? bounds : null;
    }, [features]);

    const lockedCityBounds = useMemo(
        () => (cityBounds ? computeLockedCityBounds(cityBounds, boundsPadRatio) : null),
        [boundsPadRatio, cityBounds]
    );

    const maxMeasureValue = Math.max(
        1,
        ...[...wardTotals.values()].map((value) => getPublicSocialAssistanceMapMeasureValue(value, measure))
    );

    return (
        <div className={`relative w-full ${heightClassName.includes("h-full") ? "h-full" : ""}`}>
            <MapContainer
                center={cityBounds ? cityBounds.getCenter() : [9.82, 105.75]}
                zoom={10}
                minZoom={8.5}
                maxZoom={21}
                zoomSnap={0.25}
                zoomDelta={0.5}
                maxBounds={lockedCityBounds ?? undefined}
                maxBoundsViscosity={1.0}
                zoomControl={false}
                attributionControl={false}
                scrollWheelZoom={scrollWheelZoom}
                className={`${heightClassName} w-full bg-slate-100 !overflow-clip [contain:paint]`}
            >
                <TileLayer
                    key={baseLayer}
                    url={`https://{s}.google.com/vt/lyrs=${BASE_LAYERS[baseLayer].lyrs}&hl=vi&x={x}&y={y}&z={z}`}
                    subdomains={GOOGLE_SUBDOMAINS}
                    maxZoom={21}
                    attribution="Map data &copy; Google"
                />
                <ZoomControl position="bottomright" />
                <MapResizeObserver
                    cityBounds={cityBounds}
                    lockedCityBounds={lockedCityBounds}
                    fitPadding={fitPadding}
                    initialZoomOffset={initialZoomOffset}
                />
                <FitMapContent
                    data={features}
                    cityBounds={cityBounds}
                    lockedCityBounds={lockedCityBounds}
                    fitPadding={fitPadding}
                    initialZoomOffset={initialZoomOffset}
                    targets={visibleGeoTargets}
                    highlightedWardCode={highlightedWardCode}
                    hasFocusedTarget={Boolean(
                        focusedTargetId && (targets.length === 0 || visibleGeoTargets.some((t) => t.id === focusedTargetId))
                    )}
                    fitTrigger={fitTrigger}
                />
                <FocusTargetController
                    focusedTargetId={focusedTargetId}
                    targets={visibleGeoTargets}
                    markerRefs={markerRefs}
                />

                {showBoundaries ? (
                    <GeoJSON
                        key={JSON.stringify([measure, highlightedWardCode ?? "", [...wardTotals], visibleGeoTargets.length > 0])}
                        data={features}
                        style={(feature) => {
                            const properties = feature?.properties as WardProperties | undefined;
                            const provinceCode = String(properties?.parent?.adcode ?? "");
                            const wardCode = String(properties?.adcode ?? "");
                            const isHighlighted = Boolean(highlightedWardCode && wardCode === highlightedWardCode);
                            const total = wardTotals.get(`${provinceCode}:${wardCode}`);
                            const ratio = total ? getPublicSocialAssistanceMapMeasureValue(total, measure) / maxMeasureValue : 0;
                            const fillColor = isHighlighted
                                ? "#b93815"
                                : !total
                                    ? "#cbd5e1"
                                    : ratio > 0.66
                                        ? "#b93815"
                                        : ratio > 0.33
                                            ? "#ea580c"
                                            : "#fed7aa";
                            return {
                                color: isHighlighted ? "#991b1b" : "#9a3412",
                                weight: isHighlighted ? 2.8 : 1.25,
                                opacity: isHighlighted ? 1 : 0.78,
                                fillColor,
                                fillOpacity: isHighlighted
                                    ? 0.42
                                    : visibleGeoTargets.length > 0
                                        ? (total ? 0.24 : 0.1)
                                        : (total ? 0.48 : 0.18)
                            };
                        }}
                        onEachFeature={(feature, layer) => {
                            const properties = feature.properties as WardProperties;
                            const provinceCode = String(properties.parent?.adcode ?? "");
                            const wardCode = String(properties.adcode ?? "");
                            const total = wardTotals.get(`${provinceCode}:${wardCode}`);
                            const wardTargetCount = visibleGeoTargets.filter((t) => t.wardCode === wardCode).length;
                            const wardName = properties.name ?? `Xã/phường ${wardCode}`;
                            layer.on("click", () => {
                                onSelectWard?.(wardCode);
                            });
                            layer.bindPopup(
                                `<div style="min-width:190px;font-family:var(--font-plus-jakarta),sans-serif;padding:2px 0;">` +
                                `<div style="font-weight:700;font-size:13px;color:#0f172a;margin-bottom:6px;padding-bottom:5px;border-bottom:1px solid #e2e8f0;">${wardName}</div>` +
                                `<div style="display:flex;justify-content:space-between;gap:12px;font-size:12px;color:#475569;margin-bottom:3px;"><span>Điểm cần hỗ trợ</span><strong style="color:#dc2626;">${wardTargetCount} điểm</strong></div>` +
                                (total
                                    ? `<div style="display:flex;justify-content:space-between;gap:12px;font-size:12px;color:#475569;"><span>Hộ / lượt ghi nhận</span><strong style="color:#b93815;">${total.recipientCount.toLocaleString("vi-VN")}</strong></div>`
                                    : "") +
                                `</div>`
                            );
                        }}
                    />
                ) : null}

                {visibleGeoTargets.map((target) => {
                    const isFocused = target.id === focusedTargetId;

                    return (
                        <Marker
                            key={target.id}
                            position={[target.latitude as number, target.longitude as number]}
                            icon={createTargetPinIcon(target.targetType, target.status, isFocused)}
                            ref={(instance) => {
                                markerRefs.current[target.id] = instance;
                            }}
                            eventHandlers={{
                                click: () => {
                                    onFocusTarget?.(target);
                                }
                            }}
                        >
                            <Popup
                                maxWidth={380}
                                minWidth={344}
                                autoPan
                                keepInView
                                autoPanPaddingTopLeft={[20, 72]}
                                autoPanPaddingBottomRight={[20, 28]}
                            >
                                <TargetPopupBody
                                    target={target}
                                    publicSlug={publicSlug}
                                    selectActionLabel={selectActionLabel}
                                    onSelectTarget={onSelectTarget}
                                    onOpenLightbox={(urls, title, index) => setLightbox({ urls, title, index })}
                                />
                            </Popup>
                        </Marker>
                    );
                })}
            </MapContainer>

            {/* Quick Per-Type Target Layer Chips (Top-Left: Cầu, Nhà ở, + dynamic types!) */}
            {showLayerControls ? (
                <div className="pointer-events-none absolute left-3 top-3 z-[400] flex max-w-[calc(100%-170px)] flex-wrap items-center gap-1.5">
                    {targetLayers.map((layer) => {
                        const isActive = !hiddenLayerKeys[layer.key];
                        return (
                            <button
                                key={layer.key}
                                type="button"
                                aria-pressed={isActive}
                                onClick={() => toggleLayerKey(layer.key)}
                                className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold shadow-sm backdrop-blur-md transition ${
                                    isActive
                                        ? "border-slate-200 bg-white/95 text-slate-800 hover:border-orange-300"
                                        : "border-slate-200/70 bg-white/60 text-slate-400 line-through opacity-75 hover:opacity-100"
                                }`}
                            >
                                <LayerBadgeIcon iconKind={layer.iconKind} color={isActive ? layer.color : "#94a3b8"} />
                                <span>{layer.label}</span>
                                <span
                                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                                        isActive ? "bg-slate-100 text-slate-700" : "bg-slate-100/70 text-slate-400"
                                    }`}
                                >
                                    {layer.count}
                                </span>
                            </button>
                        );
                    })}
                </div>
            ) : null}

            {/* Top-Right Controls: Fit Targets + Full Layer Control Panel */}
            {showLayerControls ? (
                <div className="pointer-events-none absolute right-3 top-3 z-[400] flex flex-col items-end gap-2">
                    <div className="pointer-events-auto flex items-center gap-1.5">
                        {visibleGeoTargets.length > 0 ? (
                            <button
                                type="button"
                                title="Thu phóng vừa tất cả điểm đối tượng"
                                onClick={() => setFitTrigger((v) => v + 1)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white/95 px-3 text-xs font-semibold text-slate-700 shadow-md backdrop-blur-md transition hover:border-orange-300 hover:text-[#b93815]"
                            >
                                <Maximize2 size={14} />
                                <span className="hidden sm:inline">Vừa khung ({visibleGeoTargets.length})</span>
                            </button>
                        ) : null}
                        <button
                            type="button"
                            onClick={() => setControlsOpen((prev) => !prev)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white/95 px-3 text-xs font-semibold text-slate-700 shadow-md backdrop-blur-md transition hover:border-teal-300 hover:text-[#0f5c6e]"
                        >
                            <Layers size={14} />
                            <span>Lớp bản đồ</span>
                        </button>
                    </div>

                    {controlsOpen ? (
                        <div className="pointer-events-auto w-64 space-y-3 rounded-xl border border-slate-200 bg-white/95 p-3.5 text-xs shadow-lg backdrop-blur-md">
                            <div>
                                <p className="mb-1.5 font-semibold text-slate-700">Nền bản đồ</p>
                                <div className="grid grid-cols-3 gap-1">
                                    {(Object.keys(BASE_LAYERS) as BaseLayerKey[]).map((key) => (
                                        <button
                                            key={key}
                                            type="button"
                                            onClick={() => setBaseLayer(key)}
                                            className={`rounded-lg px-2 py-1.5 font-semibold transition ${
                                                baseLayer === key
                                                    ? "bg-[#b93815] text-white"
                                                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                                            }`}
                                        >
                                            {BASE_LAYERS[key].label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-2 border-t border-slate-100 pt-2.5">
                                <div className="flex items-center justify-between">
                                    <p className="font-semibold text-slate-700">Lớp đối tượng hỗ trợ</p>
                                    <div className="flex gap-2 text-[11px]">
                                        <button type="button" onClick={() => setAllLayersVisible(true)} className="font-semibold text-[#b93815] hover:underline">
                                            Tất cả
                                        </button>
                                        <button type="button" onClick={() => setAllLayersVisible(false)} className="text-slate-500 hover:underline">
                                            Ẩn hết
                                        </button>
                                    </div>
                                </div>
                                <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                                    {targetLayers.map((layer) => {
                                        const checked = !hiddenLayerKeys[layer.key];
                                        return (
                                            <label key={layer.key} className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-1.5 py-1 hover:bg-slate-50">
                                                <span className="flex min-w-0 items-center gap-2">
                                                    <input
                                                        type="checkbox"
                                                        checked={checked}
                                                        onChange={() => toggleLayerKey(layer.key)}
                                                    />
                                                    <LayerBadgeIcon iconKind={layer.iconKind} color={layer.color} />
                                                    <span className="truncate font-medium text-slate-700">{layer.label}</span>
                                                </span>
                                                <span className="shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                                                    {layer.count}
                                                </span>
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="space-y-1.5 border-t border-slate-100 pt-2.5">
                                <p className="font-semibold text-slate-700">Lớp địa giới hành chính</p>
                                <label className="flex cursor-pointer items-center gap-2 px-1.5 text-slate-700">
                                    <input
                                        type="checkbox"
                                        checked={showBoundaries}
                                        onChange={(e) => setShowBoundaries(e.target.checked)}
                                    />
                                    <span>Ranh giới toàn TP. Cần Thơ</span>
                                </label>
                            </div>

                            <div className="space-y-1.5 border-t border-slate-100 pt-2.5 lg:hidden">
                                <p className="font-semibold text-slate-700">Chú giải chấm trạng thái</p>
                                <div className="flex flex-wrap gap-2 px-1 text-[11px] text-slate-600">
                                    <span className="inline-flex items-center gap-1">
                                        <span className="h-2.5 w-2.5 rounded-full bg-[#ef4444]" />
                                        Đang kêu gọi
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                        <span className="h-2.5 w-2.5 rounded-full bg-[#0284c7]" />
                                        Đang triển khai
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                        <span className="h-2.5 w-2.5 rounded-full bg-[#10b981]" />
                                        Đã hoàn thành
                                    </span>
                                </div>
                            </div>
                        </div>
                    ) : null}
                </div>
            ) : null}

            {/* Bottom-Left Compact Status Dot Legend (desktop only to keep mobile map uncluttered) */}
            {showLayerControls ? (
                <div className="pointer-events-none absolute bottom-3 left-3 z-[400] hidden flex-wrap items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white/95 px-3 py-1.5 text-[11px] font-medium text-slate-700 shadow-md backdrop-blur-md lg:flex">
                    <span className="font-semibold text-slate-500">Chấm trạng thái:</span>
                    <span className="inline-flex items-center gap-1">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#ef4444]" />
                        Đang kêu gọi
                    </span>
                    <span className="inline-flex items-center gap-1">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#0284c7]" />
                        Đang triển khai
                    </span>
                    <span className="inline-flex items-center gap-1">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#10b981]" />
                        Đã hoàn thành
                    </span>
                </div>
            ) : null}

            {/* Full-Size Image Lightbox when clicking thumbnail inside map popup */}
            {lightbox ? (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={lightbox.title}
                    onClick={() => setLightbox(null)}
                    className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="relative flex max-h-[90vh] max-w-4xl flex-col items-center gap-3"
                    >
                        <div className="flex w-full items-center justify-between gap-4 text-white">
                            <span className="truncate text-sm font-semibold">{lightbox.title}</span>
                            <button
                                type="button"
                                aria-label="Đóng xem ảnh"
                                onClick={() => setLightbox(null)}
                                className="rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="relative flex items-center justify-center">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={lightbox.urls[lightbox.index]}
                                alt={lightbox.title}
                                className="max-h-[78vh] max-w-[90vw] rounded-2xl bg-slate-900 object-contain shadow-2xl"
                            />
                            {lightbox.urls.length > 1 ? (
                                <>
                                    <button
                                        type="button"
                                        aria-label="Ảnh trước"
                                        onClick={() =>
                                            setLightbox((prev) =>
                                                prev
                                                    ? { ...prev, index: (prev.index - 1 + prev.urls.length) % prev.urls.length }
                                                    : null
                                            )
                                        }
                                        className="absolute left-3 rounded-full bg-black/60 p-2.5 text-white hover:bg-black/80"
                                    >
                                        <ChevronLeft size={20} />
                                    </button>
                                    <button
                                        type="button"
                                        aria-label="Ảnh sau"
                                        onClick={() =>
                                            setLightbox((prev) =>
                                                prev ? { ...prev, index: (prev.index + 1) % prev.urls.length } : null
                                            )
                                        }
                                        className="absolute right-3 rounded-full bg-black/60 p-2.5 text-white hover:bg-black/80"
                                    >
                                        <ChevronRight size={20} />
                                    </button>
                                </>
                            ) : null}
                        </div>

                        {lightbox.urls.length > 1 ? (
                            <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
                                Ảnh {lightbox.index + 1} / {lightbox.urls.length}
                            </span>
                        ) : null}
                    </div>
                </div>
            ) : null}
        </div>
    );
}
