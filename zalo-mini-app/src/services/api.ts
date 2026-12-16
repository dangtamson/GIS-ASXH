import type {
  LocationOption,
  PublicDispatch,
  PublicFileAttachment,
  PublicOverview,
  PublicPledgeCreatePayload,
  PublicProgram,
  PublicProgramNews,
  PublicRequestCreatePayload,
  PublicTarget
} from "@/types/social-assistance";

export const PORTAL_SLUG = (import.meta.env.VITE_PORTAL_SLUG || "can-tho").trim();
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");

const buildUrl = (path: string): string => `${API_BASE_URL}${path}`;

const createIdempotencyKey = (): string => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `zma-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(buildUrl(path), {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {})
    }
  });

  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    const msg =
      (payload && typeof payload === "object" && "message" in payload && typeof payload.message === "string"
        ? payload.message
        : null) || `Yêu cầu thất bại (${res.status})`;
    throw new Error(msg);
  }

  if (payload && typeof payload === "object" && "data" in payload) {
    return payload.data as T;
  }
  return payload as T;
}

const basePath = `/public/social-assistance/${encodeURIComponent(PORTAL_SLUG)}`;

export const publicApi = {
  getOverview: (params?: { year?: number; wardCode?: string; programId?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.year) qs.set("year", String(params.year));
    if (params?.wardCode) qs.set("wardCode", params.wardCode);
    if (params?.programId) qs.set("programId", params.programId);
    if (params?.search) qs.set("search", params.search);
    const suffix = qs.toString();
    return requestJson<PublicOverview>(`${basePath}/overview${suffix ? `?${suffix}` : ""}`);
  },

  getPrograms: async (): Promise<PublicProgram[]> => {
    const data = await requestJson<{ items?: PublicProgram[] } | PublicProgram[]>(`${basePath}/programs`);
    return Array.isArray(data) ? data : data?.items ?? [];
  },

  getTargets: async (filters?: {
    programId?: string;
    targetType?: string;
    wardCode?: string;
    status?: string;
    search?: string;
  }): Promise<PublicTarget[]> => {
    const qs = new URLSearchParams();
    if (filters?.programId) qs.set("programId", filters.programId);
    if (filters?.targetType) qs.set("targetType", filters.targetType);
    if (filters?.wardCode) qs.set("wardCode", filters.wardCode);
    if (filters?.status) qs.set("status", filters.status);
    if (filters?.search) qs.set("search", filters.search);
    const suffix = qs.toString();
    const data = await requestJson<{ items?: PublicTarget[] } | PublicTarget[]>(
      `${basePath}/targets${suffix ? `?${suffix}` : ""}`
    );
    return Array.isArray(data) ? data : data?.items ?? [];
  },

  getProgramNews: async (filters?: { programId?: string; search?: string }): Promise<PublicProgramNews[]> => {
    const qs = new URLSearchParams();
    if (filters?.programId) qs.set("programId", filters.programId);
    if (filters?.search) qs.set("search", filters.search);
    const suffix = qs.toString();
    const data = await requestJson<{ items?: PublicProgramNews[] } | PublicProgramNews[]>(
      `${basePath}/program-news${suffix ? `?${suffix}` : ""}`
    );
    return Array.isArray(data) ? data : data?.items ?? [];
  },

  getDispatches: async (filters?: { programId?: string; search?: string }): Promise<PublicDispatch[]> => {
    const qs = new URLSearchParams();
    if (filters?.programId) qs.set("programId", filters.programId);
    if (filters?.search) qs.set("search", filters.search);
    const suffix = qs.toString();
    const data = await requestJson<{ items?: PublicDispatch[] } | PublicDispatch[]>(
      `${basePath}/dispatches${suffix ? `?${suffix}` : ""}`
    );
    return Array.isArray(data) ? data : data?.items ?? [];
  },

  getProgramDocuments: async (programId: string): Promise<PublicFileAttachment[]> => {
    const data = await requestJson<{ items?: PublicFileAttachment[] } | PublicFileAttachment[]>(
      `${basePath}/programs/${encodeURIComponent(programId)}/documents`
    );
    return Array.isArray(data) ? data : data?.items ?? [];
  },

  getProvinces: async (): Promise<LocationOption[]> => {
    const data = await requestJson<{ items?: LocationOption[] } | LocationOption[]>(
      `${basePath}/locations/provinces`
    );
    return Array.isArray(data) ? data : data?.items ?? [];
  },

  getWards: async (provinceCode = "92"): Promise<LocationOption[]> => {
    const data = await requestJson<{ items?: LocationOption[] } | LocationOption[]>(
      `${basePath}/locations/wards?provinceCode=${encodeURIComponent(provinceCode)}`
    );
    return Array.isArray(data) ? data : data?.items ?? [];
  },

  getDispatchFileUrl: (dispatchId: string, fileId: string): string =>
    buildUrl(
      `${basePath}/dispatches/${encodeURIComponent(dispatchId)}/files/${encodeURIComponent(fileId)}/download`
    ),

  getProgramDocumentUrl: (programId: string, fileId: string): string =>
    buildUrl(
      `${basePath}/programs/${encodeURIComponent(programId)}/documents/${encodeURIComponent(fileId)}/download`
    ),

  submitRequest: (payload: PublicRequestCreatePayload) =>
    requestJson<{ receiptCode: string }>(`${basePath}/requests`, {
      method: "POST",
      headers: {
        "Idempotency-Key": createIdempotencyKey()
      },
      body: JSON.stringify(payload)
    }),

  submitPledge: (payload: PublicPledgeCreatePayload) =>
    requestJson<{ id: string; status?: string }>(`${basePath}/pledges`, {
      method: "POST",
      headers: {
        "Idempotency-Key": createIdempotencyKey()
      },
      body: JSON.stringify(payload)
    })
};
