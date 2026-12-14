export const endpoints = {
    auth: {
        login: "/login",
        signup: "/signup",
        me: "/me",
        ssoEnabled: "/sso/enabled",
        ssoLoginUrl: "/sso/login-url",
        ssoExchange: "/sso/exchange",
        changePassword: "/auth/change-password",
    },
    workspaces: "/workspaces",
    members: (workspaceId: string) => `/workspaces/${workspaceId}/members`,
    workspaceAccessReport: (workspaceId: string) => `/workspaces/${workspaceId}/access-report`,
    admin: {
        accounts: "/admin/accounts",
        workspaces: "/admin/workspaces",
        memberships: "/admin/memberships",
        systemConfig: "/admin/system-config",
        systemConfigTestEmail: "/admin/system-config/test-email",
        categories: "/admin/categories",
        features: "/admin/features",
        documents: "/content/documents",
        roles: "/admin/roles",
        permissions: "/admin/permissions",
        rolePermissions: "/admin/role-permissions",
        getRoleFeatures: (roleId: number) => `/admin/roles/${roleId}/features`,
        updateRoleFeatures: (roleId: number) => `/admin/roles/${roleId}/features`,
        getAvailableFeatures: "/admin/features/available",
        organizations: "/admin/organizations",
        files: "/content/files",
        fileSummary: (fileId: string) => `/content/files/${fileId}/summary`,
        fileDownload: (fileId: string, expiresIn = 300) => `/content/files/${fileId}/download?expiresIn=${expiresIn}`,
        filePreview: (fileId: string, expiresIn = 300) => `/content/files/${fileId}/preview?expiresIn=${expiresIn}`,
        notifications: "/content/notifications",
        notificationMarkRead: "/admin/notifications/mark-read",
        categoryItems: "/admin/category-items",
        auditLogs: "/admin/audit-logs",
        auditLogStats: "/admin/audit-logs/stats",
    },
    poverty: {
        households: "/poverty/households",
        householdsFromMap: "/poverty/households/from-map",
        household: (id: string | number) => `/poverty/households/${id}`,
        householdMembers: (id: string | number) => `/poverty/households/${id}/members`,
        householdMember: (id: string | number, memberId: string | number) => `/poverty/households/${id}/members/${memberId}`,
        householdAssessments: (id: string | number) => `/poverty/households/${id}/assessments`,
        householdAssessment: (id: string | number, assessmentId: string | number) => `/poverty/households/${id}/assessments/${assessmentId}`,
        householdContextHistories: (id: string | number) => `/poverty/households/${id}/context-histories`,
        householdContextHistory: (id: string | number, contextHistoryId: string | number) => `/poverty/households/${id}/context-histories/${contextHistoryId}`,
        householdSupports: (id: string | number) => `/poverty/households/${id}/supports`,
        householdSupport: (id: string | number, supportId: string | number) => `/poverty/households/${id}/supports/${supportId}`,
        householdChangeLogs: (id: string | number) => `/poverty/households/${id}/change-logs`,
        importExcel: "/poverty/households/import-excel",
        exportExcel: "/poverty/households/export-excel",
        gisMarkers: "/poverty/gis/markers",
        gisMarkerPosition: (id: string | number) => `/poverty/gis/markers/${id}/position`,
        dashboard: "/poverty/dashboard",
        reportSummary: "/poverty/reports/summary",
        reportExportExcel: "/poverty/reports/export-excel",
        reportDetail: "/poverty/reports/detail",
        reportDetailExportExcel: "/poverty/reports/detail/export-excel",
        locationProvinces: "/poverty/locations/provinces",
        locationWards: (provinceCode: string | number) => `/poverty/locations/wards?provinceCode=${provinceCode}`,
        locationAreas: (wardCode: string | number) => `/poverty/locations/areas?wardCode=${wardCode}`,
        wardPublicLinks: "/poverty/ward-public-links",
        publicWardBySlug: (slug: string) => `/public/poverty/wards/${slug}`,
        publicAreaBySlug: (slug: string, areaSlug: string) => `/public/poverty/wards/${slug}/areas/${areaSlug}`,
        publicHouseholdBySlug: (slug: string, householdId: string) => `/public/poverty/wards/${slug}/households/${householdId}`,
        wardOverviewsBase: "/poverty/ward-overviews",
        wardOverviews: (provinceCode: string | number, wardCode: string | number) =>
            `/poverty/ward-overviews?provinceCode=${provinceCode}&wardCode=${wardCode}`,
        wardOverviewById: (id: string | number) => `/poverty/ward-overviews/${id}`,
        wardAreas: (wardCode: string | number) => `/poverty/wards/${wardCode}/areas`,
        wardArea: (wardCode: string | number, areaId: string | number) => `/poverty/wards/${wardCode}/areas/${areaId}`,
    },
    socialAssistance: {
        publicProvinces: (slug: string) => `/public/social-assistance/${encodeURIComponent(slug)}/locations/provinces`,
        publicWards: (slug: string, provinceCode: string) =>
            `/public/social-assistance/${encodeURIComponent(slug)}/locations/wards?provinceCode=${encodeURIComponent(provinceCode)}`,
        publicRequest: (slug: string) => `/public/social-assistance/${encodeURIComponent(slug)}/requests`,
        requests: "/social-assistance/requests",
        request: (id: string) => `/social-assistance/requests/${encodeURIComponent(id)}`,
        requestStatus: (id: string) => `/social-assistance/requests/${encodeURIComponent(id)}/status`,
        requestAssign: (id: string) => `/social-assistance/requests/${encodeURIComponent(id)}/assign`,
        publicPortal: "/social-assistance/public-portal",
        publicPortalFromWard: (wardSlug: string) =>
            `/public/social-assistance/from-ward/${encodeURIComponent(wardSlug)}`,
        programs: "/social-assistance/programs",
        program: (id: string) => `/social-assistance/programs/${encodeURIComponent(id)}`,
        programTargets: (filters?: { programId?: string; targetType?: string; wardCode?: string; status?: string; search?: string; hasCoordinates?: boolean }) => {
            const query = new URLSearchParams();
            if (filters?.programId) query.set("programId", filters.programId);
            if (filters?.targetType) query.set("targetType", filters.targetType);
            if (filters?.wardCode) query.set("wardCode", filters.wardCode);
            if (filters?.status) query.set("status", filters.status);
            if (filters?.search) query.set("search", filters.search);
            if (filters?.hasCoordinates) query.set("hasCoordinates", "true");
            const suffix = query.toString();
            return `/social-assistance/program-targets${suffix ? `?${suffix}` : ""}`;
        },
        programTargetTypes: "/social-assistance/program-targets/types",
        programTargetsImport: "/social-assistance/program-targets/import",
        programTarget: (id: string) => `/social-assistance/program-targets/${encodeURIComponent(id)}`,
        programNews: (filters?: { programId?: string; status?: string; search?: string }) => {
            const query = new URLSearchParams();
            if (filters?.programId) query.set("programId", filters.programId);
            if (filters?.status) query.set("status", filters.status);
            if (filters?.search) query.set("search", filters.search);
            const suffix = query.toString();
            return `/social-assistance/program-news${suffix ? `?${suffix}` : ""}`;
        },
        programNewsItem: (id: string) => `/social-assistance/program-news/${encodeURIComponent(id)}`,
        publicPrograms: (slug: string) => `/public/social-assistance/${encodeURIComponent(slug)}/programs`,
        publicTargets: (slug: string, filters?: { programId?: string; targetType?: string; wardCode?: string; status?: string; search?: string }) => {
            const query = new URLSearchParams();
            if (filters?.programId) query.set("programId", filters.programId);
            if (filters?.targetType) query.set("targetType", filters.targetType);
            if (filters?.wardCode) query.set("wardCode", filters.wardCode);
            if (filters?.status) query.set("status", filters.status);
            if (filters?.search) query.set("search", filters.search);
            const suffix = query.toString();
            return `/public/social-assistance/${encodeURIComponent(slug)}/targets${suffix ? `?${suffix}` : ""}`;
        },
        publicProgramNews: (slug: string, filters?: { programId?: string; search?: string }) => {
            const query = new URLSearchParams();
            if (filters?.programId) query.set("programId", filters.programId);
            if (filters?.search) query.set("search", filters.search);
            const suffix = query.toString();
            return `/public/social-assistance/${encodeURIComponent(slug)}/program-news${suffix ? `?${suffix}` : ""}`;
        },
        publicOverview: (slug: string, filters?: { year?: number; wardCode?: string; programId?: string; search?: string }) => {
            const query = new URLSearchParams();
            if (filters?.year) query.set("year", String(filters.year));
            if (filters?.wardCode) query.set("wardCode", filters.wardCode);
            if (filters?.programId) query.set("programId", filters.programId);
            if (filters?.search) query.set("search", filters.search);
            const suffix = query.toString();
            return `/public/social-assistance/${encodeURIComponent(slug)}/overview${suffix ? `?${suffix}` : ""}`;
        },
        publicProgramDocuments: (slug: string, programId: string) =>
            `/public/social-assistance/${encodeURIComponent(slug)}/programs/${encodeURIComponent(programId)}/documents`,
        publicProgramDocumentDownload: (slug: string, programId: string, fileId: string) =>
            `/public/social-assistance/${encodeURIComponent(slug)}/programs/${encodeURIComponent(programId)}/documents/${encodeURIComponent(fileId)}/download`,
        publicProgramBeneficiaries: (slug: string, programId: string) =>
            `/public/social-assistance/${encodeURIComponent(slug)}/programs/${encodeURIComponent(programId)}/beneficiaries`,
        publicPledge: (slug: string) => `/public/social-assistance/${encodeURIComponent(slug)}/pledges`,
        pledges: "/social-assistance/pledges",
        pledgeReconcile: (id: string) => `/social-assistance/pledges/${encodeURIComponent(id)}/reconcile`,
        allocations: "/social-assistance/allocations",
        allocationStatus: (id: string) => `/social-assistance/allocations/${encodeURIComponent(id)}/status`,
        dispatches: (filters?: { status?: string; programId?: string; search?: string }) => {
            const query = new URLSearchParams();
            if (filters?.status) query.set("status", filters.status);
            if (filters?.programId) query.set("programId", filters.programId);
            if (filters?.search) query.set("search", filters.search);
            const suffix = query.toString();
            return `/social-assistance/dispatches${suffix ? `?${suffix}` : ""}`;
        },
        dispatch: (id: string) => `/social-assistance/dispatches/${encodeURIComponent(id)}`,
        publicDispatches: (slug: string, filters?: { programId?: string; search?: string }) => {
            const query = new URLSearchParams();
            if (filters?.programId) query.set("programId", filters.programId);
            if (filters?.search) query.set("search", filters.search);
            const suffix = query.toString();
            return `/public/social-assistance/${encodeURIComponent(slug)}/dispatches${suffix ? `?${suffix}` : ""}`;
        },
        publicDispatchFileDownload: (slug: string, dispatchId: string, fileId: string) =>
            `/public/social-assistance/${encodeURIComponent(slug)}/dispatches/${encodeURIComponent(dispatchId)}/files/${encodeURIComponent(fileId)}/download`,
        distributionBatches: (filters?: { status?: string; programId?: string; documentNumber?: string }) => {
            const query = new URLSearchParams();
            if (filters?.status) query.set("status", filters.status);
            if (filters?.programId) query.set("programId", filters.programId);
            if (filters?.documentNumber) query.set("documentNumber", filters.documentNumber);
            const suffix = query.toString();
            return `/social-assistance/distribution-batches${suffix ? `?${suffix}` : ""}`;
        },
        distributionBatch: (id: string) => `/social-assistance/distribution-batches/${encodeURIComponent(id)}`,
        distributionBatchPublish: (id: string) => `/social-assistance/distribution-batches/${encodeURIComponent(id)}/publish`,
        distributionBatchClose: (id: string) => `/social-assistance/distribution-batches/${encodeURIComponent(id)}/close`,
        distributionOrders: "/social-assistance/distribution-orders",
        distributionOrder: (id: string) => `/social-assistance/distribution-orders/${encodeURIComponent(id)}`,
        distributionOrderPublish: (id: string) => `/social-assistance/distribution-orders/${encodeURIComponent(id)}/publish`,
        distributionOrderClose: (id: string) => `/social-assistance/distribution-orders/${encodeURIComponent(id)}/close`,
        distributionBeneficiaries: (targetId: string) => `/social-assistance/distribution-targets/${encodeURIComponent(targetId)}/beneficiaries`,
        publicDistributionOrders: (slug: string) => `/public/social-assistance/${encodeURIComponent(slug)}/distribution-orders`,
        publicAllocations: (slug: string, filters?: { provinceCode?: string; wardCode?: string }) => {
            const query = new URLSearchParams();
            if (filters?.provinceCode) query.set("provinceCode", filters.provinceCode);
            if (filters?.wardCode) query.set("wardCode", filters.wardCode);
            const suffix = query.toString();
            return `/public/social-assistance/${encodeURIComponent(slug)}/allocations${suffix ? `?${suffix}` : ""}`;
        },
        dashboard: "/social-assistance/reports/dashboard",
        publicationPreview: "/social-assistance/publications/preview",
        publicationOptions: "/social-assistance/publications/options",
        publicationDraft: "/social-assistance/publications",
        publicationApprove: (batchId: string) => `/social-assistance/publications/${encodeURIComponent(batchId)}/approve`,
        publicMap: (slug: string) => `/public/social-assistance/${encodeURIComponent(slug)}/map`,
    },
    imports: {
        template: (module: string) => `/admin/imports/${module}/template`,
        preview: (module: string) => `/admin/imports/${module}/preview`,
        commit: (module: string) => `/admin/imports/${module}/commit`,
    }
} as const;
