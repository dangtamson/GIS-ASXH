import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/services/db/drizzle.ts";
import { getSupabaseAdmin } from "@/services/supabase.ts";
import {
    files,
    socialAssistancePrograms,
    socialAssistanceProgramTargets,
    socialAssistanceRequests,
    wards
} from "@/schema.ts";
import { getPublicPortalBySlug, listRequestEvidencePhotosMap } from "./requests.repository.ts";
import {
    DEFAULT_SOCIAL_ASSISTANCE_TARGET_TYPES,
    SOCIAL_ASSISTANCE_TARGET_FILE_ENTITY_TYPE,
    type ProgramTargetBulkImportInput,
    type ProgramTargetCreateInput,
    type ProgramTargetListQuery,
    type ProgramTargetUpdateInput
} from "./program-targets.schemas.ts";

export type ProgramTargetPhoto = {
    uuid: string;
    fileName: string;
    fileSize: number | null;
    mimeType: string | null;
    previewUrl: string | null;
    createdAt: Date | null;
};

export type ProgramTargetRecord = {
    id: string;
    workspaceId: string;
    programId: string;
    programTitle: string | null;
    programCategory: string | null;
    programStatus: string | null;
    name: string;
    targetType: string;
    wardCode: string | null;
    wardName: string | null;
    address: string | null;
    latitude: number | null;
    longitude: number | null;
    estimatedBudget: number | null;
    raisedAmount: number;
    quantityLabel: string | null;
    description: string | null;
    imageUrl: string | null;
    coverImageUrl: string | null;
    customFields: Record<string, string>;
    status: string;
    sortOrder: number;
    createdAt: Date | null;
    updatedAt: Date | null;
    photos: ProgramTargetPhoto[];
    sourceKind?: "TARGET" | "REQUEST";
    requestId?: string | null;
    requestStatus?: string | null;
    supportDetails?: string | null;
    supportedAt?: Date | null;
};

const toNumericString = (value: number | null | undefined): string | null =>
    typeof value === "number" && Number.isFinite(value) ? String(value) : null;

const parseNumberOrNull = (value: string | number | null | undefined): number | null => {
    if (value === null || value === undefined || value === "") return null;
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
};

const signFilePreviewUrl = async (filePath: string): Promise<string | null> => {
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

const attachPhotosToTargets = async (
    rows: Array<{
        id: string;
        workspaceId: string;
        programId: string;
        programTitle: string | null;
        programCategory: string | null;
        programStatus: string | null;
        name: string;
        targetType: string;
        wardCode: string | null;
        wardName: string | null;
        address: string | null;
        latitude: number | null;
        longitude: number | null;
        estimatedBudget: string | null;
        raisedAmount: string;
        quantityLabel: string | null;
        description: string | null;
        imageUrl: string | null;
        customFields: Record<string, string> | null;
        status: string;
        sortOrder: number;
        createdAt: Date | null;
        updatedAt: Date | null;
    }>
): Promise<ProgramTargetRecord[]> => {
    if (rows.length === 0) return [];
    const targetIds = rows.map((row) => row.id);

    const attachedFiles = await db
        .select({
            uuid: files.uuid,
            entityId: files.entityId,
            fileName: files.fileName,
            filePath: files.filePath,
            fileSize: files.fileSize,
            mimeType: files.mimeType,
            createdAt: files.createdAt
        })
        .from(files)
        .where(
            and(
                eq(files.entityType, SOCIAL_ASSISTANCE_TARGET_FILE_ENTITY_TYPE),
                inArray(files.entityId, targetIds),
                isNull(files.deletedAt)
            )
        )
        .orderBy(desc(files.createdAt));

    const signedUrls = await Promise.all(attachedFiles.map((file) => signFilePreviewUrl(file.filePath)));

    const photoMap = new Map<string, ProgramTargetPhoto[]>();
    attachedFiles.forEach((file, index) => {
        if (!file.entityId) return;
        const list = photoMap.get(file.entityId) ?? [];
        list.push({
            uuid: file.uuid,
            fileName: file.fileName,
            fileSize: file.fileSize,
            mimeType: file.mimeType,
            previewUrl: signedUrls[index] ?? null,
            createdAt: file.createdAt
        });
        photoMap.set(file.entityId, list);
    });

    return rows.map((row) => {
        const photos = photoMap.get(row.id) ?? [];
        const firstPhotoUrl = photos.find((p) => Boolean(p.previewUrl))?.previewUrl ?? null;
        return {
            id: row.id,
            workspaceId: row.workspaceId,
            programId: row.programId,
            programTitle: row.programTitle,
            programCategory: row.programCategory,
            programStatus: row.programStatus,
            name: row.name,
            targetType: row.targetType,
            wardCode: row.wardCode,
            wardName: row.wardName,
            address: row.address,
            latitude: row.latitude,
            longitude: row.longitude,
            estimatedBudget: parseNumberOrNull(row.estimatedBudget),
            raisedAmount: parseNumberOrNull(row.raisedAmount) ?? 0,
            quantityLabel: row.quantityLabel,
            description: row.description,
            imageUrl: row.imageUrl,
            coverImageUrl: firstPhotoUrl || row.imageUrl || null,
            customFields: row.customFields ?? {},
            status: row.status,
            sortOrder: row.sortOrder,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
            photos
        };
    });
};

const matchesSearch = (
    item: {
        name: string;
        targetType: string;
        wardName: string | null;
        address: string | null;
        description: string | null;
        quantityLabel: string | null;
        programTitle: string | null;
        customFields: Record<string, string> | null;
    },
    search?: string
): boolean => {
    const keyword = search?.trim().toLocaleLowerCase("vi");
    if (!keyword) return true;
    const customText = item.customFields ? Object.entries(item.customFields).flat().join(" ") : "";
    return `${item.name} ${item.targetType} ${item.wardName ?? ""} ${item.address ?? ""} ${item.description ?? ""} ${item.quantityLabel ?? ""} ${item.programTitle ?? ""} ${customText}`
        .toLocaleLowerCase("vi")
        .includes(keyword);
};

export const listProgramTargets = async (
    workspaceId: string,
    query: ProgramTargetListQuery = {},
    options: { publishedProgramsOnly?: boolean } = {}
): Promise<ProgramTargetRecord[]> => {
    const conditions = [eq(socialAssistanceProgramTargets.workspaceId, workspaceId)];
    if (query.programId) {
        conditions.push(eq(socialAssistanceProgramTargets.programId, query.programId));
    }
    if (query.targetType) {
        conditions.push(eq(socialAssistanceProgramTargets.targetType, query.targetType));
    }
    if (query.wardCode) {
        conditions.push(eq(socialAssistanceProgramTargets.wardCode, query.wardCode));
    }
    if (query.status) {
        conditions.push(eq(socialAssistanceProgramTargets.status, query.status));
    }
    if (options.publishedProgramsOnly) {
        conditions.push(eq(socialAssistancePrograms.status, "PUBLISHED"));
    }

    const rows = await db
        .select({
            id: socialAssistanceProgramTargets.id,
            workspaceId: socialAssistanceProgramTargets.workspaceId,
            programId: socialAssistanceProgramTargets.programId,
            programTitle: socialAssistancePrograms.title,
            programCategory: socialAssistancePrograms.category,
            programStatus: socialAssistancePrograms.status,
            name: socialAssistanceProgramTargets.name,
            targetType: socialAssistanceProgramTargets.targetType,
            wardCode: socialAssistanceProgramTargets.wardCode,
            wardName: socialAssistanceProgramTargets.wardName,
            address: socialAssistanceProgramTargets.address,
            latitude: socialAssistanceProgramTargets.latitude,
            longitude: socialAssistanceProgramTargets.longitude,
            estimatedBudget: socialAssistanceProgramTargets.estimatedBudget,
            raisedAmount: socialAssistanceProgramTargets.raisedAmount,
            quantityLabel: socialAssistanceProgramTargets.quantityLabel,
            description: socialAssistanceProgramTargets.description,
            imageUrl: socialAssistanceProgramTargets.imageUrl,
            customFields: socialAssistanceProgramTargets.customFields,
            status: socialAssistanceProgramTargets.status,
            sortOrder: socialAssistanceProgramTargets.sortOrder,
            createdAt: socialAssistanceProgramTargets.createdAt,
            updatedAt: socialAssistanceProgramTargets.updatedAt
        })
        .from(socialAssistanceProgramTargets)
        .innerJoin(
            socialAssistancePrograms,
            and(
                eq(socialAssistanceProgramTargets.programId, socialAssistancePrograms.id),
                eq(socialAssistancePrograms.workspaceId, workspaceId)
            )
        )
        .where(and(...conditions))
        .orderBy(
            asc(socialAssistanceProgramTargets.sortOrder),
            desc(socialAssistanceProgramTargets.createdAt)
        );

    const filtered = rows.filter((row) => {
        if (query.hasCoordinates && (row.latitude == null || row.longitude == null)) return false;
        return matchesSearch(row, query.search);
    });

    return attachPhotosToTargets(filtered);
};

export const listProgramTargetTypes = async (workspaceId: string): Promise<string[]> => {
    const existing = await db
        .selectDistinct({ targetType: socialAssistanceProgramTargets.targetType })
        .from(socialAssistanceProgramTargets)
        .where(eq(socialAssistanceProgramTargets.workspaceId, workspaceId));

    const merged = new Set<string>([...DEFAULT_SOCIAL_ASSISTANCE_TARGET_TYPES]);
    for (const row of existing) {
        if (row.targetType?.trim()) {
            merged.add(row.targetType.trim());
        }
    }
    return [...merged];
};

const verifyProgramInWorkspace = async (workspaceId: string, programId: string): Promise<boolean> => {
    const [program] = await db
        .select({ id: socialAssistancePrograms.id })
        .from(socialAssistancePrograms)
        .where(and(eq(socialAssistancePrograms.id, programId), eq(socialAssistancePrograms.workspaceId, workspaceId)))
        .limit(1);
    return Boolean(program);
};

export const createProgramTarget = async (
    workspaceId: string,
    actorId: string,
    payload: ProgramTargetCreateInput
) => {
    const validProgram = await verifyProgramInWorkspace(workspaceId, payload.programId);
    if (!validProgram) return null;

    const [created] = await db
        .insert(socialAssistanceProgramTargets)
        .values({
            workspaceId,
            programId: payload.programId,
            name: payload.name,
            targetType: payload.targetType,
            wardCode: payload.wardCode ?? null,
            wardName: payload.wardName ?? null,
            address: payload.address ?? null,
            latitude: payload.latitude ?? null,
            longitude: payload.longitude ?? null,
            estimatedBudget: toNumericString(payload.estimatedBudget),
            raisedAmount: toNumericString(payload.raisedAmount) ?? "0",
            quantityLabel: payload.quantityLabel ?? null,
            description: payload.description ?? null,
            imageUrl: payload.imageUrl ?? null,
            customFields: payload.customFields ?? {},
            status: payload.status ?? "NEEDING_SUPPORT",
            sortOrder: payload.sortOrder ?? 0,
            createdBy: actorId,
            updatedBy: actorId
        })
        .returning();
    return created ?? null;
};

export const updateProgramTarget = async (
    id: string,
    workspaceId: string,
    actorId: string,
    payload: ProgramTargetUpdateInput
) => {
    const updateSet: Record<string, unknown> = {
        updatedBy: actorId,
        updatedAt: new Date()
    };

    if (payload.name !== undefined) updateSet.name = payload.name;
    if (payload.targetType !== undefined) updateSet.targetType = payload.targetType;
    if (payload.wardCode !== undefined) updateSet.wardCode = payload.wardCode;
    if (payload.wardName !== undefined) updateSet.wardName = payload.wardName;
    if (payload.address !== undefined) updateSet.address = payload.address;
    if (payload.latitude !== undefined) updateSet.latitude = payload.latitude;
    if (payload.longitude !== undefined) updateSet.longitude = payload.longitude;
    if (payload.estimatedBudget !== undefined) updateSet.estimatedBudget = toNumericString(payload.estimatedBudget);
    if (payload.raisedAmount !== undefined) updateSet.raisedAmount = toNumericString(payload.raisedAmount) ?? "0";
    if (payload.quantityLabel !== undefined) updateSet.quantityLabel = payload.quantityLabel;
    if (payload.description !== undefined) updateSet.description = payload.description;
    if (payload.imageUrl !== undefined) updateSet.imageUrl = payload.imageUrl;
    if (payload.customFields !== undefined) updateSet.customFields = payload.customFields;
    if (payload.status !== undefined) updateSet.status = payload.status;
    if (payload.sortOrder !== undefined) updateSet.sortOrder = payload.sortOrder;

    const [updated] = await db
        .update(socialAssistanceProgramTargets)
        .set(updateSet)
        .where(and(eq(socialAssistanceProgramTargets.id, id), eq(socialAssistanceProgramTargets.workspaceId, workspaceId)))
        .returning();
    return updated ?? null;
};

export const deleteProgramTarget = async (id: string, workspaceId: string) => {
    const [deleted] = await db
        .delete(socialAssistanceProgramTargets)
        .where(and(eq(socialAssistanceProgramTargets.id, id), eq(socialAssistanceProgramTargets.workspaceId, workspaceId)))
        .returning();
    if (!deleted) return null;

    await db
        .update(files)
        .set({ deletedAt: new Date() })
        .where(
            and(
                eq(files.entityType, SOCIAL_ASSISTANCE_TARGET_FILE_ENTITY_TYPE),
                eq(files.entityId, id),
                isNull(files.deletedAt)
            )
        );
    return deleted;
};

export const bulkImportProgramTargets = async (
    workspaceId: string,
    actorId: string,
    payload: ProgramTargetBulkImportInput
) => {
    const validProgram = await verifyProgramInWorkspace(workspaceId, payload.programId);
    if (!validProgram) return null;

    const values = payload.items.map((item, index) => ({
        workspaceId,
        programId: payload.programId,
        name: item.name,
        targetType: item.targetType,
        wardCode: item.wardCode ?? null,
        wardName: item.wardName ?? null,
        address: item.address ?? null,
        latitude: item.latitude ?? null,
        longitude: item.longitude ?? null,
        estimatedBudget: toNumericString(item.estimatedBudget),
        raisedAmount: toNumericString(item.raisedAmount) ?? "0",
        quantityLabel: item.quantityLabel ?? null,
        description: item.description ?? null,
        imageUrl: item.imageUrl ?? null,
        customFields: item.customFields ?? {},
        status: item.status ?? "NEEDING_SUPPORT",
        sortOrder: item.sortOrder ?? index,
        createdBy: actorId,
        updatedBy: actorId
    }));

    const inserted = await db
        .insert(socialAssistanceProgramTargets)
        .values(values)
        .returning();
    return inserted;
};

const REQUEST_CATEGORY_LABELS_VI: Record<string, string> = {
    FOOD: "Lương thực, thực phẩm",
    HEALTHCARE: "Y tế, chăm sóc sức khỏe",
    HOUSING: "Nhà ở, sửa chữa nhà",
    EDUCATION: "Học tập, giáo dục",
    LIVELIHOOD: "Sinh kế, việc làm",
    CASH: "Hỗ trợ tiền mặt",
    OTHER: "Hỗ trợ khẩn cấp"
};

const PUBLIC_REQUEST_TARGET_TYPE = "Yêu cầu hỗ trợ";

const listPublicVisibleRequestTargets = async (
    workspaceId: string,
    query: ProgramTargetListQuery = {}
): Promise<ProgramTargetRecord[]> => {
    // Community requests are not linked to a specific fundraising program
    if (query.programId) return [];
    if (query.targetType && query.targetType !== PUBLIC_REQUEST_TARGET_TYPE) return [];

    const requestRows = await db
        .select({
            id: socialAssistanceRequests.id,
            workspaceId: socialAssistanceRequests.workspaceId,
            needCategory: socialAssistanceRequests.needCategory,
            needDescription: socialAssistanceRequests.needDescription,
            wardCode: socialAssistanceRequests.wardCode,
            latitude: socialAssistanceRequests.latitude,
            longitude: socialAssistanceRequests.longitude,
            status: socialAssistanceRequests.status,
            supportDetails: socialAssistanceRequests.supportDetails,
            supportAmount: socialAssistanceRequests.supportAmount,
            supportedAt: socialAssistanceRequests.supportedAt,
            createdAt: socialAssistanceRequests.createdAt,
            updatedAt: socialAssistanceRequests.updatedAt
        })
        .from(socialAssistanceRequests)
        .where(
            and(
                eq(socialAssistanceRequests.workspaceId, workspaceId),
                inArray(socialAssistanceRequests.status, ["IN_REVIEW", "VERIFIED", "SUPPORTED"])
            )
        )
        .orderBy(desc(socialAssistanceRequests.updatedAt), desc(socialAssistanceRequests.createdAt));

    if (requestRows.length === 0) return [];

    const wardCodes = [...new Set(requestRows.map((r) => r.wardCode).filter(Boolean))];
    const [wardRows, evidenceMap] = await Promise.all([
        wardCodes.length > 0
            ? db
                .select({ code: wards.code, name: wards.name, fullName: wards.fullName })
                .from(wards)
                .where(inArray(wards.code, wardCodes))
            : Promise.resolve([]),
        listRequestEvidencePhotosMap(requestRows.map((r) => r.id))
    ]);
    const wardMap = new Map(wardRows.map((w) => [w.code, w.fullName || w.name]));

    const keyword = query.search?.trim().toLocaleLowerCase("vi") || "";

    return requestRows
        .map((row): ProgramTargetRecord => {
            const categoryLabel = REQUEST_CATEGORY_LABELS_VI[row.needCategory] ?? "Hỗ trợ khó khăn";
            const wardName = wardMap.get(row.wardCode) ?? null;
            const mappedStatus =
                row.status === "SUPPORTED"
                    ? "COMPLETED"
                    : row.status === "VERIFIED"
                        ? "NEEDING_SUPPORT"
                        : "IN_PROGRESS";
            const statusText =
                row.status === "SUPPORTED"
                    ? "Đã hỗ trợ"
                    : row.status === "VERIFIED"
                        ? "Đã xác minh · Cần chung tay"
                        : "Đang xác minh";
            const supportAmt = row.supportAmount != null && Number(row.supportAmount) > 0 ? Number(row.supportAmount) : 0;
            const customFields: Record<string, string> = {
                "Lĩnh vực": categoryLabel,
                "Tình trạng": statusText
            };
            if (row.status === "SUPPORTED" && row.supportDetails) {
                customFields["Đã hỗ trợ"] = row.supportDetails;
            }
            const photos = evidenceMap.get(row.id) ?? [];
            const coverImageUrl = photos.find((p) => p.previewUrl)?.previewUrl ?? null;

            return {
                id: `req:${row.id}`,
                workspaceId: row.workspaceId,
                programId: "",
                programTitle: `Yêu cầu cộng đồng · ${statusText}`,
                programCategory: row.needCategory,
                programStatus: "PUBLISHED",
                name: `Yêu cầu hỗ trợ · ${categoryLabel}`,
                targetType: PUBLIC_REQUEST_TARGET_TYPE,
                wardCode: row.wardCode,
                wardName,
                // Strictly mask street address & personal info for public privacy
                address: wardName ? `${wardName}, TP. Cần Thơ` : "TP. Cần Thơ",
                latitude: typeof row.latitude === "number" && Number.isFinite(row.latitude) ? row.latitude : null,
                longitude: typeof row.longitude === "number" && Number.isFinite(row.longitude) ? row.longitude : null,
                estimatedBudget: null,
                raisedAmount: supportAmt,
                quantityLabel:
                    row.status === "SUPPORTED"
                        ? "Đã hoàn thành hỗ trợ"
                        : row.status === "VERIFIED"
                            ? "Đã xác minh · Mời chung tay hỗ trợ"
                            : "Đang khảo sát, xác minh",
                description: row.needDescription,
                imageUrl: null,
                coverImageUrl,
                customFields,
                status: mappedStatus,
                sortOrder: 9999,
                createdAt: row.createdAt,
                updatedAt: row.updatedAt,
                photos,
                sourceKind: "REQUEST",
                requestId: row.id,
                requestStatus: row.status,
                supportDetails: row.supportDetails ?? null,
                supportedAt: row.supportedAt ?? null
            };
        })
        .filter((item) => {
            if (query.wardCode && item.wardCode !== query.wardCode) return false;
            if (query.status && item.status !== query.status) return false;
            if (!keyword) return true;
            return `${item.name} ${item.wardName ?? ""} ${item.description ?? ""} ${item.supportDetails ?? ""}`
                .toLocaleLowerCase("vi")
                .includes(keyword);
        });
};

export const listPublicProgramTargets = async (
    slug: string,
    query: ProgramTargetListQuery = {}
): Promise<{ items: ProgramTargetRecord[]; targetTypes: string[] } | null> => {
    const portal =
        (await getPublicPortalBySlug(slug, "programsEnabled")) ??
        (await getPublicPortalBySlug(slug, "resultsEnabled"));
    if (!portal) return null;

    const [programTargets, requestTargets] = await Promise.all([
        listProgramTargets(portal.workspaceId, query, { publishedProgramsOnly: true }),
        listPublicVisibleRequestTargets(portal.workspaceId, query)
    ]);

    const items = [...programTargets, ...requestTargets];
    const hasFilters = Boolean(query.targetType || query.programId || query.wardCode || query.status || query.search);
    const allItems = hasFilters
        ? [
            ...(await listProgramTargets(portal.workspaceId, {}, { publishedProgramsOnly: true })),
            ...(await listPublicVisibleRequestTargets(portal.workspaceId, {}))
        ]
        : items;

    const targetTypes = [...new Set(allItems.map((item) => item.targetType).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, "vi")
    );

    return { items, targetTypes };
};
