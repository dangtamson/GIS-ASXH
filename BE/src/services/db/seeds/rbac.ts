import { logger } from "@/helpers/index.ts";
import { resolvePermissionLabelVi } from "@/helpers/permissionLabels.ts";
import { permissions, rolePermissions, roles } from "@/schema.ts";
import { db } from "@/services/db/drizzle.ts";
import { inArray } from "drizzle-orm";

const defaultRoles = [
  { code: "admin", name: "Quản trị viên", description: "Quản trị không gian làm việc" },
  { code: "user", name: "Người dùng", description: "Thành viên tiêu chuẩn của không gian làm việc" },
  { code: "owner", name: "Chủ sở hữu", description: "Vai trò chủ sở hữu tài nguyên" }
] as const;

const defaultPermissionCodes = [
  "workspace.read",
  "workspace.view",
  "workspace.create",
  "workspace.update",
  "workspace.delete",
  "workspace.member.read",
  "workspace.member.view",
  "workspace.member.create",
  "workspace.member.update",
  "workspace.member.delete",
  "workspace.member.manage",
  "document.view",
  "document.create",
  "document.update",
  "document.delete",
  "file.view",
  "file.create",
  "file.update",
  "file.delete",
  "notification.view",
  "notification.create",
  "notification.update",
  "notification.delete",
  "organization.view",
  "organization.create",
  "organization.update",
  "organization.delete",
  "category.view",
  "category.create",
  "category.update",
  "category.delete",
  "audit.read",
  "admin.account.view",
  "admin.account.create",
  "admin.account.update",
  "admin.account.delete",
  "admin.rbac.view",
  "admin.rbac.create",
  "admin.rbac.update",
  "admin.rbac.delete",
  "poverty.household.view",
  "poverty.household.create",
  "poverty.household.update",
  "poverty.household.delete",
  "poverty.household.import",
  "poverty.household.export",
  "poverty.household.detail.view",
  "poverty.household.detail.update",
  "poverty.ward_overview.view",
  "poverty.ward_overview.create",
  "poverty.ward_overview.update",
  "poverty.ward_overview.delete",
  "poverty.ward_area.view",
  "poverty.ward_area.create",
  "poverty.ward_area.update",
  "poverty.ward_area.delete",
  "poverty.map.read",
  "poverty.map.create_household",
  "poverty.map.update_position",
  "poverty.dashboard.read",
  "poverty.report.read",
  "poverty.report.export",
  "social_assistance.request.view",
  "social_assistance.request.create",
  "social_assistance.request.review",
  "social_assistance.program.view",
  "social_assistance.program.manage",
  "social_assistance.pledge.view",
  "social_assistance.pledge.reconcile",
  "social_assistance.allocation.view",
  "social_assistance.allocation.manage",
  "social_assistance.distribution_batch.view",
  "social_assistance.distribution_batch.manage",
  "social_assistance.distribution_batch.publish",
  "social_assistance.beneficiary.view",
  "social_assistance.beneficiary.manage",
  "social_assistance.report.read",
  "social_assistance.publication.manage",
  "social_assistance.portal.manage"
] as const;

const defaultPermissions = defaultPermissionCodes.map((code) => {
  const label = resolvePermissionLabelVi(code);
  return {
    code,
    name: label.name,
    description: label.description
  };
});

const defaultRolePermissionMatrix: ReadonlyArray<{ roleCode: string; permissionCodes: readonly string[] }> = [
  {
    roleCode: "admin",
    permissionCodes: defaultPermissions.map((permission) => permission.code)
  },
  {
    roleCode: "user",
    permissionCodes: [
      "workspace.read",
      "workspace.member.read",
      "document.view",
      "file.view",
      "notification.view"
    ]
  },
  {
    roleCode: "owner",
    permissionCodes: ["workspace.read", "document.view", "file.view"]
  }
];

export async function seedRbacDefaults(): Promise<void> {
  logger.info("🔐 Seeding default RBAC data...");

  await db.insert(roles).values([...defaultRoles]).onConflictDoNothing({ target: roles.code });
  await db.insert(permissions).values([...defaultPermissions]).onConflictDoNothing({ target: permissions.code });

  const roleRows = await db
    .select({ id: roles.id, code: roles.code })
    .from(roles)
    .where(inArray(roles.code, defaultRoles.map((role) => role.code)));

  const permissionRows = await db
    .select({ id: permissions.id, code: permissions.code })
    .from(permissions)
    .where(inArray(permissions.code, defaultPermissions.map((permission) => permission.code)));

  const roleIdByCode = new Map(roleRows.map((role) => [role.code, role.id]));
  const permissionIdByCode = new Map(permissionRows.map((permission) => [permission.code, permission.id]));

  const rolePermissionRows = defaultRolePermissionMatrix.flatMap(({ roleCode, permissionCodes }) => {
    const roleId = roleIdByCode.get(roleCode);
    if (!roleId) return [];

    return permissionCodes
      .map((permissionCode) => {
        const permissionId = permissionIdByCode.get(permissionCode);
        if (!permissionId) return null;
        return {
          roleId,
          permissionId
        };
      })
      .filter((row): row is { roleId: number; permissionId: number } => row !== null);
  });

  if (rolePermissionRows.length > 0) {
    await db
      .insert(rolePermissions)
      .values(rolePermissionRows)
      .onConflictDoNothing({ target: [rolePermissions.roleId, rolePermissions.permissionId] });
  }

  logger.info(
    {
      roles: defaultRoles.length,
      permissions: defaultPermissions.length,
      rolePermissions: rolePermissionRows.length
    },
    "✅ Default RBAC seed completed"
  );
}
