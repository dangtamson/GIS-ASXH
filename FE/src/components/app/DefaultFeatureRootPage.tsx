"use client";

import { api } from "@/lib/api";
import { getAccount, getWorkspaceId, isAuthenticated } from "@/lib/auth";
import {
    getCurrentRoleId,
    normalizeAdminFeatures,
    normalizeRoleFeatures,
} from "@/lib/default-feature-access";
import { selectDefaultFeaturePath } from "@/lib/default-feature";
import { extractList } from "@/lib/data-utils";
import { endpoints } from "@/lib/endpoints";
import { Spin } from "antd";
import { useEffect, useState } from "react";

type SystemConfigResponse = {
    item?: {
        general?: {
            defaultFeatureId?: string | null;
        };
    };
};

export default function DefaultFeatureRootPage() {
    const [resolving, setResolving] = useState(true);
    const [showFallback, setShowFallback] = useState(false);

    useEffect(() => {
        let cancelled = false;

        const resolveDefaultPage = async () => {
            if (!isAuthenticated()) {
                window.location.replace("/signin");
                return;
            }
            try {
                const account = getAccount();
                const workspaceId = getWorkspaceId();
                const roleId = getCurrentRoleId(account, workspaceId);
                const isSuperAdmin = Boolean(account?.isSuperAdmin);
                const [configResponse, featureResponse] = await Promise.all([
                    api.get<SystemConfigResponse>(endpoints.admin.systemConfig),
                    isSuperAdmin
                        ? api.get<unknown>(endpoints.admin.features)
                        : roleId
                            ? api.get<unknown>(endpoints.admin.getRoleFeatures(roleId))
                            : Promise.resolve([]),
                ]);

                const rawFeatures = extractList<unknown>(featureResponse);
                const accessibleFeatures = isSuperAdmin
                    ? normalizeAdminFeatures(rawFeatures)
                    : normalizeRoleFeatures(rawFeatures);
                const target = selectDefaultFeaturePath(
                    accessibleFeatures,
                    configResponse.item?.general?.defaultFeatureId
                );

                if (cancelled) return;
                if (target) {
                    // Use full navigation so target admin route & layout hydrate cleanly without stuck RSC transitions
                    window.location.replace(target);
                    return;
                }

                setShowFallback(true);
                setResolving(false);
            } catch {
                if (!cancelled) {
                    setShowFallback(true);
                    setResolving(false);
                }
            }
        };

        void resolveDefaultPage();

        return () => {
            cancelled = true;
        };
    }, []);

    if (resolving && !showFallback) {
        return (
            <div className="flex min-h-[50vh] items-center justify-center">
                <Spin tip="Đang mở trang mặc định..." />
            </div>
        );
    }

    return (
        <div className="flex min-h-[50vh] items-center justify-center p-4">
            <div className="max-w-lg rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
                <h1 className="text-xl font-semibold text-gray-900">
                    Hệ thống GIS An sinh xã hội
                </h1>
                <p className="mt-2 text-sm text-gray-600">
                    Vui lòng chọn chức năng ở thanh điều hướng bên trái để bắt đầu làm việc, hoặc liên hệ quản trị viên nếu tài khoản chưa được cấp quyền truy cập chức năng.
                </p>
            </div>
        </div>
    );
}
