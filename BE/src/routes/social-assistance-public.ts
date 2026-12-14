import {
    listPublicSocialAssistanceProvincesHandler,
    listPublicSocialAssistanceWardsHandler,
    submitPublicSocialAssistanceRequest
} from "@/handlers/social-assistance/requests.handlers.ts";
import { getPublicSocialAssistancePortalFromWardHandler } from "@/handlers/social-assistance/portal.handlers.ts";
import {
    downloadPublicSocialAssistanceProgramDocumentHandler,
    listPublicSocialAssistanceProgramDocumentsHandler,
    listPublicSocialAssistanceProgramsHandler
} from "@/handlers/social-assistance/programs.handlers.ts";
import { submitPublicSocialAssistancePledge } from "@/handlers/social-assistance/pledges.handlers.ts";
import { getPublicSocialAssistanceMapHandler } from "@/handlers/social-assistance/publications.handlers.ts";
import {
    downloadPublicSocialAssistanceDispatchFileHandler,
    listPublicSocialAssistanceDispatchesHandler
} from "@/handlers/social-assistance/dispatches.handlers.ts";
import { listPublicProgramTargetsHandler } from "@/handlers/social-assistance/program-targets.handlers.ts";
import { listPublicProgramNewsHandler } from "@/handlers/social-assistance/program-news.handlers.ts";
import { listPublicDistributionBatchesHandler } from "@/handlers/social-assistance/distribution-batches.handlers.ts";
import { listPublicDistributionOrdersHandler } from "@/handlers/social-assistance/distribution-orders.handlers.ts";
import {
    getPublicSocialAssistanceOverviewHandler,
    listPublicSocialAssistanceProgramBeneficiariesHandler
} from "@/handlers/social-assistance/public-overview.handlers.ts";
import { API_ROUTES } from "@/helpers/permissions.ts";
import { socialAssistanceIntakeRateLimit, socialAssistanceLocationRateLimit } from "@/middleware/rateLimiter.ts";
import type { Application } from "express";

export const registerSocialAssistancePublicRoutes = (app: Application): void => {
    app.get(
        API_ROUTES.publicSocialAssistanceProvinces,
        socialAssistanceLocationRateLimit,
        listPublicSocialAssistanceProvincesHandler
    );
    app.get(
        API_ROUTES.publicSocialAssistanceWards,
        socialAssistanceLocationRateLimit,
        listPublicSocialAssistanceWardsHandler
    );
    app.get(
        API_ROUTES.publicSocialAssistancePortalFromWard,
        socialAssistanceLocationRateLimit,
        getPublicSocialAssistancePortalFromWardHandler
    );
    app.get(
        API_ROUTES.publicSocialAssistancePrograms,
        socialAssistanceLocationRateLimit,
        listPublicSocialAssistanceProgramsHandler
    );
    app.get(
        API_ROUTES.publicSocialAssistanceProgramDocuments,
        socialAssistanceLocationRateLimit,
        listPublicSocialAssistanceProgramDocumentsHandler
    );
    app.get(
        API_ROUTES.publicSocialAssistanceProgramDocumentDownload,
        socialAssistanceLocationRateLimit,
        downloadPublicSocialAssistanceProgramDocumentHandler
    );
    app.get(
        API_ROUTES.publicSocialAssistanceOverview,
        socialAssistanceLocationRateLimit,
        getPublicSocialAssistanceOverviewHandler
    );
    app.get(
        API_ROUTES.publicSocialAssistanceProgramBeneficiaries,
        socialAssistanceLocationRateLimit,
        listPublicSocialAssistanceProgramBeneficiariesHandler
    );
    app.post(
        API_ROUTES.publicSocialAssistanceRequests,
        socialAssistanceIntakeRateLimit,
        submitPublicSocialAssistanceRequest
    );
    app.post(
        API_ROUTES.publicSocialAssistancePledges,
        socialAssistanceIntakeRateLimit,
        submitPublicSocialAssistancePledge
    );
    app.get(API_ROUTES.publicSocialAssistanceMap, socialAssistanceLocationRateLimit, getPublicSocialAssistanceMapHandler);
    app.get(
        API_ROUTES.publicSocialAssistanceAllocations,
        socialAssistanceLocationRateLimit,
        listPublicDistributionBatchesHandler
    );
    app.get(
        API_ROUTES.publicSocialAssistanceDistributionOrders,
        socialAssistanceLocationRateLimit,
        listPublicDistributionOrdersHandler
    );
    app.get(
        API_ROUTES.publicSocialAssistanceDispatches,
        socialAssistanceLocationRateLimit,
        listPublicSocialAssistanceDispatchesHandler
    );
    app.get(
        API_ROUTES.publicSocialAssistanceDispatchFileDownload,
        socialAssistanceLocationRateLimit,
        downloadPublicSocialAssistanceDispatchFileHandler
    );
    app.get(
        API_ROUTES.publicSocialAssistanceTargets,
        socialAssistanceLocationRateLimit,
        listPublicProgramTargetsHandler
    );
    app.get(
        API_ROUTES.publicSocialAssistanceProgramNews,
        socialAssistanceLocationRateLimit,
        listPublicProgramNewsHandler
    );
};