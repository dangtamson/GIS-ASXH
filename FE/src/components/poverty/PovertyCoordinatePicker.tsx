"use client";

"use client";

import { COLLECTION_MAP_LAYER_Z_INDEX } from "@/components/poverty/collection/poverty-collection-utils";
import { getValidGeoPosition } from "@/components/poverty/poverty-utils";
import { App, Button, Tooltip } from "antd";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { LocateFixed } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";

type PovertyCoordinatePickerProps = {
    latitude?: number | null;
    longitude?: number | null;
    onChange: (latitude: number, longitude: number) => void;
    onLocatingChange?: (isLocating: boolean) => void;
    hideLocateButton?: boolean;
};

const DEFAULT_CENTER: [number, number] = [10.0452, 105.7469];
const DEFAULT_ZOOM = 13;
const GOOGLE_SUBDOMAINS = ["mt0", "mt1", "mt2", "mt3"];
const pickerIcon = L.divIcon({
    className: "poverty-coordinate-picker-marker",
    html: '<span style="display:block;width:20px;height:20px;border-radius:999px;background:#1677ff;border:4px solid #dbeafe;box-shadow:0 8px 22px rgba(15,23,42,.32);"></span>',
    iconSize: [20, 20],
    iconAnchor: [10, 10],
});

function MapClickHandler({ onChange }: { onChange: (latitude: number, longitude: number) => void }) {
    useMapEvents({
        click: (event) => {
            onChange(Number(event.latlng.lat.toFixed(7)), Number(event.latlng.lng.toFixed(7)));
        },
    });

    return null;
}

function SyncMapView({ position }: { position: [number, number] | null }) {
    const map = useMap();

    useEffect(() => {
        const timeoutId = window.setTimeout(() => map.invalidateSize(), 80);
        return () => window.clearTimeout(timeoutId);
    }, [map]);

    useEffect(() => {
        if (!position) return;
        map.flyTo(position, Math.max(map.getZoom(), 16), { duration: 0.7 });
    }, [map, position]);

    return null;
}

function CurrentLocationControl({
    onLocateComplete,
    onLocatingChange,
}: {
    onLocateComplete: (latitude: number, longitude: number) => void;
    onLocatingChange?: (isLocating: boolean) => void;
}) {
    const { notification } = App.useApp();
    const map = useMap();
    const [locating, setLocating] = useState(false);

    const locateCurrentPosition = useCallback(() => {
        if (!navigator.geolocation) {
            notification.warning({ message: "Trình duyệt không hỗ trợ định vị hiện tại" });
            return;
        }

        setLocating(true);
        onLocatingChange?.(true);
        let retryCount = 0;
        const maxRetries = 2;

        const attemptGetLocation = () => {
            const handleSuccess = (position: GeolocationPosition) => {
                const { accuracy, latitude: lat, longitude: lon } = position.coords;
                const latitude = Number(lat.toFixed(7));
                const longitude = Number(lon.toFixed(7));

                // Nếu accuracy quá kém (>100m) và còn retry, thử lại
                if (accuracy > 100 && retryCount < maxRetries) {
                    retryCount++;
                    setTimeout(attemptGetLocation, 500);
                    return;
                }

                // Chỉ fill form sau khi lấy xong toạ độ cuối cùng
                onLocateComplete(latitude, longitude);
                onLocatingChange?.(false);
                map.flyTo([latitude, longitude], Math.max(map.getZoom(), 17), { duration: 0.8 });
                setLocating(false);
            };

            const handleError = (error: GeolocationPositionError) => {
                notification.warning({
                    message: "Không thể lấy vị trí hiện tại",
                    description: error.message || "Vui lòng kiểm tra quyền truy cập vị trí của trình duyệt.",
                });
                onLocatingChange?.(false);
                setLocating(false);
            };

            try {
                navigator.geolocation.getCurrentPosition(handleSuccess, handleError, {
                    enableHighAccuracy: true,
                    timeout: 10000,
                    maximumAge: 0,
                });
            } catch (err) {
                notification.warning({
                    message: "Lỗi khi lấy vị trí",
                    description: "Vui lòng thử lại.",
                });
                onLocatingChange?.(false);
                setLocating(false);
            }
        };

        attemptGetLocation();
    }, [map, notification, onLocateComplete, onLocatingChange]);

    return (
        <div className="leaflet-top leaflet-right">
            <div className="leaflet-control rounded-lg border border-gray-200 bg-white p-2 shadow-sm">
                <Tooltip title="Lấy vị trí hiện tại" placement="left">
                    <Button aria-label="Lấy vị trí hiện tại" icon={<LocateFixed size={16} />} loading={locating} onClick={locateCurrentPosition} />
                </Tooltip>
            </div>
        </div>
    );
}

export default function PovertyCoordinatePicker({
    latitude,
    longitude,
    onChange,
    onLocatingChange,
    hideLocateButton = false,
}: PovertyCoordinatePickerProps) {
    const position = getValidGeoPosition(latitude, longitude);
    const markerPosition: [number, number] | null = position ? [position.latitude, position.longitude] : null;

    return (
        <div
            className="relative min-w-0 overflow-hidden rounded-lg border border-gray-200 bg-white"
            style={{ zIndex: COLLECTION_MAP_LAYER_Z_INDEX }}
        >
            <div className="border-b border-gray-100 px-3 py-2 text-xs text-gray-500">
                Click trên bản đồ hoặc kéo marker để cập nhật vĩ độ, kinh độ.
            </div>
            <div className="relative h-[260px] min-w-0" style={{ zIndex: COLLECTION_MAP_LAYER_Z_INDEX }}>
                <MapContainer
                    center={markerPosition ?? DEFAULT_CENTER}
                    zoom={markerPosition ? 16 : DEFAULT_ZOOM}
                    minZoom={3}
                    maxZoom={21}
                    scrollWheelZoom
                    className="h-full w-full"
                    attributionControl={false}
                >
                    <TileLayer
                        url="https://{s}.google.com/vt/lyrs=m&hl=vi&x={x}&y={y}&z={z}"
                        subdomains={GOOGLE_SUBDOMAINS}
                        maxZoom={21}
                        attribution="Map data &copy; Google"
                    />
                    <MapClickHandler onChange={onChange} />
                    <SyncMapView position={markerPosition} />
                    {!hideLocateButton && <CurrentLocationControl onLocateComplete={onChange} onLocatingChange={onLocatingChange} />}
                    {markerPosition ? (
                        <Marker
                            position={markerPosition}
                            icon={pickerIcon}
                            draggable
                            eventHandlers={{
                                dragend: (event) => {
                                    const nextPosition = event.target.getLatLng();
                                    onChange(Number(nextPosition.lat.toFixed(7)), Number(nextPosition.lng.toFixed(7)));
                                },
                            }}
                        />
                    ) : null}
                </MapContainer>
            </div>
        </div>
    );
}
