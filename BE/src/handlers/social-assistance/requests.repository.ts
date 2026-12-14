import { createHash, randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, isNull, ne, or, sql, type SQL } from "drizzle-orm";
import { isLocationWithinScope, type PovertyAccessScope } from "@/handlers/admin/resources/poverty/poverty.scope.ts";
import { uploadFilesForEntity } from "@/handlers/admin/resources/shared/fileAttachments.ts";
import {
    files,
    notifications,
    organizations,
    provinces,
    socialAssistancePledges,
    socialAssistancePublicPortals,
    socialAssistanceRequests,
    userNotifications,
    wards,
    workspaceMemberships,
    workspaces
} from "@/schema.ts";
import { db } from "@/services/db/drizzle.ts";
import { getSupabaseAdmin } from "@/services/supabase.ts";
import { buildSocialAssistancePortalAliases } from "./portal.alias.ts";
import type {
    RequestEvidencePhotoInput,
    SocialAssistanceRequestStatus,
    SocialAssistanceSource
} from "./requests.schemas.ts";
import type { SocialAssistanceRequestAssignInput } from "./review.schemas.ts";

export const SOCIAL_ASSISTANCE_REQUEST_EVIDENCE_ENTITY_TYPE = "social_assistance_request_evidence";
const REQUEST_EVIDENCE_BUCKETS = ["social_assistance_program_target", "public-assets", "documents", "files"] as const;

export type RequestEvidencePhotoRecord = {
    uuid: string;
    fileName: string;
    fileSize: number | null;
    mimeType: string | null;
    previewUrl: string | null;
    createdAt: Date | null;
};

const signEvidenceUrl = async (filePath: string): Promise<string | null> => {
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

export type LinkedReceivedPledgeRecord = {
    id: string;
    donorType: string;
    donorName: string;
    contactPhone: string;
    pledgeType: string;
    amount: number | null;
    itemDescription: string | null;
    donorNote: string | null;
    status: string;
    receivedAt: Date | null;
};

export const listLinkedPledgesForRequestsMap = async (
    workspaceId: string,
    requestIds: string[]
): Promise<Map<string, LinkedReceivedPledgeRecord[]>> => {
    const map = new Map<string, LinkedReceivedPledgeRecord[]>();
    if (requestIds.length === 0) return map;
    try {
        const rows = await db
            .select({
                id: socialAssistancePledges.id,
                requestId: socialAssistancePledges.requestId,
                donorType: socialAssistancePledges.donorType,
                donorName: socialAssistancePledges.donorName,
                contactPhone: socialAssistancePledges.contactPhone,
                pledgeType: socialAssistancePledges.pledgeType,
                pledgedAmount: socialAssistancePledges.pledgedAmount,
                receivedAmount: socialAssistancePledges.receivedAmount,
                itemDescription: socialAssistancePledges.itemDescription,
                receivedDescription: socialAssistancePledges.receivedDescription,
                donorNote: socialAssistancePledges.donorNote,
                status: socialAssistancePledges.status,
                reviewedAt: socialAssistancePledges.reviewedAt,
                createdAt: socialAssistancePledges.createdAt
            })
            .from(socialAssistancePledges)
            .where(
                and(
                    eq(socialAssistancePledges.workspaceId, workspaceId),
                    inArray(socialAssistancePledges.requestId, requestIds),
                    inArray(socialAssistancePledges.status, ["RECEIVED", "RECONCILED"])
                )
            )
            .orderBy(desc(socialAssistancePledges.reviewedAt), desc(socialAssistancePledges.createdAt));

        for (const row of rows) {
            if (!row.requestId) continue;
            const list = map.get(row.requestId) ?? [];
            const cashAmt = row.pledgeType === "CASH" ? Number(row.receivedAmount ?? row.pledgedAmount ?? 0) : null;
            list.push({
                id: row.id,
                donorType: row.donorType,
                donorName: row.donorName,
                contactPhone: row.contactPhone,
                pledgeType: row.pledgeType,
                amount: cashAmt !== null && Number.isFinite(cashAmt) ? cashAmt : null,
                itemDescription: row.pledgeType === "IN_KIND" ? (row.receivedDescription || row.itemDescription || null) : null,
                donorNote: row.donorNote ?? null,
                status: row.status,
                receivedAt: row.reviewedAt ?? row.createdAt ?? null
            });
            map.set(row.requestId, list);
        }
    } catch {
        // Non-blocking fallback
    }
    return map;
};

export const listRequestEvidencePhotosMap = async (
    requestIds: string[]
): Promise<Map<string, RequestEvidencePhotoRecord[]>> => {
    const map = new Map<string, RequestEvidencePhotoRecord[]>();
    if (requestIds.length === 0) return map;
    try {
        const rows = await db
            .select()
            .from(files)
            .where(
                and(
                    eq(files.entityType, SOCIAL_ASSISTANCE_REQUEST_EVIDENCE_ENTITY_TYPE),
                    inArray(files.entityId, requestIds),
                    isNull(files.deletedAt)
                )
            )
            .orderBy(asc(files.createdAt));

        const signed = await Promise.all(
            rows.map(async (file) => ({
                entityId: file.entityId,
                record: {
                    uuid: file.uuid,
                    fileName: file.fileName,
                    fileSize: file.fileSize ?? null,
                    mimeType: file.mimeType ?? null,
                    previewUrl: await signEvidenceUrl(file.filePath),
                    createdAt: file.createdAt ?? null
                }
            }))
        );
        for (const item of signed) {
            const list = map.get(item.entityId) ?? [];
            list.push(item.record);
            map.set(item.entityId, list);
        }
    } catch {
        // Ignore storage lookup errors so request viewing still succeeds
    }
    return map;
};

export type PublicPortalFeature = "intakeEnabled" | "programsEnabled" | "resultsEnabled" | "allocationsEnabled";

export type PublicRequestInput = {
    contactName: string;
    phone: string;
    needCategory: string;
    needDescription: string;
    address: string;
    provinceCode: string;
    wardCode: string;
    areaId?: string;
    latitude?: number;
    longitude?: number;
    evidencePhotos?: RequestEvidencePhotoInput[];
    source: Exclude<SocialAssistanceSource, "STAFF">;
};

export type SocialAssistanceRequestReviewFilters = {
    page: number;
    limit: number;
    status?: SocialAssistanceRequestStatus;
    provinceCode?: string;
    wardCode?: string;
    areaId?: string;
};

export const getPublicPortalBySlug = async (slug: string, feature: PublicPortalFeature) => {
    const [portal] = await db
        .select()
        .from(socialAssistancePublicPortals)
        .where(eq(socialAssistancePublicPortals.publicSlug, slug))
        .limit(1);

    if (portal) return portal[feature] ? portal : null;

    const aliasRows = await db
        .select({
            id: socialAssistancePublicPortals.id,
            workspaceId: socialAssistancePublicPortals.workspaceId,
            publicSlug: socialAssistancePublicPortals.publicSlug,
            intakeEnabled: socialAssistancePublicPortals.intakeEnabled,
            programsEnabled: socialAssistancePublicPortals.programsEnabled,
            resultsEnabled: socialAssistancePublicPortals.resultsEnabled,
            allocationsEnabled: socialAssistancePublicPortals.allocationsEnabled,
            createdBy: socialAssistancePublicPortals.createdBy,
            updatedBy: socialAssistancePublicPortals.updatedBy,
            createdAt: socialAssistancePublicPortals.createdAt,
            updatedAt: socialAssistancePublicPortals.updatedAt,
            workspaceName: workspaces.name
        })
        .from(socialAssistancePublicPortals)
        .innerJoin(workspaces, eq(socialAssistancePublicPortals.workspaceId, workspaces.uuid));
    const aliases = buildSocialAssistancePortalAliases(aliasRows);
    const match = aliasRows.find((row) => aliases.get(row.workspaceId) === slug);
    if (!match) return null;

    const { workspaceName: _workspaceName, ...resolvedPortal } = match;
    return resolvedPortal[feature] ? resolvedPortal : null;
};

export const hashIdempotencyKey = (key: string): string => createHash("sha256").update(key).digest("hex");

export const listPublicSocialAssistanceProvinces = async (slug: string) => {
    const portal = await getPublicPortalBySlug(slug, "intakeEnabled");
    if (!portal) return null;

    return db
        .select({ code: provinces.code, name: provinces.name, fullName: provinces.fullName })
        .from(provinces)
        .orderBy(asc(provinces.name));
};

export const listPublicSocialAssistanceWards = async (slug: string, provinceCode: string) => {
    const portal = await getPublicPortalBySlug(slug, "intakeEnabled");
    if (!portal) return null;

    return db
        .select({ code: wards.code, name: wards.name, fullName: wards.fullName })
        .from(wards)
        .where(eq(wards.provinceCode, provinceCode))
        .orderBy(asc(wards.name));
};

const findRequestReceipt = async (portalId: string, idempotencyKeyHash: string) => {
    const [request] = await db
        .select({ receiptCode: socialAssistanceRequests.receiptCode })
        .from(socialAssistanceRequests)
        .where(
            and(
                eq(socialAssistanceRequests.portalId, portalId),
                eq(socialAssistanceRequests.idempotencyKeyHash, idempotencyKeyHash)
            )
        )
        .limit(1);

    return request?.receiptCode ?? null;
};

export const createPublicRequest = async (
    slug: string,
    input: PublicRequestInput,
    idempotencyKey: string
): Promise<{ receiptCode: string } | null> => {
    if (!idempotencyKey.trim()) {
        throw new Error("Idempotency key is required");
    }

    const portal = await getPublicPortalBySlug(slug, "intakeEnabled");
    if (!portal) return null;

    const idempotencyKeyHash = hashIdempotencyKey(idempotencyKey);
    const existingReceipt = await findRequestReceipt(portal.id, idempotencyKeyHash);
    if (existingReceipt) return { receiptCode: existingReceipt };

    const receiptCode = `SA-${randomUUID()}`;
    const now = new Date();
    const [created] = await db
        .insert(socialAssistanceRequests)
        .values({
            workspaceId: portal.workspaceId,
            portalId: portal.id,
            receiptCode,
            idempotencyKeyHash,
            source: input.source,
            contactName: input.contactName,
            phone: input.phone,
            needCategory: input.needCategory,
            needDescription: input.needDescription,
            address: input.address,
            provinceCode: input.provinceCode,
            wardCode: input.wardCode,
            areaId: input.areaId,
            latitude: input.latitude,
            longitude: input.longitude,
            assignedWardCode: input.wardCode,
            assignmentType: "SURVEY",
            assignedAt: now,
            assignmentNote: "Tự động phân công theo địa bàn xã/phường người dân đăng ký",
            consentAt: now
        })
        .onConflictDoNothing({
            target: [socialAssistanceRequests.portalId, socialAssistanceRequests.idempotencyKeyHash]
        })
        .returning({
            id: socialAssistanceRequests.id,
            receiptCode: socialAssistanceRequests.receiptCode,
            contactName: socialAssistanceRequests.contactName,
            phone: socialAssistanceRequests.phone,
            needCategory: socialAssistanceRequests.needCategory,
            needDescription: socialAssistanceRequests.needDescription,
            address: socialAssistanceRequests.address,
            wardCode: socialAssistanceRequests.wardCode
        });

    if (created) {
        const photos = (input.evidencePhotos ?? []).slice(0, 3);
        if (photos.length > 0) {
            for (const bucket of REQUEST_EVIDENCE_BUCKETS) {
                try {
                    await uploadFilesForEntity({
                        attachments: photos.map((photo) => ({
                            ...photo,
                            storageBucket: bucket
                        })),
                        entityId: created.id,
                        entityType: SOCIAL_ASSISTANCE_REQUEST_EVIDENCE_ENTITY_TYPE
                    });
                    break;
                } catch {
                    // Try next storage bucket
                }
            }
        }
        await notifyWardAccountsForAssignedRequest({
            workspaceId: portal.workspaceId,
            request: created,
            assignedWardCode: input.wardCode,
            assignmentType: "SURVEY",
            assignmentNote: "Tự động phân công theo địa bàn xã/phường người dân đăng ký"
        });
        return { receiptCode: created.receiptCode };
    }

    const concurrentReceipt = await findRequestReceipt(portal.id, idempotencyKeyHash);
    if (concurrentReceipt) return { receiptCode: concurrentReceipt };

    throw new Error("Could not create social assistance request");
};

export const getSocialAssistanceRequestById = async (
    id: string,
    workspaceId: string,
    scope: PovertyAccessScope
) => {
    const [request] = await db
        .select()
        .from(socialAssistanceRequests)
        .where(and(eq(socialAssistanceRequests.id, id), eq(socialAssistanceRequests.workspaceId, workspaceId)))
        .limit(1);

    if (!request) return null;
    const withinRequestScope = isLocationWithinScope(scope, request);
    const withinAssignedWard = Boolean(
        request.assignedWardCode && scope.wardCodes.includes(request.assignedWardCode)
    );
    if (!withinRequestScope && !withinAssignedWard) return null;
    return request;
};

export const listSocialAssistanceRequests = async (
    workspaceId: string,
    scope: PovertyAccessScope,
    filters: SocialAssistanceRequestReviewFilters
) => {
    const { page, limit } = filters;
    const conditions: SQL[] = [eq(socialAssistanceRequests.workspaceId, workspaceId)];

    if (!scope.isSuperAdmin) {
        if (!scope.hasScope) return { items: [], hasMore: false, page, limit };

        const locationConditions: SQL[] = [];
        if (scope.areaIds.length > 0) locationConditions.push(inArray(socialAssistanceRequests.areaId, scope.areaIds));
        if (scope.wardCodes.length > 0) {
            locationConditions.push(inArray(socialAssistanceRequests.wardCode, scope.wardCodes));
            locationConditions.push(inArray(socialAssistanceRequests.assignedWardCode, scope.wardCodes));
        }
        if (scope.provinceCodes.length > 0) {
            locationConditions.push(inArray(socialAssistanceRequests.provinceCode, scope.provinceCodes));
        }
        if (locationConditions.length === 0) return { items: [], hasMore: false, page, limit };

        const locationScope = or(...locationConditions);
        if (locationScope) conditions.push(locationScope);
    }

    if (filters.status) conditions.push(eq(socialAssistanceRequests.status, filters.status));
    if (filters.provinceCode) conditions.push(eq(socialAssistanceRequests.provinceCode, filters.provinceCode));
    if (filters.wardCode) conditions.push(eq(socialAssistanceRequests.wardCode, filters.wardCode));
    if (filters.areaId) conditions.push(eq(socialAssistanceRequests.areaId, filters.areaId));

    const rows = await db
        .select()
        .from(socialAssistanceRequests)
        .where(and(...conditions))
        .orderBy(desc(socialAssistanceRequests.createdAt))
        .limit(limit + 1)
        .offset((page - 1) * limit);

    return {
        items: rows.slice(0, limit),
        hasMore: rows.length > limit,
        page,
        limit
    };
};

export const findPotentialDuplicateRequests = async (
    workspaceId: string,
    input: { requestId: string; phone: string; provinceCode: string; wardCode: string }
) => {
    const digits = input.phone.replace(/\D/g, "");
    const normalizedPhone = digits.startsWith("84") && digits.length >= 10 ? `0${digits.slice(2)}` : digits;
    if (normalizedPhone.length < 8) return [];

    return db
        .select({
            id: socialAssistanceRequests.id,
            receiptCode: socialAssistanceRequests.receiptCode,
            status: socialAssistanceRequests.status,
            needCategory: socialAssistanceRequests.needCategory,
            createdAt: socialAssistanceRequests.createdAt
        })
        .from(socialAssistanceRequests)
        .where(
            and(
                eq(socialAssistanceRequests.workspaceId, workspaceId),
                eq(socialAssistanceRequests.provinceCode, input.provinceCode),
                eq(socialAssistanceRequests.wardCode, input.wardCode),
                ne(socialAssistanceRequests.id, input.requestId),
                ne(socialAssistanceRequests.status, "REJECTED"),
                sql`regexp_replace(${socialAssistanceRequests.phone}, '[^0-9]', '', 'g') = ${normalizedPhone}`
            )
        )
        .orderBy(desc(socialAssistanceRequests.createdAt))
        .limit(5)
        .offset(0);
};

export const updateSocialAssistanceRequestStatus = async (
    id: string,
    workspaceId: string,
    scope: PovertyAccessScope,
    status: SocialAssistanceRequestStatus,
    internalReason: string | undefined,
    actorId: string,
    options?: {
        supportDetails?: string;
        supportAmount?: number | null;
    }
) => {
    const existing = await getSocialAssistanceRequestById(id, workspaceId, scope);
    if (!existing) return null;

    const whereConditions = [
        eq(socialAssistanceRequests.id, id),
        eq(socialAssistanceRequests.workspaceId, workspaceId),
        eq(socialAssistanceRequests.provinceCode, existing.provinceCode),
        eq(socialAssistanceRequests.wardCode, existing.wardCode)
    ];
    if (existing.areaId) {
        whereConditions.push(eq(socialAssistanceRequests.areaId, existing.areaId));
    }

    const now = new Date();
    const updateData = {
        status,
        internalReason: internalReason !== undefined ? internalReason : existing.internalReason,
        updatedAt: now,
        ...(status === "VERIFIED" ? { verifiedBy: actorId, verifiedAt: now } : {}),
        ...(status === "SUPPORTED"
            ? {
                supportDetails: options?.supportDetails ?? existing.supportDetails ?? null,
                supportAmount: options?.supportAmount !== undefined ? options.supportAmount : existing.supportAmount ?? null,
                supportedAt: existing.supportedAt ?? now,
                verifiedBy: existing.verifiedBy ?? actorId,
                verifiedAt: existing.verifiedAt ?? now
            }
            : {})
    };
    const [updated] = await db
        .update(socialAssistanceRequests)
        .set(updateData)
        .where(and(...whereConditions))
        .returning();

    return updated ?? null;
};

export const attachWardNamesToRequests = <
    T extends { wardCode?: string | null; assignedWardCode?: string | null }
>(
    items: T[],
    wardNameMap: Map<string, string>
): Array<T & { wardName: string | null; assignedWardName: string | null }> =>
    items.map((item) => ({
        ...item,
        wardName: item.wardCode ? (wardNameMap.get(item.wardCode) ?? null) : null,
        assignedWardName: item.assignedWardCode ? (wardNameMap.get(item.assignedWardCode) ?? null) : null
    }));

export const resolveWardNameMap = async (wardCodes: Array<string | null | undefined>): Promise<Map<string, string>> => {
    const uniqueCodes = [...new Set(wardCodes.map((code) => String(code ?? "").trim()).filter(Boolean))];
    if (uniqueCodes.length === 0) return new Map();

    try {
        const rows = await db
            .select({
                code: wards.code,
                name: wards.name,
                fullName: wards.fullName
            })
            .from(wards)
            .where(inArray(wards.code, uniqueCodes));

        const map = new Map<string, string>();
        for (const row of rows ?? []) {
            map.set(row.code, row.fullName || row.name);
        }
        return map;
    } catch {
        return new Map();
    }
};

const notifyWardAccountsForAssignedRequest = async (params: {
    workspaceId: string;
    request: {
        id: string;
        receiptCode: string;
        contactName: string;
        phone: string;
        needCategory: string;
        needDescription?: string | null;
        address?: string | null;
    };
    assignedWardCode: string;
    assignedOrganizationId?: string | null;
    assignmentType: "SURVEY" | "SUPPORT";
    assignmentNote?: string | null;
}): Promise<void> => {
    const { workspaceId, request, assignedWardCode, assignedOrganizationId, assignmentType, assignmentNote } = params;
    try {
        const targetOrgRows = assignedOrganizationId
            ? [{ uuid: assignedOrganizationId }]
            : await db
                .select({ uuid: organizations.uuid })
                .from(organizations)
                .where(
                    and(
                        eq(organizations.workspaceId, workspaceId),
                        eq(organizations.wardCode, assignedWardCode)
                    )
                );

        const targetOrgIds = (targetOrgRows ?? []).map((row) => row.uuid);
        if (targetOrgIds.length === 0) return;

        const [memberRows, wardNameMap] = await Promise.all([
            db
                .select({ accountId: workspaceMemberships.accountId })
                .from(workspaceMemberships)
                .where(
                    and(
                        eq(workspaceMemberships.workspaceId, workspaceId),
                        inArray(workspaceMemberships.organizationId, targetOrgIds),
                        eq(workspaceMemberships.status, true)
                    )
                ),
            resolveWardNameMap([assignedWardCode])
        ]);

        const recipientIds = [...new Set((memberRows ?? []).map((m) => m.accountId).filter(Boolean))];
        if (recipientIds.length === 0) return;

        const assignedWardName = wardNameMap.get(assignedWardCode) ?? null;
        const actionLabel = assignmentType === "SURVEY" ? "khảo sát xác minh" : "trực tiếp hỗ trợ";
        const [notificationRow] = await db
            .insert(notifications)
            .values({
                workspaceId,
                title: `Phân công ${actionLabel} yêu cầu hỗ trợ`,
                message: `Hồ sơ ${request.receiptCode} từ ${request.contactName} (${request.phone})${assignedWardName ? ` tại ${assignedWardName}` : ""} đã được phân công ${actionLabel}.${assignmentNote ? ` Ghi chú: ${assignmentNote}` : ""}`,
                type: "SOCIAL_ASSISTANCE_ASSIGNMENT",
                status: "ACTIVE",
                metadata: {
                    requestId: request.id,
                    receiptCode: request.receiptCode,
                    contactName: request.contactName,
                    phone: request.phone,
                    needCategory: request.needCategory,
                    needDescription: request.needDescription ?? null,
                    address: request.address ?? null,
                    assignedWardCode,
                    assignedWardName,
                    assignmentType,
                    assignmentNote: assignmentNote ?? null,
                    href: `/an-sinh/tiep-nhan?requestId=${encodeURIComponent(request.id)}`
                }
            })
            .returning({ uuid: notifications.uuid });

        if (notificationRow?.uuid) {
            await db
                .insert(userNotifications)
                .values(
                    recipientIds.map((userId) => ({
                        workspaceId,
                        notificationId: notificationRow.uuid,
                        userId,
                        isRead: false
                    }))
                )
                .onConflictDoNothing();
        }
    } catch {
        // Notification dispatch should not fail request creation or assignment.
    }
};

export const assignSocialAssistanceRequest = async (
    id: string,
    workspaceId: string,
    scope: PovertyAccessScope,
    payload: SocialAssistanceRequestAssignInput,
    actorId: string
) => {
    const existing = await getSocialAssistanceRequestById(id, workspaceId, scope);
    if (!existing) return null;

    if (
        !scope.isSuperAdmin &&
        !isLocationWithinScope(scope, {
            provinceCode: existing.provinceCode,
            wardCode: payload.assignedWardCode
        })
    ) {
        return null;
    }

    if (
        !scope.isSuperAdmin &&
        payload.assignedOrganizationId &&
        !scope.organizationIds.includes(payload.assignedOrganizationId)
    ) {
        return null;
    }

    const now = new Date();
    const [updated] = await db
        .update(socialAssistanceRequests)
        .set({
            assignedWardCode: payload.assignedWardCode,
            assignedOrganizationId: payload.assignedOrganizationId ?? null,
            assignmentType: payload.assignmentType,
            assignedBy: actorId,
            assignedAt: now,
            assignmentNote: payload.assignmentNote ?? null,
            status: existing.status === "RECEIVED" ? "IN_REVIEW" : existing.status,
            updatedAt: now
        })
        .where(and(eq(socialAssistanceRequests.id, id), eq(socialAssistanceRequests.workspaceId, workspaceId)))
        .returning();

    if (!updated) return null;

    await notifyWardAccountsForAssignedRequest({
        workspaceId,
        request: updated,
        assignedWardCode: payload.assignedWardCode,
        assignedOrganizationId: payload.assignedOrganizationId ?? null,
        assignmentType: payload.assignmentType,
        assignmentNote: payload.assignmentNote ?? null
    });

    return updated;
};