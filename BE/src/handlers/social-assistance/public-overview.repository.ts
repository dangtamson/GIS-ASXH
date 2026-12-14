import { and, asc, desc, eq, inArray, isNull, ne, sql, type SQL } from "drizzle-orm";
import {
    files,
    householdSupports,
    poorHouseholds,
    socialAssistanceDistributionBeneficiaries,
    socialAssistanceDistributionComponents,
    socialAssistanceDistributionOrders,
    socialAssistanceDistributionTargets,
    socialAssistancePledges,
    socialAssistancePrograms,
    socialAssistanceProgramTargets,
    socialAssistancePublicPortals,
    socialAssistanceRequests,
    systemConfigs,
    wards,
    workspaces
} from "@/schema.ts";
import { db } from "@/services/db/drizzle.ts";
import { getSupabaseAdmin } from "@/services/supabase.ts";
import { buildSocialAssistancePortalAliases } from "./portal.alias.ts";

const POOR_FUND_QR_ENTITY_TYPE = "poor_fund_qr";

const signPoorFundQrUrl = async (filePath: string): Promise<string | null> => {
    const [bucket, ...rest] = filePath.split("/");
    const storagePath = rest.join("/");
    if (!bucket || !storagePath) return null;
    try {
        const supabaseAdmin = getSupabaseAdmin();
        const { data, error } = await supabaseAdmin.storage.from(bucket).createSignedUrl(storagePath, 3600);
        if (error || !data?.signedUrl) return null;
        return data.signedUrl;
    } catch {
        return null;
    }
};

export type PoorFundAccountConfig = {
    id?: string;
    accountName: string;
    bankName: string;
    accountNumber: string;
    transferNote: string;
    qrImageUrl: string;
};

export type PublicMaskedBeneficiaryRow = {
    id: string;
    fullName: string;
    wardName: string | null;
    areaName: string | null;
    supportItemName: string | null;
};

export type PublicMaskedHouseholdRow = {
    id: string;
    fullName: string;
    povertyType: string;
    wardCode: string | null;
    wardName: string | null;
    areaName: string | null;
    supported: boolean;
};

const DEFAULT_POOR_FUND_ACCOUNT: PoorFundAccountConfig = {
    accountName: 'Ủy ban MTTQ Việt Nam TP. Cần Thơ - Quỹ "Vì người nghèo"',
    bankName: "Kho bạc Nhà nước khu vực / Ngân hàng TMCP theo cấu hình đơn vị",
    accountNumber: "Đang cập nhật theo thông báo chính thức",
    transferNote: "Ung ho Quy Vi nguoi ngheo TP Can Tho",
    qrImageUrl: ""
};

export const resolvePoorFundAccountConfig = (
    generalConfig: Record<string, unknown> | null | undefined,
    uploadedQrUrl?: string | null
): PoorFundAccountConfig => {
    const raw =
        generalConfig && typeof generalConfig.poorFundAccount === "object" && generalConfig.poorFundAccount !== null
            ? (generalConfig.poorFundAccount as Record<string, unknown>)
            : {};

    const resolvedQr = String(uploadedQrUrl ?? "").trim() || String(raw.qrImageUrl ?? "").trim();

    return {
        accountName: String(raw.accountName ?? "").trim() || DEFAULT_POOR_FUND_ACCOUNT.accountName,
        bankName: String(raw.bankName ?? "").trim() || DEFAULT_POOR_FUND_ACCOUNT.bankName,
        accountNumber: String(raw.accountNumber ?? "").trim() || DEFAULT_POOR_FUND_ACCOUNT.accountNumber,
        transferNote: String(raw.transferNote ?? "").trim() || DEFAULT_POOR_FUND_ACCOUNT.transferNote,
        qrImageUrl: resolvedQr
    };
};

export const resolvePoorFundAccountsConfig = (
    generalConfig: Record<string, unknown> | null | undefined,
    signedQrByFileUuid: Map<string, string> = new Map(),
    fallbackUploadedQrUrl?: string | null
): PoorFundAccountConfig[] => {
    const rawList =
        generalConfig && Array.isArray(generalConfig.poorFundAccounts)
            ? generalConfig.poorFundAccounts.filter(
                  (entry): entry is Record<string, unknown> =>
                      Boolean(entry && typeof entry === "object" && !Array.isArray(entry))
              )
            : [];

    if (rawList.length > 0) {
        const mapped = rawList
            .map((raw, idx) => {
                const fileUuid = String(raw.qrFileUuid ?? "").trim();
                const signedByUuid = fileUuid ? signedQrByFileUuid.get(fileUuid) : undefined;
                const externalQr = String(raw.qrImageUrl ?? "").trim();
                const resolvedQr =
                    signedByUuid ||
                    (idx === 0 && Boolean(raw.qrUploaded) ? String(fallbackUploadedQrUrl ?? "").trim() : "") ||
                    (externalQr.includes("/storage/v1/object/sign/") ? "" : externalQr);

                const accountName = String(raw.accountName ?? "").trim();
                const bankName = String(raw.bankName ?? "").trim();
                const accountNumber = String(raw.accountNumber ?? "").trim();
                const transferNote = String(raw.transferNote ?? "").trim();

                if (!accountName && !bankName && !accountNumber && !transferNote && !resolvedQr) {
                    return null;
                }

                return {
                    id: String(raw.id ?? "").trim() || `account-${idx + 1}`,
                    accountName: accountName || DEFAULT_POOR_FUND_ACCOUNT.accountName,
                    bankName: bankName || DEFAULT_POOR_FUND_ACCOUNT.bankName,
                    accountNumber: accountNumber || DEFAULT_POOR_FUND_ACCOUNT.accountNumber,
                    transferNote: transferNote || DEFAULT_POOR_FUND_ACCOUNT.transferNote,
                    qrImageUrl: resolvedQr
                };
            })
            .filter((item): item is NonNullable<typeof item> => item !== null);

        if (mapped.length > 0) {
            return mapped;
        }
    }

    return [
        {
            id: "primary",
            ...resolvePoorFundAccountConfig(generalConfig, fallbackUploadedQrUrl)
        }
    ];
};

export const maskPublicBeneficiaryRows = (
    rows: Array<{
        id: string;
        fullName?: string | null;
        wardName?: string | null;
        areaName?: string | null;
        supportItemName?: string | null;
    }>
): PublicMaskedBeneficiaryRow[] =>
    rows.map((row) => ({
        id: row.id,
        fullName: String(row.fullName ?? "").trim() || "Hộ thụ hưởng",
        wardName: row.wardName ? String(row.wardName).trim() : null,
        areaName: row.areaName ? String(row.areaName).trim() : null,
        supportItemName: row.supportItemName ? String(row.supportItemName).trim() : null
    }));

const resolveAnyEnabledPublicPortalBySlug = async (slug: string) => {
    const [portal] = await db
        .select()
        .from(socialAssistancePublicPortals)
        .where(eq(socialAssistancePublicPortals.publicSlug, slug))
        .limit(1);

    if (portal) {
        const hasAny =
            portal.intakeEnabled || portal.programsEnabled || portal.resultsEnabled || portal.allocationsEnabled;
        return hasAny ? portal : null;
    }

    const aliasRows = await db
        .select({
            id: socialAssistancePublicPortals.id,
            workspaceId: socialAssistancePublicPortals.workspaceId,
            publicSlug: socialAssistancePublicPortals.publicSlug,
            intakeEnabled: socialAssistancePublicPortals.intakeEnabled,
            programsEnabled: socialAssistancePublicPortals.programsEnabled,
            resultsEnabled: socialAssistancePublicPortals.resultsEnabled,
            allocationsEnabled: socialAssistancePublicPortals.allocationsEnabled,
            workspaceName: workspaces.name
        })
        .from(socialAssistancePublicPortals)
        .innerJoin(workspaces, eq(socialAssistancePublicPortals.workspaceId, workspaces.uuid));
    const aliases = buildSocialAssistancePortalAliases(aliasRows);
    const match = aliasRows.find((row) => aliases.get(row.workspaceId) === slug);
    if (!match) return null;

    const hasAny = match.intakeEnabled || match.programsEnabled || match.resultsEnabled || match.allocationsEnabled;
    return hasAny ? match : null;
};

export const getPublicPortalOverview = async (
    slug: string,
    filters: {
        year?: number;
        wardCode?: string;
        programId?: string;
        search?: string;
    }
) => {
    const portal = await resolveAnyEnabledPublicPortalBySlug(slug);
    if (!portal) return null;

    const [configRow] = await db
        .select({ general: systemConfigs.general })
        .from(systemConfigs)
        .where(eq(systemConfigs.workspaceId, portal.workspaceId))
        .limit(1);
    const qrFileRows = await db
        .select({ uuid: files.uuid, filePath: files.filePath })
        .from(files)
        .where(
            and(
                eq(files.entityType, POOR_FUND_QR_ENTITY_TYPE),
                eq(files.entityId, portal.workspaceId),
                isNull(files.deletedAt)
            )
        )
        .orderBy(desc(files.createdAt));

    const signedQrByFileUuid = new Map<string, string>();
    await Promise.all(
        qrFileRows.map(async (row) => {
            const signed = await signPoorFundQrUrl(row.filePath);
            if (signed) signedQrByFileUuid.set(row.uuid, signed);
        })
    );
    const latestQrFile = qrFileRows[0];
    const signedQrUrl = latestQrFile ? signedQrByFileUuid.get(latestQrFile.uuid) ?? null : null;
    const fundAccounts = resolvePoorFundAccountsConfig(
        (configRow?.general as Record<string, unknown> | null | undefined) ?? null,
        signedQrByFileUuid,
        signedQrUrl
    );
    const fundAccount = fundAccounts[0] ?? resolvePoorFundAccountConfig(null);

    const activePrograms = await db
        .select({ id: socialAssistancePrograms.id })
        .from(socialAssistancePrograms)
        .where(
            and(
                eq(socialAssistancePrograms.workspaceId, portal.workspaceId),
                eq(socialAssistancePrograms.status, "PUBLISHED")
            )
        );
    const activeProgramsCount = activePrograms.length;
    const activeProgramIds = activePrograms.map((p) => p.id);

    const [activeTargetRows, requestRows, confirmedPledgeRows] = await Promise.all([
        activeProgramIds.length > 0
            ? db
                  .select({
                      status: socialAssistanceProgramTargets.status
                  })
                  .from(socialAssistanceProgramTargets)
                  .where(
                      and(
                          eq(socialAssistanceProgramTargets.workspaceId, portal.workspaceId),
                          inArray(socialAssistanceProgramTargets.programId, activeProgramIds)
                      )
                  )
            : Promise.resolve([]),
        db
            .select({ status: socialAssistanceRequests.status })
            .from(socialAssistanceRequests)
            .where(
                and(
                    eq(socialAssistanceRequests.workspaceId, portal.workspaceId),
                    ne(socialAssistanceRequests.status, "REJECTED")
                )
            ),
        db
            .select({
                pledgeType: socialAssistancePledges.pledgeType,
                receivedAmount: socialAssistancePledges.receivedAmount,
                pledgedAmount: socialAssistancePledges.pledgedAmount
            })
            .from(socialAssistancePledges)
            .where(
                and(
                    eq(socialAssistancePledges.workspaceId, portal.workspaceId),
                    inArray(socialAssistancePledges.status, ["RECEIVED", "RECONCILED"])
                )
            )
    ]);

    let completedProgramTargetsCount = 0;
    for (const target of activeTargetRows) {
        if (target.status === "COMPLETED") completedProgramTargetsCount += 1;
    }

    let requestsInReviewCount = 0;
    let requestsVerifiedCount = 0;
    let requestsSupportedCount = 0;
    for (const req of requestRows) {
        if (req.status === "IN_REVIEW") requestsInReviewCount += 1;
        else if (req.status === "VERIFIED") requestsVerifiedCount += 1;
        else if (req.status === "SUPPORTED") requestsSupportedCount += 1;
    }

    let confirmedPledgeCashAmount = 0;
    for (const pledge of confirmedPledgeRows) {
        if (pledge.pledgeType === "CASH") {
            const amount = Number(pledge.receivedAmount ?? pledge.pledgedAmount ?? 0);
            if (Number.isFinite(amount) && amount > 0) confirmedPledgeCashAmount += amount;
        }
    }

    const communityStats = {
        activeProgramsCount,
        programTargetsCount: activeTargetRows.length,
        completedProgramTargetsCount,
        requestsTotal: requestRows.length,
        requestsPublicCount: requestsInReviewCount + requestsVerifiedCount + requestsSupportedCount,
        requestsInReviewCount,
        requestsVerifiedCount,
        requestsSupportedCount,
        confirmedPledgeCount: confirmedPledgeRows.length,
        confirmedPledgeCashAmount,
        totalRaisedAmount: confirmedPledgeCashAmount
    };

    const householdConditions: SQL[] = [eq(poorHouseholds.provinceCode, "92")];
    if (filters.year) {
        householdConditions.push(eq(poorHouseholds.year, filters.year));
    }
    if (filters.wardCode) {
        householdConditions.push(eq(poorHouseholds.wardCode, filters.wardCode));
    }

    const households = await db
        .select({
            id: poorHouseholds.id,
            year: poorHouseholds.year,
            povertyType: poorHouseholds.povertyType,
            wardCode: poorHouseholds.wardCode,
            wardName: poorHouseholds.wardName,
            areaName: poorHouseholds.areaName,
            headFullName: poorHouseholds.headFullName
        })
        .from(poorHouseholds)
        .where(and(...householdConditions));

    const householdIds = households.map((h) => h.id);
    const supportConditions: SQL[] = [];
    if (householdIds.length > 0) {
        supportConditions.push(inArray(householdSupports.householdId, householdIds));
    }
    if (filters.programId) {
        supportConditions.push(eq(householdSupports.programId, filters.programId));
    }

    const supportRows =
        householdIds.length > 0
            ? await db
                  .select({
                      householdId: householdSupports.householdId,
                      amounts: householdSupports.amounts
                  })
                  .from(householdSupports)
                  .where(and(...supportConditions))
            : [];

    const supportedSet = new Set<string>();
    let totalSupportAmount = 0;
    for (const support of supportRows) {
        supportedSet.add(support.householdId);
        if (support.amounts && typeof support.amounts === "object") {
            for (const value of Object.values(support.amounts)) {
                const amount = Number(value ?? 0);
                if (Number.isFinite(amount) && amount > 0) {
                    totalSupportAmount += amount;
                }
            }
        }
    }

    // If filtering by programId, restrict visible household metrics to those supported under that program or all if none linked yet
    const effectiveHouseholds = filters.programId
        ? households.filter((h) => supportedSet.has(h.id))
        : households;

    const wardSummaryMap = new Map<
        string,
        {
            wardCode: string;
            wardName: string;
            poorCount: number;
            nearPoorCount: number;
            vulnerableCount: number;
            totalCount: number;
            supportedCount: number;
            unsupportedCount: number;
            activeProgramsCount: number;
        }
    >();

    let poor = 0;
    let nearPoor = 0;
    let vulnerable = 0;
    let supportedCount = 0;

    for (const h of effectiveHouseholds) {
        if (h.povertyType === "POOR") poor += 1;
        else if (h.povertyType === "NEAR_POOR") nearPoor += 1;
        else if (h.povertyType === "VULNERABLE") vulnerable += 1;

        const isSupported = supportedSet.has(h.id);
        if (isSupported) supportedCount += 1;

        const wCode = h.wardCode || "UNKNOWN";
        const wEntry = wardSummaryMap.get(wCode) ?? {
            wardCode: wCode,
            wardName: h.wardName || `Xã/phường ${wCode}`,
            poorCount: 0,
            nearPoorCount: 0,
            vulnerableCount: 0,
            totalCount: 0,
            supportedCount: 0,
            unsupportedCount: 0,
            activeProgramsCount
        };
        wEntry.totalCount += 1;
        if (h.povertyType === "POOR") wEntry.poorCount += 1;
        else if (h.povertyType === "NEAR_POOR") wEntry.nearPoorCount += 1;
        else if (h.povertyType === "VULNERABLE") wEntry.vulnerableCount += 1;
        if (isSupported) wEntry.supportedCount += 1;
        else wEntry.unsupportedCount += 1;
        wardSummaryMap.set(wCode, wEntry);
    }

    const distinctYearsRows = await db
        .selectDistinct({ year: poorHouseholds.year })
        .from(poorHouseholds)
        .where(eq(poorHouseholds.provinceCode, "92"))
        .orderBy(desc(poorHouseholds.year));
    const availableYears = distinctYearsRows.map((row) => row.year);

    const searchKeyword = String(filters.search ?? "").trim().toLowerCase();
    const maskedHouseholds: PublicMaskedHouseholdRow[] = searchKeyword
        ? effectiveHouseholds
              .filter((h) => {
                  const hay = [h.headFullName, h.wardName, h.areaName].filter(Boolean).join(" ").toLowerCase();
                  return hay.includes(searchKeyword);
              })
              .slice(0, 50)
              .map((h) => ({
                  id: h.id,
                  fullName: h.headFullName?.trim() || "Hộ dân",
                  povertyType: h.povertyType,
                  wardCode: h.wardCode ?? null,
                  wardName: h.wardName ?? null,
                  areaName: h.areaName ?? null,
                  supported: supportedSet.has(h.id)
              }))
        : [];

    const total = effectiveHouseholds.length;

    return {
        totals: {
            poor,
            nearPoor,
            vulnerable,
            total,
            supportedCount,
            unsupportedCount: Math.max(0, total - supportedCount),
            totalSupportAmount,
            activeProgramsCount
        },
        communityStats,
        availableYears,
        wardSummaries: [...wardSummaryMap.values()].sort((a, b) => b.totalCount - a.totalCount),
        fundAccount,
        fundAccounts,
        maskedHouseholds
    };
};

export const listPublicProgramMaskedBeneficiaries = async (slug: string, programId: string) => {
    const portal = await resolveAnyEnabledPublicPortalBySlug(slug);
    if (!portal || !portal.programsEnabled) return null;

    const [program] = await db
        .select({ id: socialAssistancePrograms.id, title: socialAssistancePrograms.title })
        .from(socialAssistancePrograms)
        .where(
            and(
                eq(socialAssistancePrograms.id, programId),
                eq(socialAssistancePrograms.workspaceId, portal.workspaceId),
                eq(socialAssistancePrograms.status, "PUBLISHED")
            )
        )
        .limit(1);
    if (!program) return null;

    const orderBeneficiaries = await db
        .select({
            id: socialAssistanceDistributionBeneficiaries.id,
            fullName: socialAssistanceDistributionBeneficiaries.fullName,
            wardName: sql<string | null>`coalesce(${wards.fullName}, ${wards.name}, ${poorHouseholds.wardName})`,
            areaName: poorHouseholds.areaName,
            supportItemName: socialAssistanceDistributionComponents.name
        })
        .from(socialAssistanceDistributionBeneficiaries)
        .innerJoin(
            socialAssistanceDistributionOrders,
            eq(socialAssistanceDistributionBeneficiaries.orderId, socialAssistanceDistributionOrders.id)
        )
        .innerJoin(
            socialAssistanceDistributionComponents,
            eq(socialAssistanceDistributionBeneficiaries.componentId, socialAssistanceDistributionComponents.id)
        )
        .innerJoin(
            socialAssistanceDistributionTargets,
            eq(socialAssistanceDistributionBeneficiaries.targetId, socialAssistanceDistributionTargets.id)
        )
        .leftJoin(wards, eq(socialAssistanceDistributionTargets.wardCode, wards.code))
        .leftJoin(poorHouseholds, eq(socialAssistanceDistributionBeneficiaries.householdId, poorHouseholds.id))
        .where(
            and(
                eq(socialAssistanceDistributionOrders.workspaceId, portal.workspaceId),
                eq(socialAssistanceDistributionOrders.programId, programId),
                inArray(socialAssistanceDistributionOrders.status, ["PUBLISHED", "CLOSED"]),
                eq(socialAssistanceDistributionBeneficiaries.status, "APPROVED")
            )
        )
        .orderBy(asc(socialAssistanceDistributionBeneficiaries.fullName))
        .limit(200);

    if (orderBeneficiaries.length > 0) {
        return maskPublicBeneficiaryRows(orderBeneficiaries);
    }

    const householdSupportBeneficiaries = await db
        .select({
            id: householdSupports.id,
            fullName: poorHouseholds.headFullName,
            wardName: poorHouseholds.wardName,
            areaName: poorHouseholds.areaName,
            supportItemName: householdSupports.content
        })
        .from(householdSupports)
        .innerJoin(poorHouseholds, eq(householdSupports.householdId, poorHouseholds.id))
        .where(eq(householdSupports.programId, programId))
        .orderBy(desc(householdSupports.supportDate))
        .limit(200);

    return maskPublicBeneficiaryRows(householdSupportBeneficiaries);
};
