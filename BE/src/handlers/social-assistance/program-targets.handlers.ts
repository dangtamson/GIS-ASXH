import { HttpErrors, HttpStatusCode } from "@/helpers/Http.ts";
import { asyncHandler } from "@/helpers/request.ts";
import { apiResponse } from "@/helpers/response.ts";
import { AUDIT_ACTIONS, createAuditLog, ENTITY_TYPES } from "@/services/auditLog.ts";
import type { Request, Response } from "express";
import {
    bulkImportProgramTargets,
    createProgramTarget,
    deleteProgramTarget,
    listProgramTargets,
    listProgramTargetTypes,
    listPublicProgramTargets,
    updateProgramTarget
} from "./program-targets.repository.ts";
import {
    programTargetBulkImportSchema,
    programTargetCreateSchema,
    programTargetIdParamSchema,
    programTargetListQuerySchema,
    programTargetUpdateSchema
} from "./program-targets.schemas.ts";

const sendError = (res: Response, error: ReturnType<typeof HttpErrors.Forbidden>): void => {
    const response = apiResponse.error(error);
    res.status(response.code).send(response);
};

export const listProgramTargetsAdmin = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.workspaceId?.trim();
    if (!workspaceId) {
        sendError(res, HttpErrors.Forbidden("Workspace access is required"));
        return;
    }

    const parsed = programTargetListQuerySchema.safeParse(req.query);
    if (!parsed.success) {
        sendError(res, HttpErrors.ValidationFailed("Target filter is invalid"));
        return;
    }

    const items = await listProgramTargets(workspaceId, parsed.data);
    const response = apiResponse.success(HttpStatusCode.OK, { items }, "Program targets retrieved");
    res.status(response.code).send(response);
});

export const listProgramTargetTypesAdmin = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.workspaceId?.trim();
    if (!workspaceId) {
        sendError(res, HttpErrors.Forbidden("Workspace access is required"));
        return;
    }

    const items = await listProgramTargetTypes(workspaceId);
    const response = apiResponse.success(HttpStatusCode.OK, { items }, "Program target types retrieved");
    res.status(response.code).send(response);
});

export const createProgramTargetAdmin = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.workspaceId?.trim();
    const actorId = req.accountId?.trim();
    if (!workspaceId || !actorId) {
        sendError(res, HttpErrors.Forbidden("Workspace access is required"));
        return;
    }

    const parsed = programTargetCreateSchema.safeParse(req.body);
    if (!parsed.success) {
        sendError(res, HttpErrors.ValidationFailed("Support target information is invalid"));
        return;
    }

    const item = await createProgramTarget(workspaceId, actorId, parsed.data);
    if (!item) {
        sendError(res, HttpErrors.NotFound("Social assistance program"));
        return;
    }

    await createAuditLog(
        {
            action: AUDIT_ACTIONS.SOCIAL_ASSISTANCE_PROGRAM_TARGET_CREATED,
            entityType: ENTITY_TYPES.SOCIAL_ASSISTANCE_PROGRAM_TARGET,
            entityId: item.id,
            actorId,
            workspaceId,
            details: { programId: item.programId, targetType: item.targetType, name: item.name }
        },
        req
    );

    const response = apiResponse.success(HttpStatusCode.CREATED, { item }, "Support target created");
    res.status(response.code).send(response);
});

export const updateProgramTargetAdmin = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.workspaceId?.trim();
    const actorId = req.accountId?.trim();
    if (!workspaceId || !actorId) {
        sendError(res, HttpErrors.Forbidden("Workspace access is required"));
        return;
    }

    const params = programTargetIdParamSchema.safeParse(req.params);
    if (!params.success) {
        sendError(res, HttpErrors.ValidationFailed("Target ID is invalid"));
        return;
    }

    const parsed = programTargetUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
        sendError(res, HttpErrors.ValidationFailed("Support target update is invalid"));
        return;
    }

    const item = await updateProgramTarget(params.data.id, workspaceId, actorId, parsed.data);
    if (!item) {
        sendError(res, HttpErrors.NotFound("Support target"));
        return;
    }

    await createAuditLog(
        {
            action: AUDIT_ACTIONS.SOCIAL_ASSISTANCE_PROGRAM_TARGET_UPDATED,
            entityType: ENTITY_TYPES.SOCIAL_ASSISTANCE_PROGRAM_TARGET,
            entityId: item.id,
            actorId,
            workspaceId,
            details: { updatedFields: Object.keys(parsed.data) }
        },
        req
    );

    const response = apiResponse.success(HttpStatusCode.OK, { item }, "Support target updated");
    res.status(response.code).send(response);
});

export const deleteProgramTargetAdmin = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.workspaceId?.trim();
    const actorId = req.accountId?.trim();
    if (!workspaceId || !actorId) {
        sendError(res, HttpErrors.Forbidden("Workspace access is required"));
        return;
    }

    const params = programTargetIdParamSchema.safeParse(req.params);
    if (!params.success) {
        sendError(res, HttpErrors.ValidationFailed("Target ID is invalid"));
        return;
    }

    const deleted = await deleteProgramTarget(params.data.id, workspaceId);
    if (!deleted) {
        sendError(res, HttpErrors.NotFound("Support target"));
        return;
    }

    await createAuditLog(
        {
            action: AUDIT_ACTIONS.SOCIAL_ASSISTANCE_PROGRAM_TARGET_DELETED,
            entityType: ENTITY_TYPES.SOCIAL_ASSISTANCE_PROGRAM_TARGET,
            entityId: deleted.id,
            actorId,
            workspaceId,
            details: { programId: deleted.programId, name: deleted.name }
        },
        req
    );

    const response = apiResponse.success(HttpStatusCode.OK, { deletedId: deleted.id }, "Support target deleted");
    res.status(response.code).send(response);
});

export const importProgramTargetsAdmin = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.workspaceId?.trim();
    const actorId = req.accountId?.trim();
    if (!workspaceId || !actorId) {
        sendError(res, HttpErrors.Forbidden("Workspace access is required"));
        return;
    }

    const parsed = programTargetBulkImportSchema.safeParse(req.body);
    if (!parsed.success) {
        sendError(res, HttpErrors.ValidationFailed("Import payload is invalid"));
        return;
    }

    const inserted = await bulkImportProgramTargets(workspaceId, actorId, parsed.data);
    if (!inserted) {
        sendError(res, HttpErrors.NotFound("Social assistance program"));
        return;
    }

    await createAuditLog(
        {
            action: AUDIT_ACTIONS.SOCIAL_ASSISTANCE_PROGRAM_TARGETS_IMPORTED,
            entityType: ENTITY_TYPES.SOCIAL_ASSISTANCE_PROGRAM_TARGET,
            entityId: parsed.data.programId,
            actorId,
            workspaceId,
            details: { programId: parsed.data.programId, importedCount: inserted.length }
        },
        req
    );

    const response = apiResponse.success(
        HttpStatusCode.CREATED,
        { importedCount: inserted.length, items: inserted },
        "Support targets imported"
    );
    res.status(response.code).send(response);
});

export const listPublicProgramTargetsHandler = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const slug = String(req.params.slug ?? "").trim();
    if (!slug) {
        sendError(res, HttpErrors.NotFound("Social assistance portal"));
        return;
    }

    const parsed = programTargetListQuerySchema.safeParse(req.query);
    if (!parsed.success) {
        sendError(res, HttpErrors.ValidationFailed("Target query is invalid"));
        return;
    }

    const result = await listPublicProgramTargets(slug, parsed.data);
    if (!result) {
        sendError(res, HttpErrors.NotFound("Social assistance portal"));
        return;
    }

    const response = apiResponse.success(HttpStatusCode.OK, result, "Public program targets retrieved");
    res.status(response.code).send(response);
});
