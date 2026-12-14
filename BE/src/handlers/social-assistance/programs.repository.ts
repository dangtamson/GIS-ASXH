import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/services/db/drizzle.ts";
import {
    files,
    socialAssistancePledges,
    socialAssistancePrograms,
    socialAssistanceProgramTargets
} from "@/schema.ts";
import { getPublicPortalBySlug } from "./requests.repository.ts";
import type {
    SocialAssistanceProgramCreateInput,
    SocialAssistanceProgramUpdateInput
} from "./programs.schemas.ts";

export const createSocialAssistanceProgram = async (
    workspaceId: string,
    actorId: string,
    payload: SocialAssistanceProgramCreateInput
) => {
    const [created] = await db
        .insert(socialAssistancePrograms)
        .values({ workspaceId, ...payload, createdBy: actorId, updatedBy: actorId })
        .returning();
    return created ?? null;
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
    const [targetRows, pledgeRows] = await Promise.all([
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
            .orderBy(desc(socialAssistancePledges.reviewedAt), desc(socialAssistancePledges.createdAt))
    ]);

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
        const confirmedPledgeAmount = linkedPledges.reduce((sum, item) => sum + (item.amount ?? 0), 0);
        return {
            ...program,
            targetCount: targetAgg.count,
            targetEstimatedBudget: targetAgg.estimatedBudget,
            confirmedPledgeCount: linkedPledges.length,
            confirmedPledgeAmount,
            totalRaisedAmount: confirmedPledgeAmount,
            linkedPledges
        };
    });
};

export const updateSocialAssistanceProgram = async (
    id: string,
    workspaceId: string,
    actorId: string,
    payload: SocialAssistanceProgramUpdateInput
) => {
    const [updated] = await db
        .update(socialAssistancePrograms)
        .set({ ...payload, updatedBy: actorId, updatedAt: new Date() })
        .where(and(eq(socialAssistancePrograms.id, id), eq(socialAssistancePrograms.workspaceId, workspaceId)))
        .returning();
    return updated ?? null;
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

    const [targetRows, pledgeRows] = await Promise.all([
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
            .orderBy(desc(socialAssistancePledges.reviewedAt), desc(socialAssistancePledges.createdAt))
    ]);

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
        return {
            ...program,
            targetCount: targetAgg.count,
            targetEstimatedBudget: targetAgg.estimatedBudget,
            targetRaisedAmount: 0,
            confirmedPledgeCount: pledgeAgg.count,
            confirmedPledgeAmount: pledgeAgg.amount,
            totalRaisedAmount: pledgeAgg.amount,
            confirmedPledges: pledgeAgg.items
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