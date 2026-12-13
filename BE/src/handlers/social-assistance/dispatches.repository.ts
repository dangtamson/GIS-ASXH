import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/services/db/drizzle.ts";
import { files, socialAssistanceDispatches, socialAssistancePrograms } from "@/schema.ts";
import { getPublicPortalBySlug } from "./requests.repository.ts";
import {
    SOCIAL_ASSISTANCE_DISPATCH_FILE_ENTITY_TYPE,
    type SocialAssistanceDispatchCreateInput,
    type SocialAssistanceDispatchListQuery,
    type SocialAssistanceDispatchUpdateInput
} from "./dispatches.schemas.ts";

export type SocialAssistanceDispatchAttachment = {
    uuid: string;
    fileName: string;
    fileSize: number | null;
    mimeType: string | null;
    createdAt: Date | null;
};

export type SocialAssistanceDispatchRecord = {
    id: string;
    workspaceId: string;
    programId: string | null;
    programTitle: string | null;
    documentNumber: string;
    documentDate: string;
    title: string;
    content: string;
    status: string;
    createdAt: Date | null;
    updatedAt: Date | null;
    files: SocialAssistanceDispatchAttachment[];
};

const attachFilesToDispatches = async (
    rows: Array<Omit<SocialAssistanceDispatchRecord, "files">>
): Promise<SocialAssistanceDispatchRecord[]> => {
    if (rows.length === 0) return [];
    const dispatchIds = rows.map((row) => row.id);
    const attachedFiles = await db
        .select({
            uuid: files.uuid,
            entityId: files.entityId,
            fileName: files.fileName,
            fileSize: files.fileSize,
            mimeType: files.mimeType,
            createdAt: files.createdAt
        })
        .from(files)
        .where(
            and(
                eq(files.entityType, SOCIAL_ASSISTANCE_DISPATCH_FILE_ENTITY_TYPE),
                inArray(files.entityId, dispatchIds),
                isNull(files.deletedAt)
            )
        )
        .orderBy(desc(files.createdAt));

    const fileMap = new Map<string, SocialAssistanceDispatchAttachment[]>();
    for (const file of attachedFiles) {
        if (!file.entityId) continue;
        const list = fileMap.get(file.entityId) ?? [];
        list.push({
            uuid: file.uuid,
            fileName: file.fileName,
            fileSize: file.fileSize,
            mimeType: file.mimeType,
            createdAt: file.createdAt
        });
        fileMap.set(file.entityId, list);
    }

    return rows.map((row) => ({
        ...row,
        files: fileMap.get(row.id) ?? []
    }));
};

const matchesSearch = (item: { documentNumber: string; title: string; content: string; programTitle: string | null }, search?: string): boolean => {
    const keyword = search?.trim().toLocaleLowerCase("vi");
    if (!keyword) return true;
    return `${item.documentNumber} ${item.title} ${item.content} ${item.programTitle ?? ""}`
        .toLocaleLowerCase("vi")
        .includes(keyword);
};

export const listSocialAssistanceDispatches = async (
    workspaceId: string,
    query: SocialAssistanceDispatchListQuery = {}
): Promise<SocialAssistanceDispatchRecord[]> => {
    const conditions = [eq(socialAssistanceDispatches.workspaceId, workspaceId)];
    if (query.status) {
        conditions.push(eq(socialAssistanceDispatches.status, query.status));
    }
    if (query.programId) {
        conditions.push(eq(socialAssistanceDispatches.programId, query.programId));
    }

    const rows = await db
        .select({
            id: socialAssistanceDispatches.id,
            workspaceId: socialAssistanceDispatches.workspaceId,
            programId: socialAssistanceDispatches.programId,
            programTitle: socialAssistancePrograms.title,
            documentNumber: socialAssistanceDispatches.documentNumber,
            documentDate: socialAssistanceDispatches.documentDate,
            title: socialAssistanceDispatches.title,
            content: socialAssistanceDispatches.content,
            status: socialAssistanceDispatches.status,
            createdAt: socialAssistanceDispatches.createdAt,
            updatedAt: socialAssistanceDispatches.updatedAt
        })
        .from(socialAssistanceDispatches)
        .leftJoin(
            socialAssistancePrograms,
            and(
                eq(socialAssistanceDispatches.programId, socialAssistancePrograms.id),
                eq(socialAssistancePrograms.workspaceId, workspaceId)
            )
        )
        .where(and(...conditions))
        .orderBy(desc(socialAssistanceDispatches.documentDate), desc(socialAssistanceDispatches.createdAt));

    const filtered = rows.filter((row) => matchesSearch(row, query.search));
    return attachFilesToDispatches(filtered);
};

export const createSocialAssistanceDispatch = async (
    workspaceId: string,
    actorId: string,
    payload: SocialAssistanceDispatchCreateInput
) => {
    const [created] = await db
        .insert(socialAssistanceDispatches)
        .values({
            workspaceId,
            programId: payload.programId ?? null,
            documentNumber: payload.documentNumber,
            documentDate: payload.documentDate,
            title: payload.title,
            content: payload.content,
            status: payload.status ?? "PUBLISHED",
            createdBy: actorId,
            updatedBy: actorId
        })
        .returning();
    return created ?? null;
};

export const updateSocialAssistanceDispatch = async (
    id: string,
    workspaceId: string,
    actorId: string,
    payload: SocialAssistanceDispatchUpdateInput
) => {
    const [updated] = await db
        .update(socialAssistanceDispatches)
        .set({
            ...payload,
            updatedBy: actorId,
            updatedAt: new Date()
        })
        .where(and(eq(socialAssistanceDispatches.id, id), eq(socialAssistanceDispatches.workspaceId, workspaceId)))
        .returning();
    return updated ?? null;
};

export const deleteSocialAssistanceDispatch = async (id: string, workspaceId: string) => {
    const [deleted] = await db
        .delete(socialAssistanceDispatches)
        .where(and(eq(socialAssistanceDispatches.id, id), eq(socialAssistanceDispatches.workspaceId, workspaceId)))
        .returning();
    if (!deleted) return null;

    await db
        .update(files)
        .set({ deletedAt: new Date() })
        .where(
            and(
                eq(files.entityType, SOCIAL_ASSISTANCE_DISPATCH_FILE_ENTITY_TYPE),
                eq(files.entityId, id),
                isNull(files.deletedAt)
            )
        );

    return deleted;
};

export const listPublicSocialAssistanceDispatches = async (
    slug: string,
    query: Pick<SocialAssistanceDispatchListQuery, "programId" | "search"> = {}
): Promise<SocialAssistanceDispatchRecord[] | null> => {
    const portal =
        (await getPublicPortalBySlug(slug, "allocationsEnabled")) ??
        (await getPublicPortalBySlug(slug, "programsEnabled"));
    if (!portal) return null;

    return listSocialAssistanceDispatches(portal.workspaceId, {
        status: "PUBLISHED",
        programId: query.programId,
        search: query.search
    });
};

export const getPublicSocialAssistanceDispatchFile = async (
    slug: string,
    dispatchId: string,
    fileId: string
) => {
    const portal =
        (await getPublicPortalBySlug(slug, "allocationsEnabled")) ??
        (await getPublicPortalBySlug(slug, "programsEnabled"));
    if (!portal) return null;

    const [dispatch] = await db
        .select({ id: socialAssistanceDispatches.id })
        .from(socialAssistanceDispatches)
        .where(
            and(
                eq(socialAssistanceDispatches.id, dispatchId),
                eq(socialAssistanceDispatches.workspaceId, portal.workspaceId),
                eq(socialAssistanceDispatches.status, "PUBLISHED")
            )
        )
        .limit(1);
    if (!dispatch) return null;

    const [file] = await db
        .select({
            uuid: files.uuid,
            fileName: files.fileName,
            filePath: files.filePath,
            fileSize: files.fileSize,
            mimeType: files.mimeType
        })
        .from(files)
        .where(
            and(
                eq(files.uuid, fileId),
                eq(files.entityType, SOCIAL_ASSISTANCE_DISPATCH_FILE_ENTITY_TYPE),
                eq(files.entityId, dispatchId),
                isNull(files.deletedAt)
            )
        )
        .limit(1);
    return file ?? null;
};
