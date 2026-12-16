export type SocialAssistanceRequestStatus =
    | "RECEIVED"
    | "IN_REVIEW"
    | "NEEDS_INFORMATION"
    | "VERIFIED"
    | "SUPPORTED"
    | "REJECTED";

export type SocialAssistanceRequestSource = "MAP" | "WEBSITE" | "FACEBOOK" | "ZALO_OA" | "STAFF" | "OTHER";

export type SocialAssistanceNeedCategory =
    | "FOOD"
    | "HEALTHCARE"
    | "HOUSING"
    | "EDUCATION"
    | "LIVELIHOOD"
    | "CASH"
    | "OTHER";

export type PublicLocationOption = {
    code: string;
    name: string;
    fullName?: string | null;
};

export type RequestEvidencePhotoUpload = {
    fileName: string;
    fileContentBase64: string;
    mimeType?: string;
    fileSize?: number;
};

export type PublicSocialAssistanceRequestInput = {
    contactName: string;
    phone: string;
    needCategory: SocialAssistanceNeedCategory;
    needDescription: string;
    address: string;
    provinceCode: string;
    wardCode: string;
    areaId?: string;
    latitude?: number;
    longitude?: number;
    evidencePhotos?: RequestEvidencePhotoUpload[];
    consent: true;
    source: Exclude<SocialAssistanceRequestSource, "STAFF">;
};

export type SocialAssistanceRequest = {
    id: string;
    receiptCode: string;
    source: SocialAssistanceRequestSource;
    contactName: string;
    phone: string;
    needCategory: SocialAssistanceNeedCategory;
    needDescription: string;
    address: string;
    provinceCode: string;
    wardCode: string;
    wardName?: string | null;
    areaId: string | null;
    latitude: number | null;
    longitude: number | null;
    status: SocialAssistanceRequestStatus;
    internalReason: string | null;
    assignedWardCode?: string | null;
    assignedWardName?: string | null;
    assignedOrganizationId?: string | null;
    assignmentType?: "SURVEY" | "SUPPORT" | null;
    assignedAt?: string | null;
    assignmentNote?: string | null;
    supportDetails?: string | null;
    supportAmount?: number | null;
    supportedAt?: string | null;
    evidencePhotos?: SocialAssistanceTargetPhoto[];
    linkedPledges?: LinkedReceivedPledge[];
    createdAt: string | null;
};

export type SocialAssistanceRequestList = {
    items: SocialAssistanceRequest[];
    hasMore: boolean;
    page: number;
    limit: number;
};

export type PotentialSocialAssistanceDuplicate = Pick<
    SocialAssistanceRequest,
    "id" | "receiptCode" | "status" | "needCategory" | "createdAt"
>;

export type SocialAssistancePublicPortal = {
    id: string;
    workspaceId: string;
    publicSlug: string;
    publicAlias?: string | null;
    intakeEnabled: boolean;
    programsEnabled: boolean;
    resultsEnabled: boolean;
    allocationsEnabled: boolean;
};

export type DistributionBatchStatus = "DRAFT" | "PUBLISHED" | "CLOSED";

export type DistributionBatchLineInput = {
    provinceCode: string;
    wardCode: string;
    allocatedQuantity: number;
};

export type DistributionBatchLine = DistributionBatchLineInput & {
    batchId: string;
    workspaceId: string;
};

export type DistributionBatchCreateInput = {
    programId?: string | null;
    supersedesBatchId?: string | null;
    documentNumber: string;
    documentDate: string;
    title: string;
    fundingSourceText: string;
    supportItemName: string;
    unitLabel: string;
    unitAmount: number;
    declaredTotalQuantity: number;
    declaredTotalAmount: number;
    eligibilitySummary: string;
    eligibilityApprovalYear?: number | null;
    submissionDeadline?: string | null;
    completionDeadline?: string | null;
    lines: DistributionBatchLineInput[];
};

export type SocialAssistanceDistributionBatch = DistributionBatchCreateInput & {
    id: string;
    workspaceId: string;
    status: DistributionBatchStatus;
    createdBy: string | null;
    updatedBy: string | null;
    publishedBy: string | null;
    publishedAt: string | null;
    closedBy: string | null;
    closedAt: string | null;
    createdAt: string | null;
    updatedAt: string | null;
};

export type PublicSocialAssistanceDistributionBatch = Omit<DistributionBatchCreateInput, "programId" | "supersedesBatchId" | "lines"> & {
    programTitle: string | null;
    status: Exclude<DistributionBatchStatus, "DRAFT">;
    publishedAt: string | null;
    lines: Array<DistributionBatchLineInput & { provinceName?: string | null; wardName?: string | null }>;
};

export type DistributionOrderStatus = "DRAFT" | "PUBLISHED" | "CLOSED";
export type DistributionOrderPeriod = "ONCE" | "MONTHLY";
export type DistributionOrderTargetInput =
    | { type: "LOCALITY"; provinceCode: string; wardCode: string; allocatedQuantity: number }
    | { type: "ORGANIZATION"; organizationId: string; allocatedQuantity: number };
export type DistributionOrderComponentInput = {
    name: string;
    unitLabel: string;
    unitAmount: number;
    period: DistributionOrderPeriod;
    periodCount: number;
    periodStart?: string | null;
    periodEnd?: string | null;
    declaredTotalQuantity: number;
    declaredTotalAmount?: number | null;
    eligibilitySummary: string;
    allocations: DistributionOrderTargetInput[];
};
export type DistributionOrderCreateInput = {
    programId?: string | null;
    legacyBatchId?: string | null;
    supersedesOrderId?: string | null;
    documentNumber: string;
    documentDate: string;
    title: string;
    fundingSourceText: string;
    submissionDeadline?: string | null;
    submissionDeadlineExclusive?: boolean;
    completionDeadline?: string | null;
    completionDeadlineExclusive?: boolean;
    components: DistributionOrderComponentInput[];
};
export type DistributionOrderTarget = DistributionOrderTargetInput & {
    id: string;
    workspaceId: string;
    orderId: string;
    componentId: string;
};
export type DistributionOrderComponent = Omit<DistributionOrderComponentInput, "allocations"> & {
    id: string;
    workspaceId: string;
    orderId: string;
    targets: DistributionOrderTarget[];
};
export type DistributionOrder = Omit<DistributionOrderCreateInput, "components"> & {
    id: string;
    workspaceId: string;
    status: DistributionOrderStatus;
    publishedBy: string | null;
    publishedAt: string | null;
    closedBy: string | null;
    closedAt: string | null;
    createdAt: string | null;
    updatedAt: string | null;
    components: DistributionOrderComponent[];
};
export type DistributionBeneficiaryStatus = "PROPOSED" | "APPROVED" | "REJECTED";
export type DistributionBeneficiaryCreateInput = {
    componentId: string;
    targetId: string;
    fullName: string;
    birthYear?: number;
    householdId?: string;
    localityDetails?: string;
    eligibilityDetails?: string;
    notes?: string;
    status?: DistributionBeneficiaryStatus;
};
export type DistributionBeneficiary = DistributionBeneficiaryCreateInput & {
    id: string;
    workspaceId: string;
    orderId: string;
    status: DistributionBeneficiaryStatus;
    createdAt: string | null;
    updatedAt: string | null;
};
export type PublicDistributionOrder = Omit<DistributionOrderCreateInput, "programId" | "legacyBatchId" | "supersedesOrderId" | "components"> & {
    programTitle: string | null;
    status: Exclude<DistributionOrderStatus, "DRAFT">;
    publishedAt: string;
    components: Array<Omit<DistributionOrderComponentInput, "allocations"> & {
        projectedTotalAmount: number;
        targets: Array<{
            type: "LOCALITY" | "ORGANIZATION";
            provinceCode: string | null;
            wardCode: string | null;
            provinceName: string | null;
            wardName: string | null;
            organizationName: string | null;
            allocatedQuantity: number;
        }>;
    }>;
};

export type SocialAssistanceProgramStatus = "DRAFT" | "PUBLISHED" | "CLOSED";

export type PublicConfirmedPledge = {
    id: string;
    donorType: "INDIVIDUAL" | "ORGANIZATION";
    donorName: string;
    pledgeType: SocialAssistancePledgeType;
    amount: number | null;
    itemDescription: string | null;
    status: SocialAssistancePledgeStatus;
    receivedAt: string | null;
};

export type LinkedReceivedPledge = {
    id: string;
    donorType: "INDIVIDUAL" | "ORGANIZATION";
    donorName: string;
    contactPhone?: string;
    pledgeType: SocialAssistancePledgeType;
    amount: number | null;
    itemDescription: string | null;
    donorNote?: string | null;
    status: SocialAssistancePledgeStatus;
    receivedAt: string | null;
};

export type SocialAssistanceProgram = {
    id: string;
    title: string;
    publicDescription: string;
    category: SocialAssistanceNeedCategory;
    eligibilitySummary: string;
    startDate: string;
    endDate: string;
    status: SocialAssistanceProgramStatus;
    isFeatured?: boolean;
    targetCount?: number;
    targetEstimatedBudget?: number;
    targetRaisedAmount?: number;
    confirmedPledgeCount?: number;
    confirmedPledgeAmount?: number;
    totalRaisedAmount?: number;
    confirmedPledges?: PublicConfirmedPledge[];
    linkedPledges?: LinkedReceivedPledge[];
    linkedDispatchIds?: string[];
    linkedDispatches?: SocialAssistanceDispatch[];
    newsCount?: number;
};

export type SocialAssistanceProgramDocument = {
    uuid: string;
    fileName: string;
    fileSize?: number | null;
    mimeType?: string | null;
    createdAt?: string | null;
};

export type SocialAssistanceDispatchStatus = "DRAFT" | "PUBLISHED";

export type SocialAssistanceProgramNewsStatus = "DRAFT" | "PUBLISHED";

export type SocialAssistanceProgramNewsPhoto = {
    uuid: string;
    fileName: string;
    fileSize?: number | null;
    mimeType?: string | null;
    previewUrl?: string | null;
    createdAt?: string | null;
};

export type SocialAssistanceProgramNews = {
    id: string;
    workspaceId?: string;
    programId: string;
    programTitle: string | null;
    programCategory?: string | null;
    programStatus?: string | null;
    title: string;
    summary: string | null;
    content: string;
    publishedDate: string;
    locationText: string | null;
    status: SocialAssistanceProgramNewsStatus;
    isPinned: boolean;
    coverImageUrl: string | null;
    photos: SocialAssistanceProgramNewsPhoto[];
    createdAt: string | null;
    updatedAt: string | null;
};

export type SocialAssistanceTargetStatus = "NEEDING_SUPPORT" | "IN_PROGRESS" | "COMPLETED";

export type SocialAssistanceTargetPhoto = {
    uuid: string;
    fileName: string;
    fileSize?: number | null;
    mimeType?: string | null;
    previewUrl?: string | null;
    createdAt?: string | null;
};

export type SocialAssistanceProgramTarget = {
    id: string;
    workspaceId?: string;
    programId: string;
    programTitle: string | null;
    programCategory: string | null;
    programStatus?: string | null;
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
    status: SocialAssistanceTargetStatus;
    sortOrder: number;
    createdAt: string | null;
    updatedAt: string | null;
    photos: SocialAssistanceTargetPhoto[];
    sourceKind?: "TARGET" | "REQUEST";
    requestId?: string | null;
    requestStatus?: string | null;
    supportDetails?: string | null;
    supportedAt?: string | null;
};

export type SocialAssistanceProgramTargetInput = {
    name: string;
    targetType: string;
    wardCode?: string | null;
    wardName?: string | null;
    address?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    estimatedBudget?: number | null;
    raisedAmount?: number | null;
    quantityLabel?: string | null;
    description?: string | null;
    imageUrl?: string | null;
    customFields?: Record<string, string>;
    status?: SocialAssistanceTargetStatus;
};

export type SocialAssistanceDispatch = {
    id: string;
    workspaceId?: string;
    programId: string | null;
    programTitle: string | null;
    documentNumber: string;
    documentDate: string;
    title: string;
    content: string;
    status: SocialAssistanceDispatchStatus;
    createdAt: string | null;
    updatedAt: string | null;
    files: SocialAssistanceProgramDocument[];
};

export type SocialAssistancePledgeType = "CASH" | "IN_KIND";
export type SocialAssistancePledgeStatus = "PENDING_REVIEW" | "REVIEWED" | "RECEIVED" | "RECONCILED" | "REJECTED";

export type SocialAssistancePledge = {
    id: string;
    programId: string | null;
    programTitle?: string | null;
    requestId?: string | null;
    requestReceiptCode?: string | null;
    requestContactName?: string | null;
    requestNeedCategory?: string | null;
    requestWardName?: string | null;
    donorType: "INDIVIDUAL" | "ORGANIZATION";
    donorName: string;
    donorAddress?: string | null;
    contactPhone: string;
    contactEmail?: string | null;
    pledgeType: SocialAssistancePledgeType;
    pledgedAmount: number | null;
    itemDescription: string | null;
    donorNote?: string | null;
    receivedAmount: number | null;
    receivedDescription: string | null;
    status: SocialAssistancePledgeStatus;
    internalNote: string | null;
    createdAt: string | null;
};

export type SocialAssistanceDashboard = {
    summary: {
        requestsReceived: number;
        requestsVerified: number;
        awaitingAllocation: number;
        allocatedCases: number;
        completedCases: number;
        openReviewBacklog: number;
        duplicateReviewCount: number;
        pledgeCount: number;
        inKindPledgeCount: number;
        pledgedCashAmount: number;
        receivedCashAmount: number;
        allocatedCashAmount: number;
        deliveredCashAmount: number;
    };
    byProgram: Array<{
        programId: string;
        pledgeCount: number;
        pledgedCashAmount: number;
        receivedCashAmount: number;
        allocatedCashAmount: number;
        deliveredCashAmount: number;
    }>;
    byGeography: Array<{
        provinceCode: string;
        wardCode: string;
        requestsReceived: number;
        requestsVerified: number;
        allocatedCashAmount: number;
        deliveredCashAmount: number;
    }>;
    programOptions: Array<{ id: string; title: string }>;
    scopeMeta?: {
        level: "CITY" | "WARD";
        scopedWardCodes: string[];
    };
    executive?: {
        programs: {
            total: number;
            published: number;
            draft: number;
            closed: number;
            featured: number;
        };
        targets: {
            total: number;
            needingSupport: number;
            inProgress: number;
            completed: number;
            estimatedBudget: number;
            byType: Array<{
                type: string;
                count: number;
                estimatedBudget: number;
                completedCount: number;
            }>;
        };
        pledges: {
            totalCount: number;
            pendingCount: number;
            reviewedCount: number;
            receivedCount: number;
            reconciledCount: number;
            rejectedCount: number;
            cashCount: number;
            inKindCount: number;
            organizationCount: number;
            individualCount: number;
            pledgedCashAmount: number;
            receivedCashAmount: number;
            fundingRatePercent: number;
            topDonors: Array<{
                donorName: string;
                donorType: string;
                pledgeCount: number;
                pledgedCashAmount: number;
                receivedCashAmount: number;
                inKindCount: number;
            }>;
        };
        requests: {
            total: number;
            received: number;
            inReview: number;
            needsInformation: number;
            verified: number;
            supported: number;
            rejected: number;
            backlog: number;
            directSupportAmount: number;
            linkedPledgeCashAmount: number;
            completionRatePercent: number;
            byCategory: Array<{
                category: string;
                total: number;
                verified: number;
                supported: number;
                backlog: number;
            }>;
        };
        communications: {
            dispatchesTotal: number;
            dispatchesPublished: number;
            newsTotal: number;
            newsPublished: number;
        };
    };
    programOverview?: Array<{
        id: string;
        title: string;
        category: string;
        status: SocialAssistanceProgramStatus;
        isFeatured: boolean;
        startDate: string;
        endDate: string;
        targetCount: number;
        completedTargetCount: number;
        estimatedBudget: number;
        pledgeCount: number;
        confirmedPledgeCount: number;
        pledgedCashAmount: number;
        receivedCashAmount: number;
        inKindPledgeCount: number;
        fundingProgressPercent: number;
        dispatchCount: number;
        newsCount: number;
    }>;
    wardBreakdown?: Array<{
        wardCode: string;
        wardName: string;
        targetCount: number;
        targetEstimatedBudget: number;
        requestsTotal: number;
        requestsBacklog: number;
        requestsVerified: number;
        requestsSupported: number;
        directSupportAmount: number;
        linkedPledgeAmount: number;
    }>;
    monthlyTrend?: Array<{
        month: string;
        label: string;
        requestsCount: number;
        supportedRequestsCount: number;
        pledgedCashAmount: number;
        receivedCashAmount: number;
    }>;
    wardOptions?: Array<{ code: string; name: string }>;
};

export type SocialAssistancePublicMapItem = {
    periodStart: string;
    periodEnd: string;
    programId: string;
    programTitle: string;
    provinceCode: string;
    wardCode: string;
    recipientCount: number;
    deliveredCashAmount: number;
    deliveredItemCount: number;
};

export type SocialAssistancePublicationItem = {
    id: string;
    publicationBatchId: string;
    periodStart: string;
    periodEnd: string;
    programId: string;
    provinceCode: string;
    wardCode: string;
    areaId: string | null;
    recipientCount: number;
    deliveredCashAmount: number;
    deliveredItemCount: number;
    status: "DRAFT" | "PUBLISHED" | "SUPERSEDED";
};

export type PublicPoorFundAccount = {
    id?: string;
    accountName: string;
    bankName: string;
    accountNumber: string;
    transferNote: string;
    qrImageUrl: string;
};

export type PublicWardOverviewSummary = {
    wardCode: string;
    wardName: string;
    poorCount: number;
    nearPoorCount: number;
    vulnerableCount: number;
    totalCount: number;
    supportedCount: number;
    unsupportedCount: number;
    activeProgramsCount: number;
};

export type PublicMaskedHousehold = {
    id: string;
    fullName: string;
    povertyType: string;
    wardCode: string | null;
    wardName: string | null;
    areaName: string | null;
    supported: boolean;
};

export type PublicMaskedBeneficiary = {
    id: string;
    fullName: string;
    wardName: string | null;
    areaName: string | null;
    supportItemName: string | null;
};

export type PublicCommunityOverviewStats = {
    activeProgramsCount: number;
    programTargetsCount: number;
    completedProgramTargetsCount: number;
    requestsTotal: number;
    requestsPublicCount: number;
    requestsInReviewCount: number;
    requestsVerifiedCount: number;
    requestsSupportedCount: number;
    confirmedPledgeCount: number;
    confirmedPledgeCashAmount: number;
    totalRaisedAmount: number;
};

export type PublicPortalOverviewResponse = {
    totals: {
        poor: number;
        nearPoor: number;
        vulnerable: number;
        total: number;
        supportedCount: number;
        unsupportedCount: number;
        totalSupportAmount: number;
        activeProgramsCount: number;
    };
    communityStats?: PublicCommunityOverviewStats;
    availableYears: number[];
    wardSummaries: PublicWardOverviewSummary[];
    fundAccount: PublicPoorFundAccount;
    fundAccounts?: PublicPoorFundAccount[];
    maskedHouseholds: PublicMaskedHousehold[];
};