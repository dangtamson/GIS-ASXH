import { HttpErrors, HttpStatusCode } from "@/helpers/Http.ts";
import { asyncHandler } from "@/helpers/request.ts";
import { apiResponse } from "@/helpers/response.ts";
import { AUDIT_ACTIONS, createAuditLog, ENTITY_TYPES } from "@/services/auditLog.ts";
import type { Request, Response } from "express";
import {
    createProgramNews,
    deleteProgramNews,
    listProgramNews,
    listPublicProgramNews,
    updateProgramNews
} from "./program-news.repository.ts";
import {
    programNewsCreateSchema,
    programNewsIdParamSchema,
    programNewsListQuerySchema,
    programNewsUpdateSchema
} from "./program-news.schemas.ts";

const sendError = (res: Response, error: ReturnType<typeof HttpErrors.Forbidden>): void => {
    const response = apiResponse.error(error);
    res.status(response.code).send(response);
};

export const listProgramNewsAdmin = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.workspaceId?.trim();
    if (!workspaceId) {
        sendError(res, HttpErrors.Forbidden("Workspace access is required"));
        return;
    }

    const parsed = programNewsListQuerySchema.safeParse(req.query);
    if (!parsed.success) {
        sendError(res, HttpErrors.ValidationFailed("News filter is invalid"));
        return;
    }

    const items = await listProgramNews(workspaceId, parsed.data);
    const response = apiResponse.success(HttpStatusCode.OK, { items }, "Program news retrieved");
    res.status(response.code).send(response);
});

export const createProgramNewsAdmin = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.workspaceId?.trim();
    const actorId = req.accountId?.trim();
    if (!workspaceId || !actorId) {
        sendError(res, HttpErrors.Forbidden("Workspace access is required"));
        return;
    }

    const parsed = programNewsCreateSchema.safeParse(req.body);
    if (!parsed.success) {
        sendError(res, HttpErrors.ValidationFailed("Program news information is invalid"));
        return;
    }

    const item = await createProgramNews(workspaceId, actorId, parsed.data);
    if (!item) {
        sendError(res, HttpErrors.NotFound("Social assistance program"));
        return;
    }

    await createAuditLog(
        {
            action: AUDIT_ACTIONS.SOCIAL_ASSISTANCE_PROGRAM_NEWS_CREATED,
            entityType: ENTITY_TYPES.SOCIAL_ASSISTANCE_PROGRAM_NEWS,
            entityId: item.id,
            actorId,
            workspaceId,
            details: { programId: item.programId, title: item.title, status: item.status }
        },
        req
    );

    const response = apiResponse.success(HttpStatusCode.CREATED, { item }, "Program news created");
    res.status(response.code).send(response);
});

export const updateProgramNewsAdmin = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.workspaceId?.trim();
    const actorId = req.accountId?.trim();
    if (!workspaceId || !actorId) {
        sendError(res, HttpErrors.Forbidden("Workspace access is required"));
        return;
    }

    const params = programNewsIdParamSchema.safeParse(req.params);
    if (!params.success) {
        sendError(res, HttpErrors.ValidationFailed("News ID is invalid"));
        return;
    }

    const parsed = programNewsUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
        sendError(res, HttpErrors.ValidationFailed("Program news update is invalid"));
        return;
    }

    const item = await updateProgramNews(params.data.id, workspaceId, actorId, parsed.data);
    if (!item) {
        sendError(res, HttpErrors.NotFound("Program news"));
        return;
    }

    await createAuditLog(
        {
            action: AUDIT_ACTIONS.SOCIAL_ASSISTANCE_PROGRAM_NEWS_UPDATED,
            entityType: ENTITY_TYPES.SOCIAL_ASSISTANCE_PROGRAM_NEWS,
            entityId: item.id,
            actorId,
            workspaceId,
            details: { updatedFields: Object.keys(parsed.data) }
        },
        req
    );

    const response = apiResponse.success(HttpStatusCode.OK, { item }, "Program news updated");
    res.status(response.code).send(response);
});

export const deleteProgramNewsAdmin = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.workspaceId?.trim();
    const actorId = req.accountId?.trim();
    if (!workspaceId || !actorId) {
        sendError(res, HttpErrors.Forbidden("Workspace access is required"));
        return;
    }

    const params = programNewsIdParamSchema.safeParse(req.params);
    if (!params.success) {
        sendError(res, HttpErrors.ValidationFailed("News ID is invalid"));
        return;
    }

    const deleted = await deleteProgramNews(params.data.id, workspaceId);
    if (!deleted) {
        sendError(res, HttpErrors.NotFound("Program news"));
        return;
    }

    await createAuditLog(
        {
            action: AUDIT_ACTIONS.SOCIAL_ASSISTANCE_PROGRAM_NEWS_DELETED,
            entityType: ENTITY_TYPES.SOCIAL_ASSISTANCE_PROGRAM_NEWS,
            entityId: deleted.id,
            actorId,
            workspaceId,
            details: { programId: deleted.programId, title: deleted.title }
        },
        req
    );

    const response = apiResponse.success(HttpStatusCode.OK, { deleted }, "Program news deleted");
    res.status(response.code).send(response);
});

export const listPublicProgramNewsHandler = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const slug = req.params.slug?.trim();
    if (!slug) {
        sendError(res, HttpErrors.ValidationFailed("Portal slug is required"));
        return;
    }

    const parsed = programNewsListQuerySchema.pick({ programId: true, search: true }).safeParse(req.query);
    if (!parsed.success) {
        sendError(res, HttpErrors.ValidationFailed("News filter is invalid"));
        return;
    }

    const items = await listPublicProgramNews(slug, parsed.data);
    if (!items) {
        sendError(res, HttpErrors.NotFound("Public social assistance portal"));
        return;
    }

    const response = apiResponse.success(HttpStatusCode.OK, { items }, "Public program news retrieved");
    res.status(response.code).send(response);
});
