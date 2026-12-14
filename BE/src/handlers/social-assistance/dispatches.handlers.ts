import { HttpErrors, HttpStatusCode } from "@/helpers/Http.ts";
import { asyncHandler } from "@/helpers/request.ts";
import { apiResponse } from "@/helpers/response.ts";
import { AUDIT_ACTIONS, createAuditLog, ENTITY_TYPES } from "@/services/auditLog.ts";
import { getSupabaseAdmin } from "@/services/supabase.ts";
import type { Request, Response } from "express";
import { z } from "zod";
import {
    createSocialAssistanceDispatch,
    deleteSocialAssistanceDispatch,
    getPublicSocialAssistanceDispatchFile,
    listPublicSocialAssistanceDispatches,
    listSocialAssistanceDispatches,
    updateSocialAssistanceDispatch
} from "./dispatches.repository.ts";
import {
    socialAssistanceDispatchCreateSchema,
    socialAssistanceDispatchIdParamSchema,
    socialAssistanceDispatchListQuerySchema,
    socialAssistanceDispatchUpdateSchema
} from "./dispatches.schemas.ts";

const sendError = (res: Response, error: ReturnType<typeof HttpErrors.Forbidden>): void => {
    const response = apiResponse.error(error);
    res.status(response.code).send(response);
};

export const listSocialAssistanceDispatchesAdmin = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.workspaceId?.trim();
    if (!workspaceId) {
        sendError(res, HttpErrors.Forbidden("Workspace access is required"));
        return;
    }

    const parsed = socialAssistanceDispatchListQuerySchema.safeParse(req.query);
    if (!parsed.success) {
        sendError(res, HttpErrors.ValidationFailed("Dispatch filter is invalid"));
        return;
    }

    const items = await listSocialAssistanceDispatches(workspaceId, parsed.data);
    const response = apiResponse.success(HttpStatusCode.OK, { items }, "Social assistance dispatches retrieved");
    res.status(response.code).send(response);
});

export const createSocialAssistanceDispatchAdmin = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.workspaceId?.trim();
    const actorId = req.accountId?.trim();
    if (!workspaceId || !actorId) {
        sendError(res, HttpErrors.Forbidden("Workspace access is required"));
        return;
    }

    const parsed = socialAssistanceDispatchCreateSchema.safeParse(req.body);
    if (!parsed.success) {
        sendError(res, HttpErrors.ValidationFailed("Dispatch information is invalid"));
        return;
    }

    const item = await createSocialAssistanceDispatch(workspaceId, actorId, parsed.data);
    if (!item) {
        sendError(res, HttpErrors.InternalError("Could not create dispatch"));
        return;
    }

    await createAuditLog(
        {
            action: AUDIT_ACTIONS.SOCIAL_ASSISTANCE_DISPATCH_CREATED,
            entityType: ENTITY_TYPES.SOCIAL_ASSISTANCE_DISPATCH,
            entityId: item.id,
            actorId,
            workspaceId,
            details: { documentNumber: item.documentNumber, status: item.status }
        },
        req
    );

    const response = apiResponse.success(HttpStatusCode.CREATED, { item }, "Social assistance dispatch created");
    res.status(response.code).send(response);
});

export const updateSocialAssistanceDispatchAdmin = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.workspaceId?.trim();
    const actorId = req.accountId?.trim();
    if (!workspaceId || !actorId) {
        sendError(res, HttpErrors.Forbidden("Workspace access is required"));
        return;
    }

    const params = socialAssistanceDispatchIdParamSchema.safeParse(req.params);
    if (!params.success) {
        sendError(res, HttpErrors.ValidationFailed("Dispatch ID is invalid"));
        return;
    }

    const parsed = socialAssistanceDispatchUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
        sendError(res, HttpErrors.ValidationFailed("Dispatch update is invalid"));
        return;
    }

    const item = await updateSocialAssistanceDispatch(params.data.id, workspaceId, actorId, parsed.data);
    if (!item) {
        sendError(res, HttpErrors.NotFound("Social assistance dispatch"));
        return;
    }

    await createAuditLog(
        {
            action: AUDIT_ACTIONS.SOCIAL_ASSISTANCE_DISPATCH_UPDATED,
            entityType: ENTITY_TYPES.SOCIAL_ASSISTANCE_DISPATCH,
            entityId: item.id,
            actorId,
            workspaceId,
            details: { updatedFields: Object.keys(parsed.data), status: item.status }
        },
        req
    );

    const response = apiResponse.success(HttpStatusCode.OK, { item }, "Social assistance dispatch updated");
    res.status(response.code).send(response);
});

export const deleteSocialAssistanceDispatchAdmin = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const workspaceId = req.workspaceId?.trim();
    const actorId = req.accountId?.trim();
    if (!workspaceId || !actorId) {
        sendError(res, HttpErrors.Forbidden("Workspace access is required"));
        return;
    }

    const params = socialAssistanceDispatchIdParamSchema.safeParse(req.params);
    if (!params.success) {
        sendError(res, HttpErrors.ValidationFailed("Dispatch ID is invalid"));
        return;
    }

    const deleted = await deleteSocialAssistanceDispatch(params.data.id, workspaceId);
    if (!deleted) {
        sendError(res, HttpErrors.NotFound("Social assistance dispatch"));
        return;
    }

    await createAuditLog(
        {
            action: AUDIT_ACTIONS.SOCIAL_ASSISTANCE_DISPATCH_DELETED,
            entityType: ENTITY_TYPES.SOCIAL_ASSISTANCE_DISPATCH,
            entityId: deleted.id,
            actorId,
            workspaceId,
            details: { documentNumber: deleted.documentNumber }
        },
        req
    );

    const response = apiResponse.success(HttpStatusCode.OK, { deletedId: deleted.id }, "Social assistance dispatch deleted");
    res.status(response.code).send(response);
});

export const listPublicSocialAssistanceDispatchesHandler = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const slug = String(req.params.slug ?? "").trim();
    if (!slug) {
        sendError(res, HttpErrors.NotFound("Social assistance portal"));
        return;
    }

    const parsed = socialAssistanceDispatchListQuerySchema.pick({ programId: true, search: true }).safeParse(req.query);
    if (!parsed.success) {
        sendError(res, HttpErrors.ValidationFailed("Dispatch query is invalid"));
        return;
    }

    const items = await listPublicSocialAssistanceDispatches(slug, parsed.data);
    if (!items) {
        sendError(res, HttpErrors.NotFound("Social assistance portal"));
        return;
    }

    const response = apiResponse.success(HttpStatusCode.OK, { items }, "Public social assistance dispatches retrieved");
    res.status(response.code).send(response);
});

export const downloadPublicSocialAssistanceDispatchFileHandler = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const slug = String(req.params.slug ?? "").trim();
    const dispatchId = String(req.params.id ?? "").trim();
    const fileId = String(req.params.fileId ?? "").trim();
    if (!slug || !z.uuid().safeParse(dispatchId).success || !z.uuid().safeParse(fileId).success) {
        sendError(res, HttpErrors.NotFound("Dispatch file"));
        return;
    }

    const item = await getPublicSocialAssistanceDispatchFile(slug, dispatchId, fileId);
    if (!item) {
        sendError(res, HttpErrors.NotFound("Dispatch file"));
        return;
    }

    const [bucket, ...rest] = item.filePath.split("/");
    const storagePath = rest.join("/");
    if (!bucket || !storagePath) {
        sendError(res, HttpErrors.InternalError("Stored file path is invalid"));
        return;
    }

    const supabaseAdmin = getSupabaseAdmin();

    if (String(req.query.inline ?? "") === "1") {
        const { data: fileBlob, error: downloadError } = await supabaseAdmin.storage
            .from(bucket)
            .download(storagePath);
        if (downloadError || !fileBlob) {
            sendError(res, HttpErrors.InternalError(downloadError?.message || "Unable to stream document"));
            return;
        }
        const buffer = Buffer.from(await fileBlob.arrayBuffer());
        const asciiFileName = item.fileName.replace(/[^\x20-\x7E]/g, "_").replace(/"/g, "");
        res.setHeader("Content-Type", item.mimeType || "application/pdf");
        res.setHeader(
            "Content-Disposition",
            `inline; filename="${asciiFileName}"; filename*=UTF-8''${encodeURIComponent(item.fileName)}`
        );
        res.setHeader("Content-Length", String(buffer.length));
        res.setHeader("Cache-Control", "private, max-age=300");
        res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
        res.status(HttpStatusCode.OK).send(buffer);
        return;
    }

    const expiresIn = 300;
    const { data, error } = await supabaseAdmin.storage.from(bucket).createSignedUrl(storagePath, expiresIn);
    if (error || !data?.signedUrl) {
        sendError(res, HttpErrors.InternalError(error?.message || "Unable to create document URL"));
        return;
    }

    const response = apiResponse.success(
        HttpStatusCode.OK,
        {
            item: {
                uuid: item.uuid,
                fileName: item.fileName,
                fileSize: item.fileSize,
                mimeType: item.mimeType
            },
            downloadUrl: data.signedUrl,
            expiresIn
        },
        "Dispatch file URL created"
    );
    res.status(response.code).send(response);
});
