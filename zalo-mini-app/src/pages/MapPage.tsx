import BottomNav from "@/components/BottomNav";
import TargetDetailSheet from "@/components/TargetDetailSheet";
import TopBar from "@/components/TopBar";
import { publicApi } from "@/services/api";
import type { PublicOverview, PublicTarget } from "@/types/social-assistance";
import { formatCompactVnd, normalizeVi, resolveTargetStatusMeta } from "@/utils/format";
import L from "leaflet";
import {
  ChevronUp,
  Layers,
  List,
  MapPin,
  Maximize2,
  Search,
  SlidersHorizontal,
  X
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Page, Sheet, Spinner, useSearchParams } from "zmp-ui";

type BaseLayerMode = "street" | "satellite";
type LayerKey = "bridge" | "house" | "request" | "other";

interface CanThoFeatureProps {
  adcode?: number | string;
  name?: string;
}

const LAYER_META: Record<
  LayerKey,
  { label: string; color: string; bgActive: string; iconSvg: string }
> = {
  bridge: {
    label: "Cầu",
    color: "#0284c7",
    bgActive: "bg-sky-600 text-white border-sky-600",
    iconSvg: `<path d="M4 15h16M5 15V9.5C5 9.5 8 7 12 7s7 2.5 7 2.5V15M8.5 15v-3.5M12 15v-5M15.5 15v-3.5" stroke="white" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`
  },
  house: {
    label: "Nhà ở",
    color: "#d97706",
    bgActive: "bg-amber-600 text-white border-amber-600",
    iconSvg: `<path d="M4 11.5L12 5l8 6.5M6.5 10.5V18h11v-7.5M10 18v-4h4v4" stroke="white" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`
  },
  request: {
    label: "Yêu cầu hỗ trợ",
    color: "#e11d48",
    bgActive: "bg-rose-600 text-white border-rose-600",
    iconSvg: `<circle cx="12" cy="8.5" r="3" stroke="white" stroke-width="1.9" fill="none"/><path d="M6.5 18c0-3 2.5-4.8 5.5-4.8s5.5 1.8 5.5 4.8" stroke="white" stroke-width="1.9" stroke-linecap="round" fill="none"/>`
  },
  other: {
    label: "Khác",
    color: "#0f766e",
    bgActive: "bg-teal-600 text-white border-teal-600",
    iconSvg: `<path d="M12 19s-6.5-4.2-6.5-9A3.8 3.8 0 0 1 12 7.2 3.8 3.8 0 0 1 18.5 10c0 4.8-6.5 9-6.5 9z" stroke="white" stroke-width="1.9" stroke-linejoin="round" fill="none"/>`
  }
};

const classifyTargetLayer = (target: PublicTarget): LayerKey => {
  if (target.sourceKind === "REQUEST") return "request";
  const key = normalizeVi(target.targetType || "");
  if (key.includes("yeu cau")) return "request";
  if (key.includes("cau") || key.includes("bridge")) return "bridge";
  if (key.includes("nha") || key.includes("house") || key.includes("mai am")) return "house";
  return "other";
};

const createMarkerIcon = (target: PublicTarget, isSelected: boolean): L.DivIcon => {
  const layer = classifyTargetLayer(target);
  const meta = LAYER_META[layer];
  const statusMeta = resolveTargetStatusMeta(target);
  const scale = isSelected ? 1.18 : 1;
  const html = `
    <div style="position:relative;width:36px;height:42px;transform:scale(${scale});transform-origin:bottom center;transition:transform 0.16s ease;">
      <svg width="36" height="42" viewBox="0 0 36 42" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M18 41C18 41 33 28.5 33 17C33 8.71573 26.2843 2 18 2C9.71573 2 3 8.71573 3 17C3 28.5 18 41 18 41Z" fill="${meta.color}" stroke="white" stroke-width="2.4"/>
        <g transform="translate(6,5)">${meta.iconSvg}</g>
      </svg>
      <span style="position:absolute;top:0;right:1px;width:11px;height:11px;border-radius:999px;background:${statusMeta.dotColor};border:2px solid white;box-shadow:0 1px 3px rgba(0,0,0,0.3);"></span>
    </div>
  `;
  return L.divIcon({
    html,
    className: "",
    iconSize: [36, 42],
    iconAnchor: [18, 41]
  });
};

export default function MapPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTargetId = searchParams.get("targetId") || "";

  const [targets, setTargets] = useState<PublicTarget[]>([]);
  const [overview, setOverview] = useState<PublicOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [wardCode, setWardCode] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [baseLayer, setBaseLayer] = useState<BaseLayerMode>("street");
  const [activeLayers, setActiveLayers] = useState<Record<LayerKey, boolean>>({
    bridge: true,
    house: true,
    request: true,
    other: true
  });

  const [selectedTarget, setSelectedTarget] = useState<PublicTarget | null>(null);
  const [listSheetOpen, setListSheetOpen] = useState(false);
  const [listTab, setListTab] = useState<"targets" | "wards">("targets");

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const geoLayerRef = useRef<L.GeoJSON | null>(null);
  const markerGroupRef = useRef<L.LayerGroup | null>(null);
  const canThoBoundsRef = useRef<L.LatLngBounds | null>(null);
  const handledInitialTargetRef = useRef(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [t, ov] = await Promise.all([publicApi.getTargets(), publicApi.getOverview()]);
        if (!active) return;
        setTargets(t);
        setOverview(ov);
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

  const layerCounts = useMemo(() => {
    const counts: Record<LayerKey, number> = { bridge: 0, house: 0, request: 0, other: 0 };
    for (const t of targets) {
      counts[classifyTargetLayer(t)] += 1;
    }
    return counts;
  }, [targets]);

  const wardOptions = useMemo(() => {
    const list = overview?.wardSummaries ?? [];
    return [...list].sort((a, b) => a.wardName.localeCompare(b.wardName, "vi"));
  }, [overview]);

  const filteredTargets = useMemo(() => {
    const q = normalizeVi(search);
    return targets.filter((t) => {
      const layer = classifyTargetLayer(t);
      if (!activeLayers[layer]) return false;
      if (wardCode && String(t.wardCode || "") !== wardCode) return false;
      if (!q) return true;
      return normalizeVi(
        `${t.name} ${t.wardName || ""} ${t.address || ""} ${t.targetType} ${t.programTitle || ""}`
      ).includes(q);
    });
  }, [targets, activeLayers, wardCode, search]);

  const mappableTargets = useMemo(
    () =>
      filteredTargets.filter(
        (t) =>
          typeof t.latitude === "number" &&
          typeof t.longitude === "number" &&
          Number.isFinite(t.latitude) &&
          Number.isFinite(t.longitude)
      ),
    [filteredTargets]
  );

  // Initialize Leaflet Map + Can Tho GeoJSON once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [9.82, 105.78],
      zoom: 9.25,
      zoomSnap: 0.25,
      zoomDelta: 0.5,
      minZoom: 8.5,
      maxZoom: 18,
      zoomControl: false,
      attributionControl: false
    });

    L.control.zoom({ position: "bottomright" }).addTo(map);
    markerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    let cancelled = false;
    fetch("./data/cantho.json")
      .then((res) => res.json())
      .then((geojson) => {
        if (cancelled || !mapRef.current) return;
        const geoLayer = L.geoJSON(geojson, {
          style: () => ({
            color: "#9a3412",
            weight: 1.15,
            opacity: 0.72,
            fillColor: "#dcfce7",
            fillOpacity: 0.22
          }),
          onEachFeature: (feature, layer) => {
            const props = (feature.properties || {}) as CanThoFeatureProps;
            if (props.name) {
              layer.bindTooltip(props.name, {
                sticky: true,
                direction: "top",
                className: "text-[11px] font-semibold"
              });
            }
            layer.on("click", () => {
              if (props.adcode) {
                setWardCode((prev) => (prev === String(props.adcode) ? "" : String(props.adcode)));
              }
            });
          }
        }).addTo(map);

        geoLayerRef.current = geoLayer;
        const bounds = geoLayer.getBounds();
        if (bounds.isValid()) {
          canThoBoundsRef.current = bounds;
          map.fitBounds(bounds, { padding: [18, 18], animate: false });
          const fitZoom = Math.max(8.5, Math.floor(map.getZoom() * 4) / 4);
          map.setMinZoom(fitZoom);
          map.setMaxBounds(bounds.pad(0.12));
          map.options.maxBoundsViscosity = 1.0;
        }
      })
      .catch(() => {
        // Fallback bounds if GeoJSON unavailable
        const fallback = L.latLngBounds([9.2, 105.2], [10.35, 106.35]);
        canThoBoundsRef.current = fallback;
        map.fitBounds(fallback, { padding: [16, 16], animate: false });
        map.setMaxBounds(fallback.pad(0.1));
      });

    const resizeTimer = window.setTimeout(() => map.invalidateSize(), 250);

    return () => {
      cancelled = true;
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      geoLayerRef.current = null;
      markerGroupRef.current = null;
    };
  }, []);

  // Switch tile base layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const tileUrl =
      baseLayer === "satellite"
        ? "https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}"
        : "https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}&hl=vi";
    const layer = L.tileLayer(tileUrl, {
      maxZoom: 19,
      subdomains: ["mt0", "mt1", "mt2", "mt3"]
    }).addTo(map);
    layer.bringToBack();
    tileLayerRef.current = layer;
  }, [baseLayer]);

  // Highlight selected ward polygon & zoom if chosen
  useEffect(() => {
    const geoLayer = geoLayerRef.current;
    const map = mapRef.current;
    if (!geoLayer || !map) return;
    let matchedBounds: L.LatLngBounds | null = null;
    geoLayer.eachLayer((layer) => {
      const feature = (layer as L.GeoJSON & { feature?: { properties?: CanThoFeatureProps } }).feature;
      const adcode = String(feature?.properties?.adcode || "");
      const isSelected = Boolean(wardCode && adcode === wardCode);
      (layer as L.Path).setStyle({
        color: isSelected ? "#b91c1c" : "#9a3412",
        weight: isSelected ? 2.4 : 1.15,
        fillColor: isSelected ? "#fb923c" : "#dcfce7",
        fillOpacity: isSelected ? 0.34 : 0.22
      });
      if (isSelected && "getBounds" in layer && typeof (layer as L.Polygon).getBounds === "function") {
        matchedBounds = (layer as L.Polygon).getBounds();
      }
    });
    if (matchedBounds) {
      map.fitBounds(matchedBounds, { padding: [36, 36], maxZoom: 13.5, animate: true });
    }
  }, [wardCode]);

  // Render target markers
  useEffect(() => {
    const group = markerGroupRef.current;
    if (!group) return;
    group.clearLayers();
    for (const target of mappableTargets) {
      const marker = L.marker([target.latitude as number, target.longitude as number], {
        icon: createMarkerIcon(target, selectedTarget?.id === target.id)
      });
      marker.on("click", () => {
        setSelectedTarget(target);
        mapRef.current?.panTo([target.latitude as number, target.longitude as number], { animate: true });
      });
      marker.addTo(group);
    }
  }, [mappableTargets, selectedTarget?.id]);

  // Handle ?targetId=... deep link once targets arrive
  useEffect(() => {
    if (!initialTargetId || handledInitialTargetRef.current || targets.length === 0) return;
    const found = targets.find((t) => t.id === initialTargetId || t.requestId === initialTargetId);
    if (!found) return;
    handledInitialTargetRef.current = true;
    setSelectedTarget(found);
    if (typeof found.latitude === "number" && typeof found.longitude === "number" && mapRef.current) {
      mapRef.current.setView([found.latitude, found.longitude], 13.5, { animate: true });
    }
    setSearchParams({}, { replace: true });
  }, [initialTargetId, targets, setSearchParams]);

  const handleResetView = () => {
    setWardCode("");
    if (canThoBoundsRef.current && mapRef.current) {
      mapRef.current.fitBounds(canThoBoundsRef.current, { padding: [18, 18], animate: true });
    }
  };

  const toggleLayer = (key: LayerKey) => {
    setActiveLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const focusTargetFromList = (target: PublicTarget) => {
    setListSheetOpen(false);
    setSelectedTarget(target);
    if (typeof target.latitude === "number" && typeof target.longitude === "number" && mapRef.current) {
      mapRef.current.setView([target.latitude, target.longitude], 14, { animate: true });
    }
  };

  const activeFilterCount =
    (wardCode ? 1 : 0) +
    Object.values(activeLayers).filter((v) => !v).length;

  return (
    <Page className="flex h-[100dvh] flex-col overflow-hidden bg-[#fffaf5]">
      <TopBar title="Bản đồ số TP. Cần Thơ" subtitle="103 xã, phường · Dữ liệu công khai" />

      {/* Compact mobile search bar + expandable filters */}
      <div className="z-[700] border-b border-orange-200/70 bg-white px-3 py-2 shadow-xs">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm đối tượng, xã/phường..."
              className="w-full rounded-xl border border-orange-200/80 bg-[#fffaf5] py-2 pl-9 pr-8 text-xs text-slate-800 outline-none focus:border-[#b93815]"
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

          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`relative inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-bold transition ${
              showFilters || activeFilterCount > 0
                ? "border-[#b93815] bg-[#b93815] text-white"
                : "border-orange-200 bg-orange-50/70 text-[#9a2810]"
            }`}
          >
            <SlidersHorizontal size={14} />
            <span>Lọc</span>
            {activeFilterCount > 0 ? (
              <span className="ml-0.5 rounded-full bg-white/25 px-1.5 text-[10px]">{activeFilterCount}</span>
            ) : null}
          </button>
        </div>

        {showFilters ? (
          <div className="mt-2 space-y-2 border-t border-orange-100 pt-2">
            <div className="flex items-center gap-2">
              <select
                value={wardCode}
                onChange={(e) => setWardCode(e.target.value)}
                className="flex-1 rounded-xl border border-orange-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 outline-none focus:border-[#b93815]"
              >
                <option value="">Toàn TP. Cần Thơ (103 xã, phường)</option>
                {wardOptions.map((w) => (
                  <option key={w.wardCode} value={w.wardCode}>
                    {w.wardName}
                  </option>
                ))}
              </select>
              {wardCode ? (
                <button
                  type="button"
                  onClick={handleResetView}
                  className="shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold text-slate-600"
                >
                  Đặt lại
                </button>
              ) : null}
            </div>

            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
              {(["bridge", "house", "request", "other"] as LayerKey[]).map((key) => {
                const count = layerCounts[key];
                if (key === "other" && count === 0) return null;
                const active = activeLayers[key];
                const meta = LAYER_META[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleLayer(key)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                      active ? meta.bgActive : "border-slate-200 bg-slate-50 text-slate-500"
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: active ? "#ffffff" : meta.color }}
                    />
                    <span>{meta.label}</span>
                    <span className="opacity-85">({count})</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>

      {/* Full remaining height map container */}
      <div className="relative flex-1 overflow-hidden">
        <div ref={mapContainerRef} className="h-full w-full" />

        {loading ? (
          <div className="pointer-events-none absolute inset-0 z-[650] flex items-center justify-center bg-white/50 backdrop-blur-[1px]">
            <Spinner visible />
          </div>
        ) : null}

        {/* Top-left compact layer summary chips */}
        <div className="pointer-events-none absolute left-2.5 right-2.5 top-2.5 z-[600] flex items-start justify-between gap-2">
          <div className="pointer-events-auto flex flex-wrap gap-1.5">
            {(["bridge", "house", "request"] as LayerKey[]).map((key) => {
              const active = activeLayers[key];
              const meta = LAYER_META[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleLayer(key)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold shadow-sm backdrop-blur-md transition ${
                    active
                      ? "border-white/80 bg-white/95 text-slate-800"
                      : "border-slate-200 bg-slate-100/80 text-slate-400 line-through"
                  }`}
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: meta.color }} />
                  <span>{meta.label}</span>
                  <span className="font-extrabold text-[#b93815]">{layerCounts[key]}</span>
                </button>
              );
            })}
          </div>

          {/* Map quick controls */}
          <div className="pointer-events-auto flex flex-col gap-1.5">
            <button
              type="button"
              aria-label="Vừa khung TP. Cần Thơ"
              onClick={handleResetView}
              className="grid h-9 w-9 place-items-center rounded-xl border border-orange-200/80 bg-white/95 text-[#9a2810] shadow-sm active:scale-95"
            >
              <Maximize2 size={16} />
            </button>
            <button
              type="button"
              aria-label="Đổi nền bản đồ"
              onClick={() => setBaseLayer((m) => (m === "street" ? "satellite" : "street"))}
              className={`grid h-9 w-9 place-items-center rounded-xl border shadow-sm active:scale-95 ${
                baseLayer === "satellite"
                  ? "border-[#b93815] bg-[#b93815] text-white"
                  : "border-orange-200/80 bg-white/95 text-[#9a2810]"
              }`}
            >
              <Layers size={16} />
            </button>
          </div>
        </div>

        {/* Floating status legend + List button well above BottomNav */}
        <div className="pointer-events-none absolute inset-x-3 bottom-[80px] z-[600] flex items-end justify-between gap-2">
          <button
            type="button"
            onClick={() => setListSheetOpen(true)}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-white/95 px-3.5 py-2 text-xs font-extrabold text-[#9a2810] shadow-lg backdrop-blur-md active:scale-95"
          >
            <List size={15} />
            <span>Danh sách</span>
            <span className="rounded-full bg-[#b93815] px-1.5 py-0.5 text-[10.5px] font-bold text-white">
              {filteredTargets.length}
            </span>
            <ChevronUp size={14} />
          </button>

          <div className="pointer-events-auto hidden items-center gap-2 rounded-full border border-orange-100 bg-white/90 px-2.5 py-1 text-[10px] font-semibold text-slate-600 shadow-sm min-[380px]:flex">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-rose-500" />
              Kêu gọi
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-sky-600" />
              Triển khai
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Hoàn thành
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Sheet for Targets & Wards list */}
      <Sheet
        visible={listSheetOpen}
        onClose={() => setListSheetOpen(false)}
        autoHeight
        mask
        handler
        swipeToClose
      >
        <div className="flex max-h-[75vh] flex-col px-4 pb-6 pt-1">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="m-0 text-sm font-extrabold text-slate-900">Danh sách trên bản đồ</h3>
            <div className="inline-flex rounded-xl bg-orange-50 p-0.5 ring-1 ring-orange-200/80">
              <button
                type="button"
                onClick={() => setListTab("targets")}
                className={`rounded-lg border-0 px-3 py-1 text-[11.5px] font-bold transition ${
                  listTab === "targets" ? "bg-[#b93815] text-white" : "bg-transparent text-[#9a2810]"
                }`}
              >
                Đối tượng ({filteredTargets.length})
              </button>
              <button
                type="button"
                onClick={() => setListTab("wards")}
                className={`rounded-lg border-0 px-3 py-1 text-[11.5px] font-bold transition ${
                  listTab === "wards" ? "bg-[#b93815] text-white" : "bg-transparent text-[#9a2810]"
                }`}
              >
                Xã/Phường ({wardOptions.length})
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto pr-0.5">
            {listTab === "targets" ? (
              filteredTargets.length === 0 ? (
                <div className="rounded-xl bg-slate-50 py-8 text-center text-xs text-slate-500">
                  Không có đối tượng phù hợp bộ lọc hiện tại.
                </div>
              ) : (
                filteredTargets.map((item) => {
                  const statusMeta = resolveTargetStatusMeta(item);
                  const layer = classifyTargetLayer(item);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => focusTargetFromList(item)}
                      className="flex w-full items-start gap-2.5 rounded-xl border border-orange-200/70 bg-white p-2.5 text-left active:scale-[0.99]"
                    >
                      <span
                        className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-white"
                        style={{ backgroundColor: LAYER_META[layer].color }}
                      >
                        <MapPin size={15} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[10px] font-bold text-[#9a2810]">
                            {item.targetType}
                          </span>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${statusMeta.badgeClass}`}>
                            {statusMeta.label}
                          </span>
                        </div>
                        <p className="m-0 mt-1 line-clamp-2 text-xs font-extrabold text-slate-900">{item.name}</p>
                        <p className="m-0 mt-0.5 truncate text-[11px] text-slate-500">
                          {[item.wardName, item.address].filter(Boolean).join(" · ") || "TP. Cần Thơ"}
                        </p>
                        {item.estimatedBudget ? (
                          <p className="m-0 mt-1 text-[11px] font-bold text-[#b93815]">
                            Nhu cầu: {formatCompactVnd(item.estimatedBudget)}
                          </p>
                        ) : null}
                      </div>
                    </button>
                  );
                })
              )
            ) : (
              wardOptions.map((w) => {
                const countInWard = targets.filter((t) => String(t.wardCode || "") === w.wardCode).length;
                const isSelected = wardCode === w.wardCode;
                return (
                  <button
                    key={w.wardCode}
                    type="button"
                    onClick={() => {
                      setWardCode(isSelected ? "" : w.wardCode);
                      setListSheetOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left ${
                      isSelected
                        ? "border-[#b93815] bg-orange-50 text-[#9a2810]"
                        : "border-slate-200 bg-white text-slate-800"
                    }`}
                  >
                    <div>
                      <p className="m-0 text-xs font-bold">{w.wardName}</p>
                      <p className="m-0 mt-0.5 text-[10.5px] text-slate-500">Mã địa bàn: {w.wardCode}</p>
                    </div>
                    <span className="rounded-full bg-orange-100/80 px-2.5 py-0.5 text-[11px] font-extrabold text-[#9a2810]">
                      {countInWard} điểm
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </Sheet>

      <TargetDetailSheet
        target={selectedTarget}
        onClose={() => setSelectedTarget(null)}
        showMapButton={false}
      />

      <BottomNav />
    </Page>
  );
}
