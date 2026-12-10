import { HttpErrors, HttpStatusCode } from "@/helpers/Http.ts";
import { asyncHandler } from "@/helpers/request.ts";
import { apiResponse } from "@/helpers/response.ts";
import type { Request, Response } from "express";
import { z } from "zod";
import {
    getPublicPortalOverview,
    listPublicProgramMaskedBeneficiaries
} from "./public-overview.repository.ts";

const overviewQuerySchema = z.object({
    year: z.coerce.number().int().min(1900).max(2200).optional(),
    wardCode: z.string().trim().min(1).max(20).optional(),
    programId: z.uuid().optional(),
    search: z.string().trim().max(120).optional()
});

const sendError = (res: Response, error: ReturnType<typeof HttpErrors.NotFound>): void => {
    const response = apiResponse.error(error);
    res.status(response.code).send(response);
};

export const getPublicSocialAssistanceOverviewHandler = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const slug = String(req.params.slug ?? "").trim();
    if (!slug) {
        sendError(res, HttpErrors.NotFound("Social assistance portal"));
        return;
    }

    const parsed = overviewQuerySchema.safeParse(req.query);
    if (!parsed.success) {
        sendError(res, HttpErrors.ValidationFailed("Overview filters are invalid"));
        return;
    }

    const data = await getPublicPortalOverview(slug, parsed.data);
    if (!data) {
        sendError(res, HttpErrors.NotFound("Social assistance portal"));
        return;
    }

    const response = apiResponse.success(HttpStatusCode.OK, data, "Public social assistance overview retrieved");
    res.status(response.code).send(response);
});

export const listPublicSocialAssistanceProgramBeneficiariesHandler = asyncHandler(
    async (req: Request, res: Response): Promise<void> => {
        const slug = String(req.params.slug ?? "").trim();
        const programId = String(req.params.id ?? "").trim();
        if (!slug || !z.uuid().safeParse(programId).success) {
            sendError(res, HttpErrors.NotFound("Social assistance program"));
            return;
        }

        const items = await listPublicProgramMaskedBeneficiaries(slug, programId);
        if (!items) {
            sendError(res, HttpErrors.NotFound("Social assistance program"));
            return;
        }

        const response = apiResponse.success(
            HttpStatusCode.OK,
            { items },
            "Public masked program beneficiaries retrieved"
        );
        res.status(response.code).send(response);
    }
);
