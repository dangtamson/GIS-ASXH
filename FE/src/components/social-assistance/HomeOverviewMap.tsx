"use client";

import canThoBoundaryGeoJson from "@/components/poverty/command-dashboard/data/cantho.json";
import type {
    PublicWardOverviewSummary,
    SocialAssistanceProgramTarget,
    SocialAssistancePublicMapItem
} from "@/types/social-assistance";
import type { FeatureCollection, Geometry } from "geojson";
import { useMemo } from "react";
import PublicResultsLeafletMap from "./PublicResultsLeafletMap";

type WardProperties = { adcode?: number; name?: string; parent?: { adcode?: number } };
const FULL_CANTHO_BOUNDARIES = canThoBoundaryGeoJson as FeatureCollection<Geometry, WardProperties>;

type HomeOverviewMapProps = {
    slug: string;
    targets: SocialAssistanceProgramTarget[];
    wardSummaries?: PublicWardOverviewSummary[];
    heightClassName?: string;
};

export default function HomeOverviewMap({
    slug,
    targets,
    wardSummaries = [],
    heightClassName = "h-[340px] sm:h-[400px] lg:h-[440px]"
}: HomeOverviewMapProps) {
    const mapItems = useMemo<SocialAssistancePublicMapItem[]>(() => {
        const year = String(new Date().getFullYear());
        return wardSummaries.map((ward) => ({
            periodStart: year,
            periodEnd: year,
            programId: "overview",
            programTitle: "Tổng hợp địa bàn",
            provinceCode: "92",
            wardCode: ward.wardCode,
            recipientCount: ward.supportedCount || ward.totalCount,
            deliveredCashAmount: 0,
            deliveredItemCount: 0
        }));
    }, [wardSummaries]);

    return (
        <PublicResultsLeafletMap
            features={FULL_CANTHO_BOUNDARIES}
            items={mapItems}
            targets={targets}
            publicSlug={slug}
            heightClassName={heightClassName}
            showLayerControls={false}
            scrollWheelZoom={false}
        />
    );
}
