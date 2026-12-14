import { and, asc, desc, eq, inArray, isNull, notInArray } from "drizzle-orm";
import { db } from "@/services/db/drizzle.ts";
import {
    files,
    socialAssistanceDispatches,
    socialAssistancePledges,
    socialAssistanceProgramNews,
    socialAssistancePrograms,
    socialAssistanceProgramTargets
} from "@/schema.ts";
import { SOCIAL_ASSISTANCE_DISPATCH_FILE_ENTITY_TYPE } from "./dispatches.schemas.ts";
import { getPublicPortalBySlug } from "./requests.repository.ts";
import type {
    SocialAssistanceProgramCreateInput,
    SocialAssistanceProgramUpdateInput
} from "./programs.schemas.ts";

const syncProgramLinkedDispatches = async (
    workspaceId: string,
    programId: string,
    actorId: string,
    dispatchIds: string[]
): Promise<void> => {
    const uniqueIds = [...new Set(dispatchIds)];

    if (uniqueIds.length === 0) {
        await db
            .update(socialAssistanceDispatches)
            .set({ programId: null, updatedBy: actorId, updatedAt: new Date() })
            .where(
                and(
                    eq(socialAssistanceDispatches.workspaceId, workspaceId),
                    eq(socialAssistanceDispatches.programId, programId)
                )
            );
        return;
    }

    await db
        .update(socialAssistanceDispatches)
        .set({ programId: null, updatedBy: actorId, updatedAt: new Date() })
        .where(
            and(
                eq(socialAssistanceDispatches.workspaceId, workspaceId),
                eq(socialAssistanceDispatches.programId, programId),
                notInArray(socialAssistanceDispatches.id, uniqueIds)
            )
        );

    await db
        .update(socialAssistanceDispatches)
        .set({ programId, updatedBy: actorId, updatedAt: new Date() })
        .where(
            and(
                eq(socialAssistanceDispatches.workspaceId, workspaceId),
                inArray(socialAssistanceDispatches.id, uniqueIds)
            )
        );
};

type LinkedDispatchSummary = {
    id: string;
    programId: string | null;
    programTitle: string | null;
    documentNumber: string;
    documentDate: string;
    title: string;
    content: string;
    status: string;
    createdAt: Date | null;
    updatedAt: Date | null;
    files: Array<{
        uuid: string;
        fileName: string;
        fileSize: number | null;
        mimeType: string | null;
        createdAt: Date | null;
    }>;
};

const loadLinkedDispatchesByProgram = async (
    workspaceId: string,
    programIds: string[],
    publishedOnly: boolean
): Promise<Map<string, LinkedDispatchSummary[]>> => {
    const map = new Map<string, LinkedDispatchSummary[]>();
    if (programIds.length === 0) return map;

    const conditions = [
        eq(socialAssistanceDispatches.workspaceId, workspaceId),
        inArray(socialAssistanceDispatches.programId, programIds)
    ];
    if (publishedOnly) {
        conditions.push(eq(socialAssistanceDispatches.status, "PUBLISHED"));
    }

    const dispatchRows = await db
        .select({
            id: socialAssistanceDispatches.id,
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
                eq(socialAssistancePrograms.id, socialAssistanceDispatches.programId),
                eq(socialAssistancePrograms.workspaceId, socialAssistanceDispatches.workspaceId)
            )
        )
        .where(and(...conditions))
        .orderBy(desc(socialAssistanceDispatches.documentDate), desc(socialAssistanceDispatches.createdAt));

    if (dispatchRows.length === 0) return map;

    const dispatchIds = dispatchRows.map((row) => row.id);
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

    const filesByDispatch = new Map<string, LinkedDispatchSummary["files"]>();
    for (const file of attachedFiles) {
        if (!file.entityId) continue;
        const list = filesByDispatch.get(file.entityId) ?? [];
        list.push({
            uuid: file.uuid,
            fileName: file.fileName,
            fileSize: file.fileSize,
            mimeType: file.mimeType,
            createdAt: file.createdAt
        });
        filesByDispatch.set(file.entityId, list);
    }

    for (const row of dispatchRows) {
        if (!row.programId) continue;
        const list = map.get(row.programId) ?? [];
        list.push({
            ...row,
            files: filesByDispatch.get(row.id) ?? []
        });
        map.set(row.programId, list);
    }

    return map;
};

export const createSocialAssistanceProgram = async (
    workspaceId: string,
    actorId: string,
    payload: SocialAssistanceProgramCreateInput
) => {
    const { linkedDispatchIds, ...programFields } = payload;
    const [created] = await db
        .insert(socialAssistancePrograms)
        .values({ workspaceId, ...programFields, createdBy: actorId, updatedBy: actorId })
        .returning();
    if (!created) return null;

    if (linkedDispatchIds !== undefined) {
        await syncProgramLinkedDispatches(workspaceId, created.id, actorId, linkedDispatchIds);
    }

    const linkedMap = await loadLinkedDispatchesByProgram(workspaceId, [created.id], false);
    const linkedDispatches = linkedMap.get(created.id) ?? [];
    return {
        ...created,
        linkedDispatchIds: linkedDispatches.map((d) => d.id),
        linkedDispatches
    };
};

export const listSocialAssistancePrograms = async (workspaceId: string, status?: string) => {
    const programs = await db
        .select()
        .from(socialAssistancePrograms)
        .where(
            status
                ? and(eq(socialAssistancePrograms.workspaceId, workspaceId), eq(socialAssistancePrograms.status, status))
                : eq(socialAssistancePrograms.workspaceId, workspaceId)
        )
        .orderBy(desc(socialAssistancePrograms.isFeatured), asc(socialAssistancePrograms.startDate));

    if (programs.length === 0) return [];

    const programIds = programs.map((p) => p.id);
    const [targetRows, pledgeRows, linkedDispatchesByProgram, newsRows] = await Promise.all([
        db
            .select({
                programId: socialAssistanceProgramTargets.programId,
                estimatedBudget: socialAssistanceProgramTargets.estimatedBudget
            })
            .from(socialAssistanceProgramTargets)
            .where(
                and(
                    eq(socialAssistanceProgramTargets.workspaceId, workspaceId),
                    inArray(socialAssistanceProgramTargets.programId, programIds)
                )
            ),
        db
            .select({
                id: socialAssistancePledges.id,
                programId: socialAssistancePledges.programId,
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
                    inArray(socialAssistancePledges.programId, programIds),
                    inArray(socialAssistancePledges.status, ["RECEIVED", "RECONCILED"])
                )
            )
            .orderBy(desc(socialAssistancePledges.reviewedAt), desc(socialAssistancePledges.createdAt)),
        loadLinkedDispatchesByProgram(workspaceId, programIds, false),
        db
            .select({ programId: socialAssistanceProgramNews.programId })
            .from(socialAssistanceProgramNews)
            .where(
                and(
                    eq(socialAssistanceProgramNews.workspaceId, workspaceId),
                    inArray(socialAssistanceProgramNews.programId, programIds)
                )
            )
    ]);

    const newsCountByProgram = new Map<string, number>();
    for (const row of newsRows) {
        newsCountByProgram.set(row.programId, (newsCountByProgram.get(row.programId) ?? 0) + 1);
    }

    const targetsByProgram = new Map<string, { count: number; estimatedBudget: number }>();
    for (const row of targetRows) {
        const current = targetsByProgram.get(row.programId) ?? { count: 0, estimatedBudget: 0 };
        current.count += 1;
        current.estimatedBudget += toSafeMoney(row.estimatedBudget);
        targetsByProgram.set(row.programId, current);
    }

    const pledgesByProgram = new Map<
        string,
        Array<{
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
        }>
    >();
    for (const row of pledgeRows) {
        if (!row.programId) continue;
        const list = pledgesByProgram.get(row.programId) ?? [];
        list.push({
            id: row.id,
            donorType: row.donorType,
            donorName: row.donorName,
            contactPhone: row.contactPhone,
            pledgeType: row.pledgeType,
            amount: row.pledgeType === "CASH" ? toSafeMoney(row.receivedAmount ?? row.pledgedAmount) : null,
            itemDescription: row.pledgeType === "IN_KIND" ? (row.receivedDescription || row.itemDescription || null) : null,
            donorNote: row.donorNote ?? null,
            status: row.status,
            receivedAt: row.reviewedAt ?? row.createdAt ?? null
        });
        pledgesByProgram.set(row.programId, list);
    }

    return programs.map((program) => {
        const targetAgg = targetsByProgram.get(program.id) ?? { count: 0, estimatedBudget: 0 };
        const linkedPledges = pledgesByProgram.get(program.id) ?? [];
        const linkedDispatches = linkedDispatchesByProgram.get(program.id) ?? [];
        const confirmedPledgeAmount = linkedPledges.reduce((sum, item) => sum + (item.amount ?? 0), 0);
        return {
            ...program,
            targetCount: targetAgg.count,
            targetEstimatedBudget: targetAgg.estimatedBudget,
            confirmedPledgeCount: linkedPledges.length,
            confirmedPledgeAmount,
            totalRaisedAmount: confirmedPledgeAmount,
            linkedPledges,
            linkedDispatchIds: linkedDispatches.map((d) => d.id),
            linkedDispatches,
            newsCount: newsCountByProgram.get(program.id) ?? 0
        };
    });
};

export const updateSocialAssistanceProgram = async (
    id: string,
    workspaceId: string,
    actorId: string,
    payload: SocialAssistanceProgramUpdateInput
) => {
    const { linkedDispatchIds, ...programFields } = payload;

    const [updated] =
        Object.keys(programFields).length > 0
            ? await db
                  .update(socialAssistancePrograms)
                  .set({ ...programFields, updatedBy: actorId, updatedAt: new Date() })
                  .where(and(eq(socialAssistancePrograms.id, id), eq(socialAssistancePrograms.workspaceId, workspaceId)))
                  .returning()
            : await db
                  .select()
                  .from(socialAssistancePrograms)
                  .where(and(eq(socialAssistancePrograms.id, id), eq(socialAssistancePrograms.workspaceId, workspaceId)))
                  .limit(1);

    if (!updated) return null;

    if (linkedDispatchIds !== undefined) {
        await syncProgramLinkedDispatches(workspaceId, id, actorId, linkedDispatchIds);
    }

    const linkedMap = await loadLinkedDispatchesByProgram(workspaceId, [id], false);
    const linkedDispatches = linkedMap.get(id) ?? [];
    return {
        ...updated,
        linkedDispatchIds: linkedDispatches.map((d) => d.id),
        linkedDispatches
    };
};

const toSafeMoney = (value: unknown): number => {
    const num = Number(value);
    return Number.isFinite(num) && num > 0 ? num : 0;
};

export const listPublicSocialAssistancePrograms = async (slug: string) => {
    const portal = await getPublicPortalBySlug(slug, "programsEnabled");
    if (!portal) return null;

    const programs = await db
        .select({
            id: socialAssistancePrograms.id,
            title: socialAssistancePrograms.title,
            publicDescription: socialAssistancePrograms.publicDescription,
            category: socialAssistancePrograms.category,
            eligibilitySummary: socialAssistancePrograms.eligibilitySummary,
            startDate: socialAssistancePrograms.startDate,
            endDate: socialAssistancePrograms.endDate,
            status: socialAssistancePrograms.status,
            isFeatured: socialAssistancePrograms.isFeatured
        })
        .from(socialAssistancePrograms)
        .where(and(eq(socialAssistancePrograms.workspaceId, portal.workspaceId), eq(socialAssistancePrograms.status, "PUBLISHED")))
        .orderBy(desc(socialAssistancePrograms.isFeatured), asc(socialAssistancePrograms.startDate));

    if (programs.length === 0) return [];

    const programIds = programs.map((p) => p.id);

    const [targetRows, pledgeRows, linkedDispatchesByProgram, newsRows] = await Promise.all([
        db
            .select({
                programId: socialAssistanceProgramTargets.programId,
                estimatedBudget: socialAssistanceProgramTargets.estimatedBudget
            })
            .from(socialAssistanceProgramTargets)
            .where(
                and(
                    eq(socialAssistanceProgramTargets.workspaceId, portal.workspaceId),
                    inArray(socialAssistanceProgramTargets.programId, programIds)
                )
            ),
        db
            .select({
                id: socialAssistancePledges.id,
                programId: socialAssistancePledges.programId,
                donorType: socialAssistancePledges.donorType,
                donorName: socialAssistancePledges.donorName,
                pledgeType: socialAssistancePledges.pledgeType,
                pledgedAmount: socialAssistancePledges.pledgedAmount,
                receivedAmount: socialAssistancePledges.receivedAmount,
                itemDescription: socialAssistancePledges.itemDescription,
                receivedDescription: socialAssistancePledges.receivedDescription,
                status: socialAssistancePledges.status,
                reviewedAt: socialAssistancePledges.reviewedAt,
                createdAt: socialAssistancePledges.createdAt
            })
            .from(socialAssistancePledges)
            .where(
                and(
                    eq(socialAssistancePledges.workspaceId, portal.workspaceId),
                    inArray(socialAssistancePledges.programId, programIds),
                    inArray(socialAssistancePledges.status, ["RECEIVED", "RECONCILED"])
                )
            )
            .orderBy(desc(socialAssistancePledges.reviewedAt), desc(socialAssistancePledges.createdAt)),
        loadLinkedDispatchesByProgram(portal.workspaceId, programIds, true),
        db
            .select({ programId: socialAssistanceProgramNews.programId })
            .from(socialAssistanceProgramNews)
            .where(
                and(
                    eq(socialAssistanceProgramNews.workspaceId, portal.workspaceId),
                    inArray(socialAssistanceProgramNews.programId, programIds),
                    eq(socialAssistanceProgramNews.status, "PUBLISHED")
                )
            )
    ]);

    const newsCountByProgram = new Map<string, number>();
    for (const row of newsRows) {
        newsCountByProgram.set(row.programId, (newsCountByProgram.get(row.programId) ?? 0) + 1);
    }

    const targetsByProgram = new Map<string, { count: number; estimatedBudget: number }>();
    for (const row of targetRows) {
        const current = targetsByProgram.get(row.programId) ?? { count: 0, estimatedBudget: 0 };
        current.count += 1;
        current.estimatedBudget += toSafeMoney(row.estimatedBudget);
        targetsByProgram.set(row.programId, current);
    }

    const pledgesByProgram = new Map<
        string,
        {
            count: number;
            amount: number;
            items: Array<{
                id: string;
                donorType: string;
                donorName: string;
                pledgeType: string;
                amount: number | null;
                itemDescription: string | null;
                status: string;
                receivedAt: Date | null;
            }>;
        }
    >();
    for (const row of pledgeRows) {
        if (!row.programId) continue;
        const current = pledgesByProgram.get(row.programId) ?? { count: 0, amount: 0, items: [] };
        const cashAmount = row.pledgeType === "CASH" ? toSafeMoney(row.receivedAmount ?? row.pledgedAmount) : null;
        current.count += 1;
        if (cashAmount !== null) current.amount += cashAmount;
        current.items.push({
            id: row.id,
            donorType: row.donorType,
            donorName: row.donorName,
            pledgeType: row.pledgeType,
            amount: cashAmount,
            itemDescription: row.pledgeType === "IN_KIND" ? (row.receivedDescription || row.itemDescription || null) : null,
            status: row.status,
            receivedAt: row.reviewedAt ?? row.createdAt ?? null
        });
        pledgesByProgram.set(row.programId, current);
    }

    return programs.map((program) => {
        const targetAgg = targetsByProgram.get(program.id) ?? { count: 0, estimatedBudget: 0 };
        const pledgeAgg = pledgesByProgram.get(program.id) ?? { count: 0, amount: 0, items: [] };
        const linkedDispatches = linkedDispatchesByProgram.get(program.id) ?? [];
        return {
            ...program,
            targetCount: targetAgg.count,
            targetEstimatedBudget: targetAgg.estimatedBudget,
            targetRaisedAmount: 0,
            confirmedPledgeCount: pledgeAgg.count,
            confirmedPledgeAmount: pledgeAgg.amount,
            totalRaisedAmount: pledgeAgg.amount,
            confirmedPledges: pledgeAgg.items,
            linkedDispatchIds: linkedDispatches.map((d) => d.id),
            linkedDispatches,
            newsCount: newsCountByProgram.get(program.id) ?? 0
        };
    });
};

export const SOCIAL_ASSISTANCE_PROGRAM_FILE_ENTITY_TYPE = "social_assistance_program";

export const listPublicSocialAssistanceProgramDocuments = async (slug: string, programId: string) => {
    const portal = await getPublicPortalBySlug(slug, "programsEnabled");
    if (!portal) return null;

    const [program] = await db
        .select({ id: socialAssistancePrograms.id })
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

    return db
        .select({
            uuid: files.uuid,
            fileName: files.fileName,
            fileSize: files.fileSize,
            mimeType: files.mimeType,
            createdAt: files.createdAt
        })
        .from(files)
        .where(
            and(
                eq(files.entityType, SOCIAL_ASSISTANCE_PROGRAM_FILE_ENTITY_TYPE),
                eq(files.entityId, programId),
                isNull(files.deletedAt)
            )
        )
        .orderBy(desc(files.createdAt));
};

export const getPublicSocialAssistanceProgramDocument = async (slug: string, programId: string, fileId: string) => {
    const portal = await getPublicPortalBySlug(slug, "programsEnabled");
    if (!portal) return null;

    const [program] = await db
        .select({ id: socialAssistancePrograms.id })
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

    const [item] = await db
        .select()
        .from(files)
        .where(
            and(
                eq(files.uuid, fileId),
                eq(files.entityType, SOCIAL_ASSISTANCE_PROGRAM_FILE_ENTITY_TYPE),
                eq(files.entityId, programId),
                isNull(files.deletedAt)
            )
        )
        .limit(1);

    return item ?? null;
};