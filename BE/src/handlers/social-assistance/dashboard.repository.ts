import { and, asc, desc, eq, gte, inArray, lt, or, type SQL } from "drizzle-orm";
import type { PovertyAccessScope } from "@/handlers/admin/resources/poverty/poverty.scope.ts";
import {
    socialAssistanceAllocations,
    socialAssistanceDispatches,
    socialAssistancePledges,
    socialAssistanceProgramNews,
    socialAssistancePrograms,
    socialAssistanceProgramTargets,
    socialAssistanceRequests,
    wards
} from "@/schema.ts";
import { db } from "@/services/db/drizzle.ts";
import type { SocialAssistanceDashboardFilters } from "./dashboard.schemas.ts";

type DashboardRequestRow = {
    id: string;
    status: string;
    provinceCode: string;
    wardCode: string;
    areaId: string | null;
    phone: string;
};

type DashboardPledgeRow = {
    programId: string | null;
    pledgeType: string;
    pledgedAmount: number | null;
    receivedAmount: number | null;
    status: string;
};

type DashboardAllocationRow = {
    requestId: string;
    programId: string;
    plannedCashAmount: number | null;
    deliveredCashAmount: number | null;
    status: string;
};

const normalizePhone = (phone: string): string => {
    const digits = phone.replace(/\D/g, "");
    return digits.startsWith("84") && digits.length >= 10 ? `0${digits.slice(2)}` : digits;
};

const addAmount = (current: number, amount: number | null): number => current + (amount ?? 0);

export const aggregateSocialAssistanceDashboard = (
    requests: DashboardRequestRow[],
    pledges: DashboardPledgeRow[],
    allocations: DashboardAllocationRow[]
) => {
    const allocationsByRequest = new Map<string, DashboardAllocationRow[]>();
    for (const allocation of allocations) {
        const rows = allocationsByRequest.get(allocation.requestId) ?? [];
        rows.push(allocation);
        allocationsByRequest.set(allocation.requestId, rows);
    }

    const duplicateGroups = new Map<string, string[]>();
    for (const request of requests) {
        if (request.status === "REJECTED") continue;
        const phone = normalizePhone(request.phone);
        if (phone.length < 8) continue;
        const key = `${request.provinceCode}:${request.wardCode}:${phone}`;
        const ids = duplicateGroups.get(key) ?? [];
        ids.push(request.id);
        duplicateGroups.set(key, ids);
    }
    const duplicateReviewIds = new Set(
        [...duplicateGroups.values()].filter((ids) => ids.length > 1).flat()
    );

    const summary = {
        requestsReceived: requests.length,
        requestsVerified: requests.filter((request) => request.status === "VERIFIED").length,
        awaitingAllocation: requests.filter(
            (request) => request.status === "VERIFIED" && !allocationsByRequest.has(request.id)
        ).length,
        allocatedCases: allocationsByRequest.size,
        completedCases: [...allocationsByRequest.values()].filter((requestAllocations) =>
            requestAllocations.every((allocation) => allocation.status === "DELIVERED" || allocation.status === "RECONCILED")
        ).length,
        openReviewBacklog: requests.filter(
            (request) => request.status === "RECEIVED" || request.status === "IN_REVIEW" || request.status === "NEEDS_INFORMATION"
        ).length,
        duplicateReviewCount: duplicateReviewIds.size,
        pledgeCount: pledges.length,
        inKindPledgeCount: pledges.filter((pledge) => pledge.pledgeType === "IN_KIND").length,
        pledgedCashAmount: pledges.reduce(
            (total, pledge) => pledge.pledgeType === "CASH" ? addAmount(total, pledge.pledgedAmount) : total,
            0
        ),
        receivedCashAmount: pledges.reduce(
            (total, pledge) => pledge.pledgeType === "CASH" && (pledge.status === "RECEIVED" || pledge.status === "RECONCILED")
                ? addAmount(total, pledge.receivedAmount)
                : total,
            0
        ),
        allocatedCashAmount: allocations.reduce((total, allocation) => addAmount(total, allocation.plannedCashAmount), 0),
        deliveredCashAmount: allocations.reduce((total, allocation) => addAmount(total, allocation.deliveredCashAmount), 0)
    };

    const programs = new Map<string, {
        programId: string;
        pledgeCount: number;
        pledgedCashAmount: number;
        receivedCashAmount: number;
        allocatedCashAmount: number;
        deliveredCashAmount: number;
    }>();
    const getProgram = (programId: string) => {
        let program = programs.get(programId);
        if (!program) {
            program = {
                programId,
                pledgeCount: 0,
                pledgedCashAmount: 0,
                receivedCashAmount: 0,
                allocatedCashAmount: 0,
                deliveredCashAmount: 0
            };
            programs.set(programId, program);
        }
        return program;
    };

    for (const pledge of pledges) {
        if (!pledge.programId) continue;
        const program = getProgram(pledge.programId);
        program.pledgeCount += 1;
        if (pledge.pledgeType === "CASH") {
            program.pledgedCashAmount = addAmount(program.pledgedCashAmount, pledge.pledgedAmount);
            if (pledge.status === "RECEIVED" || pledge.status === "RECONCILED") {
                program.receivedCashAmount = addAmount(program.receivedCashAmount, pledge.receivedAmount);
            }
        }
    }
    for (const allocation of allocations) {
        const program = getProgram(allocation.programId);
        program.allocatedCashAmount = addAmount(program.allocatedCashAmount, allocation.plannedCashAmount);
        program.deliveredCashAmount = addAmount(program.deliveredCashAmount, allocation.deliveredCashAmount);
    }

    const geography = new Map<string, {
        provinceCode: string;
        wardCode: string;
        requestsReceived: number;
        requestsVerified: number;
        allocatedCashAmount: number;
        deliveredCashAmount: number;
    }>();
    const requestGeography = new Map<string, string>();
    const getGeography = (provinceCode: string, wardCode: string) => {
        const key = `${provinceCode}:${wardCode}`;
        let ward = geography.get(key);
        if (!ward) {
            ward = { provinceCode, wardCode, requestsReceived: 0, requestsVerified: 0, allocatedCashAmount: 0, deliveredCashAmount: 0 };
            geography.set(key, ward);
        }
        return { key, ward };
    };
    for (const request of requests) {
        const { key, ward } = getGeography(request.provinceCode, request.wardCode);
        requestGeography.set(request.id, key);
        ward.requestsReceived += 1;
        if (request.status === "VERIFIED") ward.requestsVerified += 1;
    }
    for (const allocation of allocations) {
        const key = requestGeography.get(allocation.requestId);
        const ward = key ? geography.get(key) : undefined;
        if (!ward) continue;
        ward.allocatedCashAmount = addAmount(ward.allocatedCashAmount, allocation.plannedCashAmount);
        ward.deliveredCashAmount = addAmount(ward.deliveredCashAmount, allocation.deliveredCashAmount);
    }

    return {
        summary,
        byProgram: [...programs.values()].sort((left, right) => left.programId.localeCompare(right.programId)),
        byGeography: [...geography.values()].sort(
            (left, right) => left.provinceCode.localeCompare(right.provinceCode) || left.wardCode.localeCompare(right.wardCode)
        )
    };
};

const nextDay = (date: string): Date => {
    const result = new Date(`${date}T00:00:00.000Z`);
    result.setUTCDate(result.getUTCDate() + 1);
    return result;
};

const toNumber = (value: unknown): number => {
    const parsed = Number(value ?? 0);
    return Number.isFinite(parsed) ? parsed : 0;
};

const formatMonthKey = (date: Date | string | null | undefined): string | null => {
    if (!date) return null;
    const d = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(d.getTime())) return null;
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

const formatMonthLabel = (monthKey: string): string => {
    const [year, month] = monthKey.split("-");
    return `T${Number(month)}/${year}`;
};

const buildEmptyExecutivePayload = (isWardScoped: boolean, scopedWardCodes: string[]) => ({
    scopeMeta: {
        level: (isWardScoped ? "WARD" : "CITY") as "CITY" | "WARD",
        scopedWardCodes
    },
    executive: {
        programs: { total: 0, published: 0, draft: 0, closed: 0, featured: 0 },
        targets: {
            total: 0,
            needingSupport: 0,
            inProgress: 0,
            completed: 0,
            estimatedBudget: 0,
            byType: [] as Array<{ type: string; count: number; estimatedBudget: number; completedCount: number }>
        },
        pledges: {
            totalCount: 0,
            pendingCount: 0,
            reviewedCount: 0,
            receivedCount: 0,
            reconciledCount: 0,
            rejectedCount: 0,
            cashCount: 0,
            inKindCount: 0,
            organizationCount: 0,
            individualCount: 0,
            pledgedCashAmount: 0,
            receivedCashAmount: 0,
            fundingRatePercent: 0,
            topDonors: [] as Array<{
                donorName: string;
                donorType: string;
                pledgeCount: number;
                pledgedCashAmount: number;
                receivedCashAmount: number;
                inKindCount: number;
            }>
        },
        requests: {
            total: 0,
            received: 0,
            inReview: 0,
            needsInformation: 0,
            verified: 0,
            supported: 0,
            rejected: 0,
            backlog: 0,
            directSupportAmount: 0,
            linkedPledgeCashAmount: 0,
            completionRatePercent: 0,
            byCategory: [] as Array<{
                category: string;
                total: number;
                verified: number;
                supported: number;
                backlog: number;
            }>
        },
        communications: {
            dispatchesTotal: 0,
            dispatchesPublished: 0,
            newsTotal: 0,
            newsPublished: 0
        }
    },
    programOverview: [] as Array<{
        id: string;
        title: string;
        category: string;
        status: string;
        isFeatured: boolean;
        startDate: string;
        endDate: string;
        targetCount: number;
        completedTargetCount: number;
        estimatedBudget: number;
        pledgeCount: number;
        confirmedPledgeCount: number;
        pledgedCashAmount: number;
        receivedCashAmount: number;
        inKindPledgeCount: number;
        fundingProgressPercent: number;
        dispatchCount: number;
        newsCount: number;
    }>,
    wardBreakdown: [] as Array<{
        wardCode: string;
        wardName: string;
        targetCount: number;
        targetEstimatedBudget: number;
        requestsTotal: number;
        requestsBacklog: number;
        requestsVerified: number;
        requestsSupported: number;
        directSupportAmount: number;
        linkedPledgeAmount: number;
    }>,
    monthlyTrend: [] as Array<{
        month: string;
        label: string;
        requestsCount: number;
        supportedRequestsCount: number;
        pledgedCashAmount: number;
        receivedCashAmount: number;
    }>,
    wardOptions: [] as Array<{ code: string; name: string }>
});

export const getSocialAssistanceDashboard = async (
    workspaceId: string,
    scope: PovertyAccessScope,
    filters: SocialAssistanceDashboardFilters
) => {
    const isWardScoped = !scope.isSuperAdmin && scope.provinceCodes.length === 0 && scope.wardCodes.length > 0;
    const scopedWardCodes = isWardScoped ? scope.wardCodes : [];

    if (!scope.isSuperAdmin && !scope.hasScope) {
        return {
            ...aggregateSocialAssistanceDashboard([], [], []),
            programOptions: [],
            ...buildEmptyExecutivePayload(isWardScoped, scopedWardCodes)
        };
    }

    const requestConditions: SQL[] = [eq(socialAssistanceRequests.workspaceId, workspaceId)];
    if (!scope.isSuperAdmin) {
        const locationConditions: SQL[] = [];
        if (scope.areaIds.length > 0) locationConditions.push(inArray(socialAssistanceRequests.areaId, scope.areaIds));
        if (scope.wardCodes.length > 0) {
            locationConditions.push(inArray(socialAssistanceRequests.wardCode, scope.wardCodes));
            locationConditions.push(inArray(socialAssistanceRequests.assignedWardCode, scope.wardCodes));
        }
        if (scope.provinceCodes.length > 0) {
            locationConditions.push(inArray(socialAssistanceRequests.provinceCode, scope.provinceCodes));
        }
        if (locationConditions.length === 0) {
            return {
                ...aggregateSocialAssistanceDashboard([], [], []),
                programOptions: [],
                ...buildEmptyExecutivePayload(isWardScoped, scopedWardCodes)
            };
        }
        requestConditions.push(or(...locationConditions)!);
    }
    if (filters.from) requestConditions.push(gte(socialAssistanceRequests.createdAt, new Date(`${filters.from}T00:00:00.000Z`)));
    if (filters.to) requestConditions.push(lt(socialAssistanceRequests.createdAt, nextDay(filters.to)));
    if (filters.provinceCode) requestConditions.push(eq(socialAssistanceRequests.provinceCode, filters.provinceCode));
    if (filters.wardCode) {
        requestConditions.push(
            or(
                eq(socialAssistanceRequests.wardCode, filters.wardCode),
                eq(socialAssistanceRequests.assignedWardCode, filters.wardCode)
            )!
        );
    }
    if (filters.areaId) requestConditions.push(eq(socialAssistanceRequests.areaId, filters.areaId));
    if (filters.requestStatus) requestConditions.push(eq(socialAssistanceRequests.status, filters.requestStatus));

    const requests = await db
        .select({
            id: socialAssistanceRequests.id,
            status: socialAssistanceRequests.status,
            needCategory: socialAssistanceRequests.needCategory,
            provinceCode: socialAssistanceRequests.provinceCode,
            wardCode: socialAssistanceRequests.wardCode,
            assignedWardCode: socialAssistanceRequests.assignedWardCode,
            areaId: socialAssistanceRequests.areaId,
            phone: socialAssistanceRequests.phone,
            supportAmount: socialAssistanceRequests.supportAmount,
            createdAt: socialAssistanceRequests.createdAt
        })
        .from(socialAssistanceRequests)
        .where(and(...requestConditions));

    const requestIds = requests.map((r) => r.id);

    const programConditions: SQL[] = [eq(socialAssistancePrograms.workspaceId, workspaceId)];
    if (filters.programId) programConditions.push(eq(socialAssistancePrograms.id, filters.programId));

    const targetConditions: SQL[] = [eq(socialAssistanceProgramTargets.workspaceId, workspaceId)];
    if (filters.programId) targetConditions.push(eq(socialAssistanceProgramTargets.programId, filters.programId));
    if (isWardScoped) {
        targetConditions.push(inArray(socialAssistanceProgramTargets.wardCode, scope.wardCodes));
    }
    if (filters.wardCode) {
        targetConditions.push(eq(socialAssistanceProgramTargets.wardCode, filters.wardCode));
    }

    const pledgeConditions: SQL[] = [eq(socialAssistancePledges.workspaceId, workspaceId)];
    if (filters.from) pledgeConditions.push(gte(socialAssistancePledges.createdAt, new Date(`${filters.from}T00:00:00.000Z`)));
    if (filters.to) pledgeConditions.push(lt(socialAssistancePledges.createdAt, nextDay(filters.to)));
    if (filters.programId) pledgeConditions.push(eq(socialAssistancePledges.programId, filters.programId));
    if (isWardScoped) {
        // Ward-level officers only see pledges linked to requests inside their own ward
        if (requestIds.length > 0) {
            pledgeConditions.push(inArray(socialAssistancePledges.requestId, requestIds));
        } else {
            pledgeConditions.push(eq(socialAssistancePledges.id, "00000000-0000-0000-0000-000000000000"));
        }
    }

    const dispatchConditions: SQL[] = [eq(socialAssistanceDispatches.workspaceId, workspaceId)];
    if (filters.programId) dispatchConditions.push(eq(socialAssistanceDispatches.programId, filters.programId));

    const newsConditions: SQL[] = [eq(socialAssistanceProgramNews.workspaceId, workspaceId)];
    if (filters.programId) newsConditions.push(eq(socialAssistanceProgramNews.programId, filters.programId));

    const [allProgramOptions, programsList, targetsList, pledges, dispatchesList, newsList, wardCatalogRows] = await Promise.all([
        db
            .select({ id: socialAssistancePrograms.id, title: socialAssistancePrograms.title })
            .from(socialAssistancePrograms)
            .where(eq(socialAssistancePrograms.workspaceId, workspaceId))
            .orderBy(desc(socialAssistancePrograms.isFeatured), asc(socialAssistancePrograms.title)),
        db
            .select({
                id: socialAssistancePrograms.id,
                title: socialAssistancePrograms.title,
                category: socialAssistancePrograms.category,
                status: socialAssistancePrograms.status,
                isFeatured: socialAssistancePrograms.isFeatured,
                startDate: socialAssistancePrograms.startDate,
                endDate: socialAssistancePrograms.endDate
            })
            .from(socialAssistancePrograms)
            .where(and(...programConditions))
            .orderBy(desc(socialAssistancePrograms.isFeatured), desc(socialAssistancePrograms.startDate)),
        db
            .select({
                id: socialAssistanceProgramTargets.id,
                programId: socialAssistanceProgramTargets.programId,
                targetType: socialAssistanceProgramTargets.targetType,
                wardCode: socialAssistanceProgramTargets.wardCode,
                wardName: socialAssistanceProgramTargets.wardName,
                estimatedBudget: socialAssistanceProgramTargets.estimatedBudget,
                status: socialAssistanceProgramTargets.status
            })
            .from(socialAssistanceProgramTargets)
            .where(and(...targetConditions)),
        db
            .select({
                id: socialAssistancePledges.id,
                programId: socialAssistancePledges.programId,
                requestId: socialAssistancePledges.requestId,
                donorType: socialAssistancePledges.donorType,
                donorName: socialAssistancePledges.donorName,
                pledgeType: socialAssistancePledges.pledgeType,
                pledgedAmount: socialAssistancePledges.pledgedAmount,
                receivedAmount: socialAssistancePledges.receivedAmount,
                status: socialAssistancePledges.status,
                reviewedAt: socialAssistancePledges.reviewedAt,
                createdAt: socialAssistancePledges.createdAt
            })
            .from(socialAssistancePledges)
            .where(and(...pledgeConditions)),
        isWardScoped
            ? Promise.resolve([])
            : db
                .select({
                    id: socialAssistanceDispatches.id,
                    programId: socialAssistanceDispatches.programId,
                    status: socialAssistanceDispatches.status
                })
                .from(socialAssistanceDispatches)
                .where(and(...dispatchConditions)),
        isWardScoped
            ? Promise.resolve([])
            : db
                .select({
                    id: socialAssistanceProgramNews.id,
                    programId: socialAssistanceProgramNews.programId,
                    status: socialAssistanceProgramNews.status
                })
                .from(socialAssistanceProgramNews)
                .where(and(...newsConditions)),
        db
            .select({
                code: wards.code,
                name: wards.name,
                fullName: wards.fullName,
                provinceCode: wards.provinceCode
            })
            .from(wards)
            .where(
                isWardScoped
                    ? inArray(wards.code, scope.wardCodes)
                    : eq(wards.provinceCode, filters.provinceCode || "92")
            )
            .orderBy(asc(wards.name))
    ]);

    let allocations: DashboardAllocationRow[] = [];
    if (requestIds.length > 0) {
        const allocationConditions: SQL[] = [
            eq(socialAssistanceAllocations.workspaceId, workspaceId),
            inArray(socialAssistanceAllocations.requestId, requestIds)
        ];
        if (filters.from) {
            allocationConditions.push(gte(socialAssistanceAllocations.createdAt, new Date(`${filters.from}T00:00:00.000Z`)));
        }
        if (filters.to) allocationConditions.push(lt(socialAssistanceAllocations.createdAt, nextDay(filters.to)));
        if (filters.programId) allocationConditions.push(eq(socialAssistanceAllocations.programId, filters.programId));
        allocations = await db
            .select({
                requestId: socialAssistanceAllocations.requestId,
                programId: socialAssistanceAllocations.programId,
                plannedCashAmount: socialAssistanceAllocations.plannedCashAmount,
                deliveredCashAmount: socialAssistanceAllocations.deliveredCashAmount,
                status: socialAssistanceAllocations.status
            })
            .from(socialAssistanceAllocations)
            .where(and(...allocationConditions));
    }

    const wardNameByCode = new Map<string, string>();
    for (const w of wardCatalogRows) {
        wardNameByCode.set(w.code, (w.fullName || w.name).trim());
    }

    // Legacy aggregation (kept 100% compatible)
    const legacyAgg = aggregateSocialAssistanceDashboard(requests, pledges, allocations);

    // 1. Programs KPI
    const visiblePrograms = isWardScoped
        ? programsList.filter((p) => targetsList.some((t) => t.programId === p.id))
        : programsList;
    const programsKpi = {
        total: visiblePrograms.length,
        published: visiblePrograms.filter((p) => p.status === "PUBLISHED").length,
        draft: visiblePrograms.filter((p) => p.status === "DRAFT").length,
        closed: visiblePrograms.filter((p) => p.status === "CLOSED").length,
        featured: visiblePrograms.filter((p) => p.isFeatured && p.status === "PUBLISHED").length
    };

    // 2. Targets KPI + breakdown by type
    const targetTypeMap = new Map<string, { type: string; count: number; estimatedBudget: number; completedCount: number }>();
    let totalTargetEstimatedBudget = 0;
    let targetsNeedingSupport = 0;
    let targetsInProgress = 0;
    let targetsCompleted = 0;

    for (const target of targetsList) {
        const budget = toNumber(target.estimatedBudget);
        totalTargetEstimatedBudget += budget;
        if (target.status === "COMPLETED") targetsCompleted += 1;
        else if (target.status === "IN_PROGRESS") targetsInProgress += 1;
        else targetsNeedingSupport += 1;

        const typeName = (target.targetType || "Khác").trim();
        const entry = targetTypeMap.get(typeName) ?? { type: typeName, count: 0, estimatedBudget: 0, completedCount: 0 };
        entry.count += 1;
        entry.estimatedBudget += budget;
        if (target.status === "COMPLETED") entry.completedCount += 1;
        targetTypeMap.set(typeName, entry);
    }

    // 3. Pledges KPI + Top Donors
    let pledgedCashAmount = 0;
    let receivedCashAmount = 0;
    let linkedRequestPledgeCashAmount = 0;
    const requestWardMap = new Map<string, string>();
    for (const r of requests) {
        requestWardMap.set(r.id, r.assignedWardCode || r.wardCode);
    }
    const linkedPledgeByWard = new Map<string, number>();

    const donorMap = new Map<
        string,
        {
            donorName: string;
            donorType: string;
            pledgeCount: number;
            pledgedCashAmount: number;
            receivedCashAmount: number;
            inKindCount: number;
        }
    >();

    for (const pledge of pledges) {
        const isConfirmed = pledge.status === "RECEIVED" || pledge.status === "RECONCILED";
        const cashPledged = pledge.pledgeType === "CASH" ? toNumber(pledge.pledgedAmount) : 0;
        const cashReceived =
            pledge.pledgeType === "CASH" && isConfirmed
                ? toNumber(pledge.receivedAmount ?? pledge.pledgedAmount)
                : 0;

        if (pledge.status !== "REJECTED") {
            pledgedCashAmount += cashPledged;
        }
        receivedCashAmount += cashReceived;

        if (pledge.requestId && isConfirmed) {
            linkedRequestPledgeCashAmount += cashReceived;
            const rWard = requestWardMap.get(pledge.requestId);
            if (rWard) {
                linkedPledgeByWard.set(rWard, (linkedPledgeByWard.get(rWard) ?? 0) + cashReceived);
            }
        }

        if (pledge.status !== "REJECTED") {
            const donorKey = `${pledge.donorType}:${pledge.donorName.trim().toLowerCase()}`;
            const entry = donorMap.get(donorKey) ?? {
                donorName: pledge.donorName.trim(),
                donorType: pledge.donorType,
                pledgeCount: 0,
                pledgedCashAmount: 0,
                receivedCashAmount: 0,
                inKindCount: 0
            };
            entry.pledgeCount += 1;
            entry.pledgedCashAmount += cashPledged;
            entry.receivedCashAmount += cashReceived;
            if (pledge.pledgeType === "IN_KIND") entry.inKindCount += 1;
            donorMap.set(donorKey, entry);
        }
    }

    const fundingRatePercent =
        totalTargetEstimatedBudget > 0
            ? Math.min(100, Math.round((receivedCashAmount / totalTargetEstimatedBudget) * 100))
            : receivedCashAmount > 0
                ? 100
                : 0;

    const topDonors = [...donorMap.values()]
        .sort(
            (a, b) =>
                b.receivedCashAmount - a.receivedCashAmount ||
                b.pledgedCashAmount - a.pledgedCashAmount ||
                b.pledgeCount - a.pledgeCount
        )
        .slice(0, 10);

    // 4. Requests KPI + Breakdown by Category
    const reqCategoryMap = new Map<
        string,
        { category: string; total: number; verified: number; supported: number; backlog: number }
    >();
    let reqReceived = 0;
    let reqInReview = 0;
    let reqNeedsInfo = 0;
    let reqVerified = 0;
    let reqSupported = 0;
    let reqRejected = 0;
    let directSupportAmount = 0;

    for (const r of requests) {
        if (r.status === "RECEIVED") reqReceived += 1;
        else if (r.status === "IN_REVIEW") reqInReview += 1;
        else if (r.status === "NEEDS_INFORMATION") reqNeedsInfo += 1;
        else if (r.status === "VERIFIED") reqVerified += 1;
        else if (r.status === "SUPPORTED") {
            reqSupported += 1;
            directSupportAmount += toNumber(r.supportAmount);
        } else if (r.status === "REJECTED") reqRejected += 1;

        const cat = r.needCategory || "OTHER";
        const entry = reqCategoryMap.get(cat) ?? { category: cat, total: 0, verified: 0, supported: 0, backlog: 0 };
        entry.total += 1;
        if (r.status === "VERIFIED") entry.verified += 1;
        if (r.status === "SUPPORTED") entry.supported += 1;
        if (r.status === "RECEIVED" || r.status === "IN_REVIEW" || r.status === "NEEDS_INFORMATION") {
            entry.backlog += 1;
        }
        reqCategoryMap.set(cat, entry);
    }

    const reqBacklog = reqReceived + reqInReview + reqNeedsInfo;
    const reqCompletionRatePercent =
        requests.length > 0 ? Math.round(((reqVerified + reqSupported) / requests.length) * 100) : 0;

    // 5. Program Overview Table & Chart
    const programOverview = visiblePrograms.map((prog) => {
        const progTargets = targetsList.filter((t) => t.programId === prog.id);
        const progPledges = pledges.filter((p) => p.programId === prog.id);
        const estimatedBudget = progTargets.reduce((sum, t) => sum + toNumber(t.estimatedBudget), 0);
        const completedTargetCount = progTargets.filter((t) => t.status === "COMPLETED").length;
        const progPledgedCash = progPledges
            .filter((p) => p.status !== "REJECTED" && p.pledgeType === "CASH")
            .reduce((sum, p) => sum + toNumber(p.pledgedAmount), 0);
        const progConfirmedPledges = progPledges.filter(
            (p) => p.status === "RECEIVED" || p.status === "RECONCILED"
        );
        const progReceivedCash = progConfirmedPledges
            .filter((p) => p.pledgeType === "CASH")
            .reduce((sum, p) => sum + toNumber(p.receivedAmount ?? p.pledgedAmount), 0);
        const progInKindCount = progPledges.filter((p) => p.status !== "REJECTED" && p.pledgeType === "IN_KIND").length;
        const fundingProgressPercent =
            estimatedBudget > 0
                ? Math.min(100, Math.round((progReceivedCash / estimatedBudget) * 100))
                : progReceivedCash > 0
                    ? 100
                    : 0;
        const dispatchCount = dispatchesList.filter((d) => d.programId === prog.id).length;
        const newsCount = newsList.filter((n) => n.programId === prog.id).length;

        return {
            id: prog.id,
            title: prog.title,
            category: prog.category,
            status: prog.status,
            isFeatured: Boolean(prog.isFeatured),
            startDate: prog.startDate,
            endDate: prog.endDate,
            targetCount: progTargets.length,
            completedTargetCount,
            estimatedBudget,
            pledgeCount: progPledges.filter((p) => p.status !== "REJECTED").length,
            confirmedPledgeCount: progConfirmedPledges.length,
            pledgedCashAmount: progPledgedCash,
            receivedCashAmount: progReceivedCash,
            inKindPledgeCount: progInKindCount,
            fundingProgressPercent,
            dispatchCount,
            newsCount
        };
    });

    // 6. Ward Breakdown Table (combining targets + requests + direct support + linked pledges)
    const wardMap = new Map<
        string,
        {
            wardCode: string;
            wardName: string;
            targetCount: number;
            targetEstimatedBudget: number;
            requestsTotal: number;
            requestsBacklog: number;
            requestsVerified: number;
            requestsSupported: number;
            directSupportAmount: number;
            linkedPledgeAmount: number;
        }
    >();
    const ensureWardRow = (wardCode: string, fallbackName?: string | null) => {
        let row = wardMap.get(wardCode);
        if (!row) {
            row = {
                wardCode,
                wardName: wardNameByCode.get(wardCode) || (fallbackName?.trim() || `Xã/phường ${wardCode}`),
                targetCount: 0,
                targetEstimatedBudget: 0,
                requestsTotal: 0,
                requestsBacklog: 0,
                requestsVerified: 0,
                requestsSupported: 0,
                directSupportAmount: 0,
                linkedPledgeAmount: linkedPledgeByWard.get(wardCode) ?? 0
            };
            wardMap.set(wardCode, row);
        }
        return row;
    };

    for (const t of targetsList) {
        if (!t.wardCode) continue;
        const row = ensureWardRow(t.wardCode, t.wardName);
        row.targetCount += 1;
        row.targetEstimatedBudget += toNumber(t.estimatedBudget);
    }

    for (const r of requests) {
        const effectiveWard = r.assignedWardCode || r.wardCode;
        if (!effectiveWard) continue;
        const row = ensureWardRow(effectiveWard);
        row.requestsTotal += 1;
        if (r.status === "RECEIVED" || r.status === "IN_REVIEW" || r.status === "NEEDS_INFORMATION") {
            row.requestsBacklog += 1;
        } else if (r.status === "VERIFIED") {
            row.requestsVerified += 1;
        } else if (r.status === "SUPPORTED") {
            row.requestsSupported += 1;
            row.directSupportAmount += toNumber(r.supportAmount);
        }
    }

    const wardBreakdown = [...wardMap.values()].sort(
        (a, b) =>
            b.requestsTotal + b.targetCount - (a.requestsTotal + a.targetCount) ||
            b.targetEstimatedBudget - a.targetEstimatedBudget ||
            a.wardName.localeCompare(b.wardName, "vi")
    );

    // 7. Monthly Trend (combine requests + pledges by YYYY-MM)
    const monthMap = new Map<
        string,
        {
            month: string;
            label: string;
            requestsCount: number;
            supportedRequestsCount: number;
            pledgedCashAmount: number;
            receivedCashAmount: number;
        }
    >();
    const ensureMonth = (monthKey: string) => {
        let entry = monthMap.get(monthKey);
        if (!entry) {
            entry = {
                month: monthKey,
                label: formatMonthLabel(monthKey),
                requestsCount: 0,
                supportedRequestsCount: 0,
                pledgedCashAmount: 0,
                receivedCashAmount: 0
            };
            monthMap.set(monthKey, entry);
        }
        return entry;
    };

    for (const r of requests) {
        const key = formatMonthKey(r.createdAt);
        if (!key) continue;
        const entry = ensureMonth(key);
        entry.requestsCount += 1;
        if (r.status === "SUPPORTED") entry.supportedRequestsCount += 1;
    }

    for (const p of pledges) {
        if (p.status === "REJECTED") continue;
        const key = formatMonthKey(p.reviewedAt ?? p.createdAt);
        if (!key) continue;
        const entry = ensureMonth(key);
        if (p.pledgeType === "CASH") {
            entry.pledgedCashAmount += toNumber(p.pledgedAmount);
            if (p.status === "RECEIVED" || p.status === "RECONCILED") {
                entry.receivedCashAmount += toNumber(p.receivedAmount ?? p.pledgedAmount);
            }
        }
    }

    const monthlyTrend = [...monthMap.values()].sort((a, b) => a.month.localeCompare(b.month)).slice(-12);

    return {
        ...legacyAgg,
        programOptions: allProgramOptions,
        scopeMeta: {
            level: (isWardScoped ? "WARD" : "CITY") as "CITY" | "WARD",
            scopedWardCodes
        },
        executive: {
            programs: programsKpi,
            targets: {
                total: targetsList.length,
                needingSupport: targetsNeedingSupport,
                inProgress: targetsInProgress,
                completed: targetsCompleted,
                estimatedBudget: totalTargetEstimatedBudget,
                byType: [...targetTypeMap.values()].sort((a, b) => b.count - a.count)
            },
            pledges: {
                totalCount: pledges.length,
                pendingCount: pledges.filter((p) => p.status === "PENDING_REVIEW").length,
                reviewedCount: pledges.filter((p) => p.status === "REVIEWED").length,
                receivedCount: pledges.filter((p) => p.status === "RECEIVED").length,
                reconciledCount: pledges.filter((p) => p.status === "RECONCILED").length,
                rejectedCount: pledges.filter((p) => p.status === "REJECTED").length,
                cashCount: pledges.filter((p) => p.status !== "REJECTED" && p.pledgeType === "CASH").length,
                inKindCount: pledges.filter((p) => p.status !== "REJECTED" && p.pledgeType === "IN_KIND").length,
                organizationCount: pledges.filter((p) => p.status !== "REJECTED" && p.donorType === "ORGANIZATION").length,
                individualCount: pledges.filter((p) => p.status !== "REJECTED" && p.donorType === "INDIVIDUAL").length,
                pledgedCashAmount,
                receivedCashAmount,
                fundingRatePercent,
                topDonors
            },
            requests: {
                total: requests.length,
                received: reqReceived,
                inReview: reqInReview,
                needsInformation: reqNeedsInfo,
                verified: reqVerified,
                supported: reqSupported,
                rejected: reqRejected,
                backlog: reqBacklog,
                directSupportAmount,
                linkedPledgeCashAmount: linkedRequestPledgeCashAmount,
                completionRatePercent: reqCompletionRatePercent,
                byCategory: [...reqCategoryMap.values()].sort((a, b) => b.total - a.total)
            },
            communications: {
                dispatchesTotal: dispatchesList.length,
                dispatchesPublished: dispatchesList.filter((d) => d.status === "PUBLISHED").length,
                newsTotal: newsList.length,
                newsPublished: newsList.filter((n) => n.status === "PUBLISHED").length
            }
        },
        programOverview,
        wardBreakdown,
        monthlyTrend,
        wardOptions: wardCatalogRows.map((w) => ({ code: w.code, name: (w.fullName || w.name).trim() }))
    };
};