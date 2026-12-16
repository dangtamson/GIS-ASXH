export type NeedCategory =
  | "FOOD"
  | "HEALTHCARE"
  | "HOUSING"
  | "EDUCATION"
  | "LIVELIHOOD"
  | "CASH"
  | "OTHER";

export type TargetStatus = "NEEDING_SUPPORT" | "IN_PROGRESS" | "COMPLETED";

export type ProgramStatus = "DRAFT" | "PUBLISHED" | "CLOSED";

export type PledgeType = "CASH" | "IN_KIND";

export type DonorType = "INDIVIDUAL" | "ORGANIZATION";

export interface PublicFileAttachment {
  uuid: string;
  fileName: string;
  fileSize?: number | null;
  mimeType?: string | null;
  previewUrl?: string | null;
  createdAt?: string | null;
}

export interface PublicDispatch {
  id: string;
  programId?: string | null;
  programTitle?: string | null;
  documentNumber: string;
  documentDate: string;
  title: string;
  content: string;
  status: string;
  files?: PublicFileAttachment[];
}

export interface PublicConfirmedPledge {
  id: string;
  donorType: DonorType;
  donorName: string;
  pledgeType: PledgeType;
  amount: number | null;
  itemDescription: string | null;
  status: string;
  receivedAt: string | null;
}

export interface PublicProgram {
  id: string;
  title: string;
  publicDescription: string;
  category: NeedCategory;
  eligibilitySummary: string;
  startDate: string;
  endDate: string;
  status: ProgramStatus;
  isFeatured?: boolean;
  targetCount?: number;
  targetEstimatedBudget?: number;
  targetRaisedAmount?: number;
  confirmedPledgeCount?: number;
  confirmedPledgeAmount?: number;
  totalRaisedAmount?: number;
  confirmedPledges?: PublicConfirmedPledge[];
  linkedDispatchIds?: string[];
  linkedDispatches?: PublicDispatch[];
  newsCount?: number;
}

export interface PublicTarget {
  id: string;
  programId: string;
  programTitle?: string;
  name: string;
  targetType: string;
  wardCode?: string | null;
  wardName?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  estimatedBudget?: number | null;
  raisedAmount?: number;
  quantityLabel?: string | null;
  description?: string | null;
  imageUrl?: string | null;
  photos?: PublicFileAttachment[];
  customFields?: Record<string, string>;
  status: TargetStatus;
  sourceKind?: "PROGRAM_TARGET" | "REQUEST";
  requestId?: string;
  requestStatus?: string;
  canPledge?: boolean;
}

export interface PublicProgramNews {
  id: string;
  programId: string;
  programTitle?: string | null;
  title: string;
  summary?: string | null;
  content: string;
  publishedDate: string;
  locationText?: string | null;
  status: string;
  isPinned: boolean;
  photos: PublicFileAttachment[];
  createdAt?: string | null;
}

export interface PoorFundAccount {
  id?: string;
  accountName: string;
  bankName: string;
  accountNumber: string;
  transferNote: string;
  qrImageUrl: string;
}

export interface PublicCommunityStats {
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
}

export interface PublicWardSummary {
  wardCode: string;
  wardName: string;
  poorCount: number;
  nearPoorCount: number;
  vulnerableCount: number;
  totalCount: number;
  supportedCount: number;
  unsupportedCount: number;
  activeProgramsCount: number;
}

export interface PublicOverview {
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
  communityStats?: PublicCommunityStats;
  availableYears: number[];
  wardSummaries: PublicWardSummary[];
  fundAccount: PoorFundAccount;
  fundAccounts?: PoorFundAccount[];
}

export interface LocationOption {
  code: string;
  name: string;
  fullName?: string;
}

export interface RequestEvidencePhotoPayload {
  fileName: string;
  fileContentBase64: string;
  mimeType?: string;
  fileSize?: number;
}

export interface PublicRequestCreatePayload {
  contactName: string;
  phone: string;
  needCategory: NeedCategory;
  needDescription: string;
  address: string;
  provinceCode: string;
  wardCode: string;
  latitude?: number;
  longitude?: number;
  evidencePhotos?: RequestEvidencePhotoPayload[];
  consent: true;
  source: "ZALO_OA";
}

export interface PublicPledgeCreatePayload {
  programId?: string;
  requestId?: string;
  donorType: DonorType;
  donorName: string;
  donorAddress?: string;
  contactPhone: string;
  contactEmail?: string;
  pledgeType: PledgeType;
  pledgedAmount?: number;
  itemDescription?: string;
  donorNote?: string;
  consent: true;
}
