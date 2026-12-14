import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/services/db/drizzle.ts";
import { getSupabaseAdmin } from "@/services/supabase.ts";
import {
    files,
    socialAssistanceProgramNews,
    socialAssistancePrograms
} from "@/schema.ts";
import { getPublicPortalBySlug } from "./requests.repository.ts";
import {
    SOCIAL_ASSISTANCE_PROGRAM_NEWS_FILE_ENTITY_TYPE,
    type ProgramNewsCreateInput,
    type ProgramNewsListQuery,
    type ProgramNewsUpdateInput
} from "./program-news.schemas.ts";

export type ProgramNewsPhoto = {
    uuid: string;
    fileName: string;
    fileSize: number | null;
    mimeType: string | null;
    previewUrl: string | null;
    createdAt: Date | null;
};

export type ProgramNewsRecord = {
    id: string;
    workspaceId: string;
    programId: string;
    programTitle: string | null;
    programCategory: string | null;
    programStatus: string | null;
    title: string;
    summary: string | null;
    content: string;
    publishedDate: string;
    locationText: string | null;
    status: string;
    isPinned: boolean;
    coverImageUrl: string | null;
    photos: ProgramNewsPhoto[];
    createdAt: Date | null;
    updatedAt: Date | null;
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

const attachPhotosToNews = async (
    rows: Array<{
        id: string;
        workspaceId: string;
        programId: string;
        programTitle: string | null;
        programCategory: string | null;
        programStatus: string | null;
        title: string;
        summary: string | null;
        content: string;
        publishedDate: string;
        locationText: string | null;
        status: string;
        isPinned: boolean;
        createdAt: Date | null;
        updatedAt: Date | null;
    }>
): Promise<ProgramNewsRecord[]> => {
    if (rows.length === 0) return [];
    const newsIds = rows.map((row) => row.id);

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
                eq(files.entityType, SOCIAL_ASSISTANCE_PROGRAM_NEWS_FILE_ENTITY_TYPE),
                inArray(files.entityId, newsIds),
                isNull(files.deletedAt)
            )
        )
        .orderBy(desc(files.createdAt));

    const signedUrls = await Promise.all(attachedFiles.map((file) => signFilePreviewUrl(file.filePath)));

    const photoMap = new Map<string, ProgramNewsPhoto[]>();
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
        const coverImageUrl = photos.find((p) => Boolean(p.previewUrl))?.previewUrl ?? null;
        return {
            ...row,
            coverImageUrl,
            photos
        };
    });
};

const selectNewsBase = () =>
    db
        .select({
            id: socialAssistanceProgramNews.id,
            workspaceId: socialAssistanceProgramNews.workspaceId,
            programId: socialAssistanceProgramNews.programId,
            programTitle: socialAssistancePrograms.title,
            programCategory: socialAssistancePrograms.category,
            programStatus: socialAssistancePrograms.status,
            title: socialAssistanceProgramNews.title,
            summary: socialAssistanceProgramNews.summary,
            content: socialAssistanceProgramNews.content,
            publishedDate: socialAssistanceProgramNews.publishedDate,
            locationText: socialAssistanceProgramNews.locationText,
            status: socialAssistanceProgramNews.status,
            isPinned: socialAssistanceProgramNews.isPinned,
            createdAt: socialAssistanceProgramNews.createdAt,
            updatedAt: socialAssistanceProgramNews.updatedAt
        })
        .from(socialAssistanceProgramNews)
        .leftJoin(
            socialAssistancePrograms,
            and(
                eq(socialAssistancePrograms.id, socialAssistanceProgramNews.programId),
                eq(socialAssistancePrograms.workspaceId, socialAssistanceProgramNews.workspaceId)
            )
        );

const matchesSearch = (row: ProgramNewsRecord, search?: string): boolean => {
    const keyword = search?.trim().toLocaleLowerCase("vi");
    if (!keyword) return true;
    return `${row.title} ${row.summary ?? ""} ${row.content} ${row.locationText ?? ""} ${row.programTitle ?? ""}`
        .toLocaleLowerCase("vi")
        .includes(keyword);
};

export const listProgramNews = async (
    workspaceId: string,
    filters: ProgramNewsListQuery = {}
): Promise<ProgramNewsRecord[]> => {
    const conditions = [eq(socialAssistanceProgramNews.workspaceId, workspaceId)];
    if (filters.programId) {
        conditions.push(eq(socialAssistanceProgramNews.programId, filters.programId));
    }
    if (filters.status) {
        conditions.push(eq(socialAssistanceProgramNews.status, filters.status));
    }

    const rows = await selectNewsBase()
        .where(and(...conditions))
        .orderBy(
            desc(socialAssistanceProgramNews.isPinned),
            desc(socialAssistanceProgramNews.publishedDate),
            desc(socialAssistanceProgramNews.createdAt)
        );

    const enriched = await attachPhotosToNews(rows);
    return enriched.filter((row) => matchesSearch(row, filters.search));
};

export const createProgramNews = async (
    workspaceId: string,
    actorId: string,
    payload: ProgramNewsCreateInput
): Promise<ProgramNewsRecord | null> => {
    const [program] = await db
        .select({ id: socialAssistancePrograms.id })
        .from(socialAssistancePrograms)
        .where(
            and(
                eq(socialAssistancePrograms.id, payload.programId),
                eq(socialAssistancePrograms.workspaceId, workspaceId)
            )
        )
        .limit(1);

    if (!program) return null;

    const [created] = await db
        .insert(socialAssistanceProgramNews)
        .values({
            workspaceId,
            programId: payload.programId,
            title: payload.title,
            summary: payload.summary ?? null,
            content: payload.content,
            publishedDate: payload.publishedDate,
            locationText: payload.locationText ?? null,
            status: payload.status,
            isPinned: payload.isPinned,
            createdBy: actorId,
            updatedBy: actorId
        })
        .returning({ id: socialAssistanceProgramNews.id });

    if (!created) return null;

    const rows = await selectNewsBase()
        .where(
            and(
                eq(socialAssistanceProgramNews.id, created.id),
                eq(socialAssistanceProgramNews.workspaceId, workspaceId)
            )
        )
        .limit(1);

    const [item] = await attachPhotosToNews(rows);
    return item ?? null;
};

export const updateProgramNews = async (
    id: string,
    workspaceId: string,
    actorId: string,
    payload: ProgramNewsUpdateInput
): Promise<ProgramNewsRecord | null> => {
    if (payload.programId) {
        const [program] = await db
            .select({ id: socialAssistancePrograms.id })
            .from(socialAssistancePrograms)
            .where(
                and(
                    eq(socialAssistancePrograms.id, payload.programId),
                    eq(socialAssistancePrograms.workspaceId, workspaceId)
                )
            )
            .limit(1);
        if (!program) return null;
    }

    const [updated] = await db
        .update(socialAssistanceProgramNews)
        .set({
            ...(payload.programId !== undefined ? { programId: payload.programId } : {}),
            ...(payload.title !== undefined ? { title: payload.title } : {}),
            ...(payload.summary !== undefined ? { summary: payload.summary ?? null } : {}),
            ...(payload.content !== undefined ? { content: payload.content } : {}),
            ...(payload.publishedDate !== undefined ? { publishedDate: payload.publishedDate } : {}),
            ...(payload.locationText !== undefined ? { locationText: payload.locationText ?? null } : {}),
            ...(payload.status !== undefined ? { status: payload.status } : {}),
            ...(payload.isPinned !== undefined ? { isPinned: payload.isPinned } : {}),
            updatedBy: actorId,
            updatedAt: new Date()
        })
        .where(
            and(
                eq(socialAssistanceProgramNews.id, id),
                eq(socialAssistanceProgramNews.workspaceId, workspaceId)
            )
        )
        .returning({ id: socialAssistanceProgramNews.id });

    if (!updated) return null;

    const rows = await selectNewsBase()
        .where(
            and(
                eq(socialAssistanceProgramNews.id, updated.id),
                eq(socialAssistanceProgramNews.workspaceId, workspaceId)
            )
        )
        .limit(1);

    const [item] = await attachPhotosToNews(rows);
    return item ?? null;
};

export const deleteProgramNews = async (id: string, workspaceId: string) => {
    const [deleted] = await db
        .delete(socialAssistanceProgramNews)
        .where(
            and(
                eq(socialAssistanceProgramNews.id, id),
                eq(socialAssistanceProgramNews.workspaceId, workspaceId)
            )
        )
        .returning({
            id: socialAssistanceProgramNews.id,
            programId: socialAssistanceProgramNews.programId,
            title: socialAssistanceProgramNews.title
        });

    if (!deleted) return null;

    await db
        .update(files)
        .set({ deletedAt: new Date() })
        .where(
            and(
                eq(files.entityType, SOCIAL_ASSISTANCE_PROGRAM_NEWS_FILE_ENTITY_TYPE),
                eq(files.entityId, id),
                isNull(files.deletedAt)
            )
        );

    return deleted;
};

export const listPublicProgramNews = async (
    slug: string,
    filters: Pick<ProgramNewsListQuery, "programId" | "search"> = {}
): Promise<ProgramNewsRecord[] | null> => {
    const portal = await getPublicPortalBySlug(slug, "programsEnabled");
    if (!portal) return null;

    const conditions = [
        eq(socialAssistanceProgramNews.workspaceId, portal.workspaceId),
        eq(socialAssistanceProgramNews.status, "PUBLISHED"),
        eq(socialAssistancePrograms.status, "PUBLISHED")
    ];
    if (filters.programId) {
        conditions.push(eq(socialAssistanceProgramNews.programId, filters.programId));
    }

    const rows = await selectNewsBase()
        .where(and(...conditions))
        .orderBy(
            desc(socialAssistanceProgramNews.isPinned),
            desc(socialAssistanceProgramNews.publishedDate),
            desc(socialAssistanceProgramNews.createdAt)
        );

    const enriched = await attachPhotosToNews(rows);
    return enriched.filter((row) => matchesSearch(row, filters.search));
};
