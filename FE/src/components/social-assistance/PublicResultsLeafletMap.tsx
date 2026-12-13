"use client";

import L from "leaflet";
import { GeoJSON, MapContainer, Marker, Popup, TileLayer, ZoomControl, useMap } from "react-leaflet";
import type { FeatureCollection, Geometry } from "geojson";
import { getPublicSocialAssistanceMapMeasureValue } from "@/lib/social-assistance-utils";
import type { SocialAssistanceMapMeasure } from "@/lib/social-assistance-utils";
import { TARGET_STATUS_LABELS } from "@/lib/social-assistance-target-import";
import { useEffect, useMemo, useRef, useState } from "react";
import type {
    SocialAssistanceProgramTarget,
    SocialAssistancePublicMapItem,
    SocialAssistanceTargetStatus
} from "@/types/social-assistance";
import { Layers, Maximize2, Navigation } from "lucide-react";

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
    onSelectTarget?: (target: SocialAssistanceProgramTarget) => void;
    measure?: SocialAssistanceMapMeasure;
    heightClassName?: string;
    showLayerControls?: boolean;
};

const STATUS_PIN_COLORS: Record<SocialAssistanceTargetStatus, { fill: string; ring: string }> = {
    NEEDING_SUPPORT: { fill: "#dc2626", ring: "#fecaca" },
    IN_PROGRESS: { fill: "#0284c7", ring: "#bae6fd" },
    COMPLETED: { fill: "#0f766e", ring: "#99f6e4" }
};

const createTargetPinIcon = (status: SocialAssistanceTargetStatus, isFocused: boolean) => {
    const palette = STATUS_PIN_COLORS[status] ?? STATUS_PIN_COLORS.NEEDING_SUPPORT;
    const size = isFocused ? 40 : 32;
    const svg = `
      <div style="position:relative;display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;">
        ${isFocused ? `<span style="position:absolute;inset:-4px;border-radius:999px;background:${palette.ring};opacity:0.65;"></span>` : ""}
        <svg viewBox="0 0 36 44" width="${size}" height="${Math.round(size * 1.22)}" style="filter:drop-shadow(0 3px 6px rgba(15,23,42,0.35));position:relative;">
          <path d="M18 2C9.7 2 3 8.7 3 17c0 10.7 13.4 23.4 14.1 24a1.3 1.3 0 0 0 1.8 0C19.6 40.4 33 27.7 33 17 33 8.7 26.3 2 18 2z" fill="${palette.fill}" stroke="#ffffff" stroke-width="2.5"/>
          <circle cx="18" cy="16.5" r="6.5" fill="#ffffff"/>
          <circle cx="18" cy="16.5" r="3" fill="${palette.fill}"/>
        </svg>
      </div>
    `;
    return L.divIcon({
        className: "sa-target-pin-marker",
        html: svg,
        iconSize: [size, Math.round(size * 1.22)],
        iconAnchor: [size / 2, Math.round(size * 1.15)],
        popupAnchor: [0, -Math.round(size * 1.05)]
    });
};

function FitMapContent({
    data,
    targets,
    fitTrigger
}: {
    data: FeatureCollection<Geometry, WardProperties>;
    targets: SocialAssistanceProgramTarget[];
    fitTrigger: number;
}) {
    const map = useMap();
    useEffect(() => {
        const coords = targets
            .filter((t) => typeof t.latitude === "number" && typeof t.longitude === "number")
            .map((t) => [t.latitude as number, t.longitude as number] as [number, number]);

        if (coords.length > 0 && fitTrigger > 0) {
            const bounds = L.latLngBounds(coords);
            if (bounds.isValid()) {
                map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15, animate: true });
                return;
            }
        }

        const layer = L.geoJSON(data);
        const bounds = layer.getBounds();
        if (bounds.isValid()) {
            map.fitBounds(bounds, { padding: [24, 24], maxZoom: 12, animate: false });
        }
    }, [data, fitTrigger, map, targets]);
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
        map.flyTo([target.latitude, target.longitude], Math.max(map.getZoom(), 15), { duration: 0.65 });
        const marker = markerRefs.current[focusedTargetId];
        if (marker) {
            window.setTimeout(() => marker.openPopup(), 350);
        }
    }, [focusedTargetId, map, markerRefs, targets]);
    return null;
}

const formatBudget = (amount: number | null | undefined) =>
    amount != null && amount > 0 ? `${amount.toLocaleString("vi-VN")} đ` : null;

export default function PublicResultsLeafletMap({
    features,
    items = [],
    targets = [],
    focusedTargetId = null,
    onSelectTarget,
    measure = "recipients",
    heightClassName = "h-[62vh] min-h-[420px]",
    showLayerControls = true
}: Props) {
    const [baseLayer, setBaseLayer] = useState<BaseLayerKey>("streets");
    const [showBoundaries, setShowBoundaries] = useState(true);
    const [showTargets, setShowTargets] = useState(true);
    const [controlsOpen, setControlsOpen] = useState(false);
    const [fitTrigger, setFitTrigger] = useState(0);
    const markerRefs = useRef<Record<string, L.Marker | null>>({});

    const geoTargets = useMemo(
        () =>
            targets.filter(
                (t) =>
                    typeof t.latitude === "number" &&
                    typeof t.longitude === "number" &&
                    Number.isFinite(t.latitude) &&
                    Number.isFinite(t.longitude)
            ),
        [targets]
    );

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

    const maxMeasureValue = Math.max(
        1,
        ...[...wardTotals.values()].map((value) => getPublicSocialAssistanceMapMeasureValue(value, measure))
    );

    return (
        <div className="relative w-full">
            <MapContainer
                center={[10.0452, 105.7469]}
                zoom={11}
                minZoom={3}
                maxZoom={21}
                zoomControl={false}
                attributionControl={false}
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
                <FitMapContent data={features} targets={geoTargets} fitTrigger={fitTrigger} />
                <FocusTargetController focusedTargetId={focusedTargetId} targets={geoTargets} markerRefs={markerRefs} />

                {showBoundaries ? (
                    <GeoJSON
                        key={JSON.stringify([measure, [...wardTotals], geoTargets.length > 0])}
                        data={features}
                        style={(feature) => {
                            const properties = feature?.properties as WardProperties | undefined;
                            const provinceCode = String(properties?.parent?.adcode ?? "");
                            const wardCode = String(properties?.adcode ?? "");
                            const total = wardTotals.get(`${provinceCode}:${wardCode}`);
                            const ratio = total ? getPublicSocialAssistanceMapMeasureValue(total, measure) / maxMeasureValue : 0;
                            const fillColor = !total ? "#cbd5e1" : ratio > 0.66 ? "#0f5c6e" : ratio > 0.33 ? "#0d9488" : "#99f6e4";
                            return {
                                color: "#0f4c5c",
                                weight: 1.3,
                                opacity: 0.78,
                                fillColor,
                                fillOpacity: geoTargets.length > 0 ? (total ? 0.24 : 0.1) : (total ? 0.52 : 0.18)
                            };
                        }}
                        onEachFeature={(feature, layer) => {
                            const properties = feature.properties as WardProperties;
                            const provinceCode = String(properties.parent?.adcode ?? "");
                            const wardCode = String(properties.adcode ?? "");
                            const total = wardTotals.get(`${provinceCode}:${wardCode}`);
                            const wardTargetCount = geoTargets.filter((t) => t.wardCode === wardCode).length;
                            if (total || wardTargetCount > 0) {
                                const wardName = properties.name ?? `Xã/phường ${wardCode}`;
                                layer.bindPopup(
                                    `<div style="min-width:190px;font-family:var(--font-plus-jakarta),sans-serif;padding:2px 0;">` +
                                    `<div style="font-weight:700;font-size:13px;color:#0f172a;margin-bottom:6px;padding-bottom:5px;border-bottom:1px solid #e2e8f0;">${wardName}</div>` +
                                    (wardTargetCount > 0
                                        ? `<div style="display:flex;justify-content:space-between;gap:12px;font-size:12px;color:#475569;margin-bottom:3px;"><span>Điểm cần hỗ trợ</span><strong style="color:#dc2626;">${wardTargetCount} điểm</strong></div>`
                                        : "") +
                                    (total
                                        ? `<div style="display:flex;justify-content:space-between;gap:12px;font-size:12px;color:#475569;margin-bottom:3px;"><span>Lượt / hộ ghi nhận</span><strong style="color:#0f5c6e;">${total.recipientCount.toLocaleString("vi-VN")}</strong></div>`
                                        : "") +
                                    `</div>`
                                );
                            }
                        }}
                    />
                ) : null}

                {showTargets
                    ? geoTargets.map((target) => {
                        const isFocused = target.id === focusedTargetId;
                        const statusLabel = TARGET_STATUS_LABELS[target.status] ?? "Đang kêu gọi";
                        const budgetText = formatBudget(target.estimatedBudget);
                        const customEntries = Object.entries(target.customFields ?? {}).slice(0, 3);
                        const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                            `${target.latitude},${target.longitude}`
                        )}&travelmode=driving`;

                        return (
                            <Marker
                                key={target.id}
                                position={[target.latitude as number, target.longitude as number]}
                                icon={createTargetPinIcon(target.status, isFocused)}
                                ref={(instance) => {
                                    markerRefs.current[target.id] = instance;
                                }}
                                eventHandlers={{
                                    click: () => {
                                        if (onSelectTarget) onSelectTarget(target);
                                    }
                                }}
                            >
                                <Popup maxWidth={310} minWidth={250}>
                                    <div className="space-y-2.5 text-slate-800" style={{ fontFamily: "var(--font-plus-jakarta), sans-serif" }}>
                                        {target.coverImageUrl ? (
                                            <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                <img
                                                    src={target.coverImageUrl}
                                                    alt={target.name}
                                                    className="h-32 w-full object-cover"
                                                />
                                            </div>
                                        ) : null}
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-[#0f5c6e] ring-1 ring-teal-200/80">
                                                {target.targetType}
                                            </span>
                                            <span
                                                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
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
                                        <div>
                                            <p className="!m-0 text-sm font-bold text-slate-900">{target.name}</p>
                                            {target.programTitle ? (
                                                <p className="!mb-0 !mt-0.5 text-xs font-medium text-[#0f5c6e]">
                                                    Chương trình: {target.programTitle}
                                                </p>
                                            ) : null}
                                        </div>
                                        {(target.address || target.wardName) ? (
                                            <p className="!m-0 text-xs text-slate-600">
                                                {[target.address, target.wardName].filter(Boolean).join(", ")}
                                            </p>
                                        ) : null}
                                        {(target.quantityLabel || budgetText) ? (
                                            <div className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs">
                                                {target.quantityLabel ? (
                                                    <div><strong>Quy mô:</strong> {target.quantityLabel}</div>
                                                ) : null}
                                                {budgetText ? (
                                                    <div>
                                                        <strong>Kinh phí dự kiến:</strong>{" "}
                                                        <span className="font-bold text-[#b91c1c]">{budgetText}</span>
                                                    </div>
                                                ) : null}
                                            </div>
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
                                            {onSelectTarget ? (
                                                <button
                                                    type="button"
                                                    onClick={() => onSelectTarget(target)}
                                                    className="rounded-lg bg-[#0f5c6e] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0c4756]"
                                                >
                                                    Xem chi tiết
                                                </button>
                                            ) : <span />}
                                            <a
                                                href={mapsUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f5c6e] hover:underline"
                                            >
                                                <Navigation size={12} />
                                                <span>Chỉ đường</span>
                                            </a>
                                        </div>
                                    </div>
                                </Popup>
                            </Marker>
                        );
                    })
                    : null}
            </MapContainer>

            {/* Map Overlay Controls: Base Layer + Toggle Layers + Fit Targets */}
            {showLayerControls ? (
                <div className="pointer-events-none absolute right-3 top-3 z-[400] flex flex-col items-end gap-2">
                    <div className="pointer-events-auto flex items-center gap-1.5">
                        {geoTargets.length > 0 ? (
                            <button
                                type="button"
                                title="Thu phóng vừa tất cả điểm đối tượng"
                                onClick={() => setFitTrigger((v) => v + 1)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white/95 px-3 text-xs font-semibold text-slate-700 shadow-md backdrop-blur-md transition hover:border-teal-300 hover:text-[#0f5c6e]"
                            >
                                <Maximize2 size={14} />
                                <span className="hidden sm:inline">Vừa khung ({geoTargets.length})</span>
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
                        <div className="pointer-events-auto w-56 space-y-3 rounded-xl border border-slate-200 bg-white/95 p-3 text-xs shadow-lg backdrop-blur-md">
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
                                                    ? "bg-[#0f5c6e] text-white"
                                                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                                            }`}
                                        >
                                            {BASE_LAYERS[key].label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div className="space-y-1.5 border-t border-slate-100 pt-2">
                                <p className="font-semibold text-slate-700">Lớp dữ liệu hiển thị</p>
                                <label className="flex cursor-pointer items-center gap-2 text-slate-700">
                                    <input
                                        type="checkbox"
                                        checked={showTargets}
                                        onChange={(e) => setShowTargets(e.target.checked)}
                                    />
                                    <span>Điểm đối tượng hỗ trợ ({geoTargets.length})</span>
                                </label>
                                <label className="flex cursor-pointer items-center gap-2 text-slate-700">
                                    <input
                                        type="checkbox"
                                        checked={showBoundaries}
                                        onChange={(e) => setShowBoundaries(e.target.checked)}
                                    />
                                    <span>Ranh giới xã/phường</span>
                                </label>
                            </div>
                        </div>
                    ) : null}
                </div>
            ) : null}

            {/* Compact Legend */}
            {geoTargets.length > 0 && showTargets ? (
                <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white/95 px-3 py-1.5 text-[11px] font-medium text-slate-700 shadow-md backdrop-blur-md">
                    <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#dc2626]" />
                        Đang kêu gọi
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#0284c7]" />
                        Đang triển khai
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#0f766e]" />
                        Đã hoàn thành
                    </span>
                </div>
            ) : null}
        </div>
    );
}
