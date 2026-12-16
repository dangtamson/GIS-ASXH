import fs from "node:fs";
import path from "node:path";
import { and, asc, eq, inArray } from "drizzle-orm";
import {
  accounts,
  features,
  organizations,
  permissions,
  roleFeatures,
  rolePermissions,
  roles,
  wards,
  workspaceFeatures,
  workspaceMemberships
} from "../src/schema.ts";
import { db } from "../src/services/db/drizzle.ts";
import { getSupabaseAdmin } from "../src/services/supabase.ts";

const CAN_THO_WORKSPACE_ID = "f3933a6a-015a-4254-b61d-97c7750e2f56";
const CAN_THO_PROVINCE_CODE = "92";
const ROOT_ORG_ID = "79c934d4-77b1-4381-8c9e-5797aac7a106";

type RoleBlueprint = {
  code: string;
  name: string;
  description: string;
  permissionCodes: string[];
  featureCodes: string[];
};

const POVERTY_FULL_PERMS = [
  "poverty.dashboard.read",
  "poverty.household.view",
  "poverty.household.create",
  "poverty.household.update",
  "poverty.household.delete",
  "poverty.household.import",
  "poverty.household.export",
  "poverty.household.detail.view",
  "poverty.household.detail.update",
  "poverty.map.read",
  "poverty.map.create_household",
  "poverty.map.update_position",
  "poverty.report.read",
  "poverty.report.export",
  "poverty.ward_overview.view",
  "poverty.ward_overview.create",
  "poverty.ward_overview.update",
  "poverty.ward_overview.delete",
  "poverty.ward_area.view",
  "poverty.ward_area.create",
  "poverty.ward_area.update",
  "poverty.ward_area.delete"
];

const POVERTY_READ_PERMS = [
  "poverty.dashboard.read",
  "poverty.household.view",
  "poverty.household.detail.view",
  "poverty.household.export",
  "poverty.map.read",
  "poverty.report.read",
  "poverty.report.export",
  "poverty.ward_overview.view",
  "poverty.ward_area.view"
];

const SOCIAL_ASSISTANCE_FULL_PERMS = [
  "social_assistance.program.view",
  "social_assistance.program.manage",
  "social_assistance.request.view",
  "social_assistance.request.review",
  "social_assistance.pledge.view",
  "social_assistance.pledge.reconcile",
  "social_assistance.allocation.view",
  "social_assistance.allocation.manage",
  "social_assistance.portal.manage",
  "social_assistance.publication.manage",
  "social_assistance.report.read",
  "social_assistance.distribution_batch.view",
  "social_assistance.distribution_batch.manage",
  "social_assistance.distribution_batch.publish",
  "social_assistance.beneficiary.view",
  "social_assistance.beneficiary.manage"
];

const ROLE_BLUEPRINTS: RoleBlueprint[] = [
  {
    code: "CITY_ADMIN",
    name: "Quản trị cấp Thành phố",
    description:
      "Quản trị vận hành toàn diện cấp Thành phố Cần Thơ: quản lý chương trình vận động, yêu cầu hỗ trợ, phân công 103 xã/phường, công văn, ủng hộ, hộ nghèo, đơn vị và người dùng trong phạm vi thành phố.",
    permissionCodes: [
      ...POVERTY_FULL_PERMS,
      ...SOCIAL_ASSISTANCE_FULL_PERMS,
      "organization.view",
      "organization.create",
      "organization.update",
      "organization.delete",
      "admin.account.view",
      "admin.account.create",
      "admin.account.update",
      "admin.rbac.view",
      "admin.rbac.create",
      "admin.rbac.update",
      "admin.rbac.delete",
      "workspace.view",
      "workspace.read",
      "workspace.member.view",
      "workspace.member.read",
      "workspace.member.create",
      "workspace.member.update",
      "workspace.member.delete",
      "workspace.member.manage",
      "category.view",
      "category.create",
      "category.update",
      "category.delete",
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
      "audit.read"
    ],
    featureCodes: [
      "dashboard.poor.holdhouse.3d",
      "poverty.dashboard",
      "poverty.household",
      "social_assistance_dashboard",
      "social_assistance_programs",
      "social_assistance_intake",
      "social_assistance_pledges",
      "social_assistance_allocations",
      "overty.year-overviews",
      "categories_organization",
      "user_management",
      "permissions",
      "workspace_membership",
      "system_config",
      "security_policy",
      "system_logs"
    ]
  },
  {
    code: "CITY_ASXH_OFFICER",
    name: "Cán bộ An sinh xã hội cấp Thành phố",
    description:
      "Chuyên viên vận hành nghiệp vụ An sinh xã hội cấp Thành phố Cần Thơ: chương trình vận động, tin tức triển khai, đối tượng, công văn hỗ trợ, đối soát ủng hộ, phân công yêu cầu hỗ trợ và theo dõi dữ liệu hộ nghèo toàn thành phố.",
    permissionCodes: [
      ...POVERTY_READ_PERMS,
      ...SOCIAL_ASSISTANCE_FULL_PERMS,
      "organization.view",
      "category.view",
      "document.view",
      "file.view",
      "file.create",
      "file.update",
      "file.delete",
      "notification.view",
      "notification.create",
      "notification.update"
    ],
    featureCodes: [
      "dashboard.poor.holdhouse.3d",
      "poverty.dashboard",
      "poverty.household",
      "social_assistance_dashboard",
      "social_assistance_programs",
      "social_assistance_intake",
      "social_assistance_pledges",
      "social_assistance_allocations"
    ]
  },
  {
    code: "CITY_LEADER",
    name: "Lãnh đạo cấp Thành phố (Giám sát)",
    description:
      "Lãnh đạo cấp Thành phố theo dõi, giám sát số liệu điều hành hộ nghèo, bản đồ số và các hoạt động an sinh xã hội trên toàn địa bàn TP. Cần Thơ (chế độ xem & xuất báo cáo).",
    permissionCodes: [
      ...POVERTY_READ_PERMS,
      "social_assistance.program.view",
      "social_assistance.request.view",
      "social_assistance.pledge.view",
      "social_assistance.allocation.view",
      "social_assistance.report.read",
      "social_assistance.distribution_batch.view",
      "organization.view",
      "category.view",
      "file.view",
      "notification.view",
      "notification.update"
    ],
    featureCodes: [
      "dashboard.poor.holdhouse.3d",
      "poverty.dashboard",
      "poverty.household",
      "social_assistance_dashboard",
      "social_assistance_programs",
      "social_assistance_intake",
      "social_assistance_pledges",
      "social_assistance_allocations"
    ]
  },
  {
    code: "WARD_ADMIN",
    name: "Quản trị cấp Xã/Phường",
    description:
      "Quản trị vận hành cấp Xã/Phường (cô lập dữ liệu trong phạm vi xã/phường được giao): quản lý hộ nghèo/cận nghèo/yếu thế, thông tin chung & ấp/khu vực, tiếp nhận & xử lý yêu cầu hỗ trợ được phân công, quản lý đơn vị và cán bộ thuộc xã/phường.",
    permissionCodes: [
      "poverty.dashboard.read",
      "poverty.household.view",
      "poverty.household.create",
      "poverty.household.update",
      "poverty.household.delete",
      "poverty.household.import",
      "poverty.household.export",
      "poverty.household.detail.view",
      "poverty.household.detail.update",
      "poverty.map.read",
      "poverty.map.create_household",
      "poverty.map.update_position",
      "poverty.report.read",
      "poverty.report.export",
      "poverty.ward_overview.view",
      "poverty.ward_overview.create",
      "poverty.ward_overview.update",
      "poverty.ward_area.view",
      "poverty.ward_area.create",
      "poverty.ward_area.update",
      "poverty.ward_area.delete",
      "social_assistance.request.view",
      "social_assistance.request.review",
      "social_assistance.report.read",
      "organization.view",
      "organization.create",
      "organization.update",
      "admin.account.view",
      "admin.account.create",
      "admin.account.update",
      "admin.rbac.view",
      "category.view",
      "file.view",
      "file.create",
      "file.update",
      "file.delete",
      "notification.view",
      "notification.update"
    ],
    featureCodes: [
      "dashboard.poor.holdhouse.3d",
      "poverty.dashboard",
      "poverty.household",
      "social_assistance_dashboard",
      "social_assistance_intake",
      "overty.year-overviews",
      "categories_organization",
      "user_management"
    ]
  },
  {
    code: "WARD_STAFF",
    name: "Cán bộ chuyên môn cấp Xã/Phường",
    description:
      "Cán bộ chuyên môn/khảo sát cấp Xã/Phường (cô lập dữ liệu trong phạm vi xã/phường): cập nhật hồ sơ hộ nghèo, tọa độ bản đồ và xử lý yêu cầu hỗ trợ ASXH được phân công.",
    permissionCodes: [
      "poverty.dashboard.read",
      "poverty.household.view",
      "poverty.household.create",
      "poverty.household.update",
      "poverty.household.detail.view",
      "poverty.household.detail.update",
      "poverty.map.read",
      "poverty.map.create_household",
      "poverty.map.update_position",
      "poverty.report.read",
      "poverty.ward_overview.view",
      "poverty.ward_area.view",
      "social_assistance.request.view",
      "social_assistance.request.review",
      "category.view",
      "file.view",
      "file.create",
      "file.update",
      "notification.view",
      "notification.update"
    ],
    featureCodes: [
      "dashboard.poor.holdhouse.3d",
      "poverty.dashboard",
      "poverty.household",
      "social_assistance_intake"
    ]
  }
];

function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .trim();
}

function getArgValue(flag: string): string | null {
  const index = process.argv.indexOf(flag);
  if (index === -1 || index + 1 >= process.argv.length) return null;
  return process.argv[index + 1] ?? null;
}

async function listAllSupabaseUsersByEmail(): Promise<Map<string, string>> {
  const supabaseAdmin = getSupabaseAdmin();
  const map = new Map<string, string>();
  let page = 1;
  const perPage = 200;

  while (true) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage });
    if (error) {
      throw new Error(`Failed to list Supabase auth users: ${error.message}`);
    }
    const users = data?.users ?? [];
    for (const user of users) {
      if (user.email && user.id) {
        map.set(user.email.trim().toLowerCase(), user.id);
      }
    }
    if (users.length < perPage) break;
    page += 1;
  }
  return map;
}

async function upsertRolesAndPermissions(): Promise<Map<string, number>> {
  const allPerms = await db.select({ id: permissions.id, code: permissions.code }).from(permissions);
  const permIdByCode = new Map<string, number>();
  for (const p of allPerms) {
    if (p.code) permIdByCode.set(p.code, p.id);
  }

  const wsFeatureRows = await db
    .select({ uuid: features.uuid, code: features.code })
    .from(features)
    .innerJoin(workspaceFeatures, eq(workspaceFeatures.featureId, features.uuid))
    .where(eq(workspaceFeatures.workspaceId, CAN_THO_WORKSPACE_ID));
  const featureIdByCode = new Map<string, string>();
  for (const f of wsFeatureRows) {
    if (f.code) featureIdByCode.set(f.code, f.uuid);
  }

  const roleIdByCode = new Map<string, number>();

  for (const blueprint of ROLE_BLUEPRINTS) {
    const [existing] = await db
      .select({ id: roles.id })
      .from(roles)
      .where(and(eq(roles.workspaceId, CAN_THO_WORKSPACE_ID), eq(roles.code, blueprint.code)))
      .limit(1);

    let roleId: number;
    if (existing) {
      await db
        .update(roles)
        .set({ name: blueprint.name, description: blueprint.description })
        .where(eq(roles.id, existing.id));
      roleId = existing.id;
    } else {
      const [created] = await db
        .insert(roles)
        .values({
          workspaceId: CAN_THO_WORKSPACE_ID,
          code: blueprint.code,
          name: blueprint.name,
          description: blueprint.description
        })
        .returning({ id: roles.id });
      if (!created) throw new Error(`Failed to create role ${blueprint.code}`);
      roleId = created.id;
    }

    roleIdByCode.set(blueprint.code, roleId);

    const permissionIds: number[] = [];
    const missingPerms: string[] = [];
    for (const code of blueprint.permissionCodes) {
      const id = permIdByCode.get(code);
      if (id) permissionIds.push(id);
      else missingPerms.push(code);
    }
    if (missingPerms.length > 0) {
      console.warn(`[WARN] Role ${blueprint.code} missing permission codes in DB: ${missingPerms.join(", ")}`);
    }

    await db.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId));
    if (permissionIds.length > 0) {
      await db
        .insert(rolePermissions)
        .values([...new Set(permissionIds)].map((permissionId) => ({ roleId, permissionId })))
        .onConflictDoNothing();
    }

    const featureIds: string[] = [];
    const missingFeatures: string[] = [];
    for (const code of blueprint.featureCodes) {
      const uuid = featureIdByCode.get(code);
      if (uuid) featureIds.push(uuid);
      else missingFeatures.push(code);
    }
    if (missingFeatures.length > 0) {
      console.warn(`[WARN] Role ${blueprint.code} missing feature codes in workspace: ${missingFeatures.join(", ")}`);
    }

    await db.delete(roleFeatures).where(eq(roleFeatures.roleId, roleId));
    if (featureIds.length > 0) {
      await db
        .insert(roleFeatures)
        .values([...new Set(featureIds)].map((featureId) => ({ roleId, featureId })))
        .onConflictDoNothing();
    }

    console.log(
      `[ROLE] ${blueprint.code} (id=${roleId}): ${permissionIds.length} permissions, ${featureIds.length} menu features`
    );
  }

  return roleIdByCode;
}

async function ensureAllWardOrganizations(): Promise<
  Array<{
    wardCode: string;
    wardName: string;
    wardFullName: string;
    orgId: string;
    orgName: string;
    orgCode: string;
    created: boolean;
  }>
> {
  const canThoWards = await db
    .select({
      code: wards.code,
      name: wards.name,
      fullName: wards.fullName
    })
    .from(wards)
    .where(eq(wards.provinceCode, CAN_THO_PROVINCE_CODE))
    .orderBy(asc(wards.code));

  const existingOrgs = await db
    .select()
    .from(organizations)
    .where(eq(organizations.workspaceId, CAN_THO_WORKSPACE_ID));

  // Prefer existing orgs directly under ROOT_ORG_ID for each wardCode
  const existingWardOrgByCode = new Map<string, (typeof existingOrgs)[number]>();
  for (const org of existingOrgs) {
    if (!org.wardCode) continue;
    const prev = existingWardOrgByCode.get(org.wardCode);
    if (!prev || org.parentId === ROOT_ORG_ID) {
      existingWardOrgByCode.set(org.wardCode, org);
    }
  }

  const results: Array<{
    wardCode: string;
    wardName: string;
    wardFullName: string;
    orgId: string;
    orgName: string;
    orgCode: string;
    created: boolean;
  }> = [];

  let sortOrder = 10;
  for (const ward of canThoWards) {
    sortOrder += 1;
    const wardFullName = (ward.fullName || ward.name).trim();
    const existing = existingWardOrgByCode.get(ward.code);
    if (existing) {
      results.push({
        wardCode: ward.code,
        wardName: ward.name,
        wardFullName,
        orgId: existing.uuid,
        orgName: existing.name,
        orgCode: existing.code || `UBND_${slugify(ward.name).toUpperCase()}`,
        created: false
      });
      continue;
    }

    const orgName = `UBND ${wardFullName}`;
    const orgCode = `UBND_${slugify(ward.name).toUpperCase()}_${ward.code}`;
    const [created] = await db
      .insert(organizations)
      .values({
        workspaceId: CAN_THO_WORKSPACE_ID,
        name: orgName,
        code: orgCode,
        parentId: ROOT_ORG_ID,
        provinceCode: CAN_THO_PROVINCE_CODE,
        wardCode: ward.code,
        status: true,
        sort_order: sortOrder,
        isRoot: false
      })
      .returning();

    if (!created) throw new Error(`Failed to create organization for ward ${ward.code}`);
    results.push({
      wardCode: ward.code,
      wardName: ward.name,
      wardFullName,
      orgId: created.uuid,
      orgName: created.name,
      orgCode: created.code || orgCode,
      created: true
    });
  }

  const newlyCreatedCount = results.filter((r) => r.created).length;
  console.log(`[ORGS] Total Can Tho wards: ${results.length} (reused ${results.length - newlyCreatedCount}, created ${newlyCreatedCount})`);
  return results;
}

type ProvisionAccountSpec = {
  level: "CITY" | "WARD";
  email: string;
  password: string;
  fullName: string;
  roleCode: string;
  roleName: string;
  organizationId: string;
  organizationName: string;
  wardCode: string | null;
  wardFullName: string | null;
  isAdmin: boolean;
};

type ProvisionAccountResult = ProvisionAccountSpec & {
  accountId: string;
  action: "created" | "updated";
};

async function upsertSingleAccount(
  spec: ProvisionAccountSpec,
  roleId: number,
  supabaseUsersByEmail: Map<string, string>
): Promise<ProvisionAccountResult> {
  const supabaseAdmin = getSupabaseAdmin();
  const normalizedEmail = spec.email.trim().toLowerCase();
  let authUserId = supabaseUsersByEmail.get(normalizedEmail);
  let action: "created" | "updated" = "updated";

  if (authUserId) {
    const { error } = await supabaseAdmin.auth.admin.updateUserById(authUserId, {
      password: spec.password,
      email_confirm: true,
      user_metadata: { fullName: spec.fullName }
    });
    if (error) {
      throw new Error(`Supabase updateUserById failed for ${normalizedEmail}: ${error.message}`);
    }
  } else {
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email: normalizedEmail,
      password: spec.password,
      email_confirm: true,
      user_metadata: { fullName: spec.fullName }
    });
    if (error || !data?.user?.id) {
      throw new Error(`Supabase createUser failed for ${normalizedEmail}: ${error?.message || "no user id"}`);
    }
    authUserId = data.user.id;
    supabaseUsersByEmail.set(normalizedEmail, authUserId);
    action = "created";
  }

  const [existingAcc] = await db
    .select({ uuid: accounts.uuid })
    .from(accounts)
    .where(eq(accounts.uuid, authUserId))
    .limit(1);

  if (existingAcc) {
    await db
      .update(accounts)
      .set({
        email: normalizedEmail,
        fullName: spec.fullName,
        status: "active",
        isSuperAdmin: false,
        passwordChangeRequired: false
      })
      .where(eq(accounts.uuid, authUserId));
  } else {
    // Check if an orphan DB row with same email exists with a different UUID
    const [existingByEmail] = await db
      .select({ uuid: accounts.uuid })
      .from(accounts)
      .where(eq(accounts.email, normalizedEmail))
      .limit(1);
    if (existingByEmail) {
      throw new Error(`Account email conflict in DB for ${normalizedEmail}: DB uuid=${existingByEmail.uuid} vs Auth uuid=${authUserId}`);
    }

    await db.insert(accounts).values({
      uuid: authUserId,
      email: normalizedEmail,
      fullName: spec.fullName,
      status: "active",
      isSuperAdmin: false,
      passwordChangeRequired: false
    });
  }

  await db
    .insert(workspaceMemberships)
    .values({
      accountId: authUserId,
      workspaceId: CAN_THO_WORKSPACE_ID,
      organizationId: spec.organizationId,
      roleId,
      isAdmin: spec.isAdmin,
      status: true
    })
    .onConflictDoUpdate({
      target: [workspaceMemberships.workspaceId, workspaceMemberships.accountId],
      set: {
        organizationId: spec.organizationId,
        roleId,
        isAdmin: spec.isAdmin,
        status: true
      }
    });

  return {
    ...spec,
    accountId: authUserId,
    action
  };
}

function validatePasswordPolicy(label: string, password: string): void {
  const ok =
    password.length >= 8 &&
    password.length <= 15 &&
    /[a-z]/.test(password) &&
    /[A-Z]/.test(password) &&
    /\d/.test(password) &&
    /[^A-Za-z0-9]/.test(password);
  if (!ok) {
    throw new Error(
      `${label} does not satisfy Can Tho security policy (8-15 chars, upper, lower, digit, special char)`
    );
  }
}

async function main() {
  const cityPassword = process.env.CITY_ADMIN_PASSWORD?.trim();
  const wardPassword = process.env.WARD_ADMIN_PASSWORD?.trim();
  if (!cityPassword || !wardPassword) {
    throw new Error("Please set CITY_ADMIN_PASSWORD and WARD_ADMIN_PASSWORD environment variables.");
  }
  validatePasswordPolicy("CITY_ADMIN_PASSWORD", cityPassword);
  validatePasswordPolicy("WARD_ADMIN_PASSWORD", wardPassword);

  const exportJsonPath = getArgValue("--export-json");
  const exportCsvPath = getArgValue("--export-csv");

  const [rootOrg] = await db
    .select()
    .from(organizations)
    .where(and(eq(organizations.uuid, ROOT_ORG_ID), eq(organizations.workspaceId, CAN_THO_WORKSPACE_ID)))
    .limit(1);
  if (!rootOrg) {
    throw new Error(`Root organization ${ROOT_ORG_ID} not found in workspace ${CAN_THO_WORKSPACE_ID}`);
  }

  console.log("1. Upserting standardized City & Ward roles, permissions, and menu features...");
  const roleIdByCode = await upsertRolesAndPermissions();

  console.log("2. Ensuring all 103 ward organizations under UBND Thành Phố Cần Thơ...");
  const wardOrgs = await ensureAllWardOrganizations();

  console.log("3. Fetching existing Supabase Auth users...");
  const supabaseUsersByEmail = await listAllSupabaseUsersByEmail();
  console.log(`   Found ${supabaseUsersByEmail.size} existing Supabase Auth users.`);

  const roleNameByCode = new Map(ROLE_BLUEPRINTS.map((r) => [r.code, r.name]));

  const citySpecs: ProvisionAccountSpec[] = [
    {
      level: "CITY",
      email: "quantri.tpcantho@cantho.gov.vn",
      password: cityPassword,
      fullName: "Quản trị hệ thống TP. Cần Thơ",
      roleCode: "CITY_ADMIN",
      roleName: roleNameByCode.get("CITY_ADMIN")!,
      organizationId: rootOrg.uuid,
      organizationName: rootOrg.name,
      wardCode: null,
      wardFullName: "Toàn Thành phố Cần Thơ (103 xã/phường)",
      isAdmin: true
    },
    {
      level: "CITY",
      email: "mttq.tpcantho@cantho.gov.vn",
      password: cityPassword,
      fullName: "Quản trị Ủy ban MTTQ Việt Nam TP. Cần Thơ",
      roleCode: "CITY_ADMIN",
      roleName: roleNameByCode.get("CITY_ADMIN")!,
      organizationId: rootOrg.uuid,
      organizationName: rootOrg.name,
      wardCode: null,
      wardFullName: "Toàn Thành phố Cần Thơ (103 xã/phường)",
      isAdmin: true
    },
    {
      level: "CITY",
      email: "asxh.tpcantho@cantho.gov.vn",
      password: cityPassword,
      fullName: "Cán bộ An sinh xã hội TP. Cần Thơ",
      roleCode: "CITY_ASXH_OFFICER",
      roleName: roleNameByCode.get("CITY_ASXH_OFFICER")!,
      organizationId: rootOrg.uuid,
      organizationName: rootOrg.name,
      wardCode: null,
      wardFullName: "Toàn Thành phố Cần Thơ (103 xã/phường)",
      isAdmin: false
    },
    {
      level: "CITY",
      email: "lanhdao.tpcantho@cantho.gov.vn",
      password: cityPassword,
      fullName: "Lãnh đạo TP. Cần Thơ (Theo dõi & Giám sát)",
      roleCode: "CITY_LEADER",
      roleName: roleNameByCode.get("CITY_LEADER")!,
      organizationId: rootOrg.uuid,
      organizationName: rootOrg.name,
      wardCode: null,
      wardFullName: "Toàn Thành phố Cần Thơ (103 xã/phường)",
      isAdmin: false
    }
  ];

  const slugCounts = new Map<string, number>();
  const wardBaseSlugs = wardOrgs.map((w) => {
    const isPhuong = /^ph[uư][oơờ]ng/i.test(w.wardFullName);
    const prefix = isPhuong ? "phuong" : "xa";
    const base = `${prefix}.${slugify(w.wardName)}`;
    slugCounts.set(base, (slugCounts.get(base) || 0) + 1);
    return { w, base };
  });

  const wardSpecs: ProvisionAccountSpec[] = wardBaseSlugs.map(({ w, base }) => {
    const finalLocal = (slugCounts.get(base) || 0) > 1 ? `${base}.${w.wardCode}` : base;
    return {
      level: "WARD",
      email: `${finalLocal}@cantho.gov.vn`,
      password: wardPassword,
      fullName: `Quản trị ${w.wardFullName}`,
      roleCode: "WARD_ADMIN",
      roleName: roleNameByCode.get("WARD_ADMIN")!,
      organizationId: w.orgId,
      organizationName: w.orgName,
      wardCode: w.wardCode,
      wardFullName: w.wardFullName,
      isAdmin: true
    };
  });

  const allSpecs = [...citySpecs, ...wardSpecs];
  console.log(`4. Provisioning ${allSpecs.length} accounts (${citySpecs.length} City + ${wardSpecs.length} Ward)...`);

  const results: ProvisionAccountResult[] = [];
  const BATCH_SIZE = 5;
  for (let i = 0; i < allSpecs.length; i += BATCH_SIZE) {
    const batch = allSpecs.slice(i, i + BATCH_SIZE);
    const batchResults = await Promise.all(
      batch.map((spec) => {
        const roleId = roleIdByCode.get(spec.roleCode);
        if (!roleId) throw new Error(`Missing roleId for ${spec.roleCode}`);
        return upsertSingleAccount(spec, roleId, supabaseUsersByEmail);
      })
    );
    results.push(...batchResults);
    if ((i + BATCH_SIZE) % 25 === 0 || i + BATCH_SIZE >= allSpecs.length) {
      console.log(`   Processed ${Math.min(i + BATCH_SIZE, allSpecs.length)} / ${allSpecs.length}`);
    }
  }

  const createdCount = results.filter((r) => r.action === "created").length;
  const updatedCount = results.filter((r) => r.action === "updated").length;
  console.log(`[DONE] Provisioned ${results.length} accounts (created=${createdCount}, updated=${updatedCount}).`);

  if (exportJsonPath) {
    fs.mkdirSync(path.dirname(exportJsonPath), { recursive: true });
    fs.writeFileSync(exportJsonPath, JSON.stringify(results, null, 2), "utf8");
    console.log(`[EXPORT] JSON written to ${exportJsonPath}`);
  }

  if (exportCsvPath) {
    fs.mkdirSync(path.dirname(exportCsvPath), { recursive: true });
    const escapeCsv = (val: string | null | undefined) => {
      const s = String(val ?? "");
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const header = [
      "STT",
      "Cap",
      "Ma_Xa_Phuong",
      "Ten_Dia_Ban",
      "Don_Vi",
      "Ho_Ten",
      "Email_Dang_Nhap",
      "Mat_Khau_Khoi_Tao",
      "Ma_Nhom_Quyen",
      "Ten_Nhom_Quyen",
      "Trang_Thai"
    ].join(",");
    const lines = results.map((r, idx) =>
      [
        idx + 1,
        r.level === "CITY" ? "Cấp Thành phố" : "Cấp Xã/Phường",
        r.wardCode ?? "92",
        r.wardFullName ?? "",
        r.organizationName,
        r.fullName,
        r.email,
        r.password,
        r.roleCode,
        r.roleName,
        r.action === "created" ? "Tạo mới" : "Đã cập nhật"
      ]
        .map((v) => escapeCsv(String(v)))
        .join(",")
    );
    // Add UTF-8 BOM for Excel Vietnamese compatibility
    fs.writeFileSync(exportCsvPath, `\uFEFF${header}\n${lines.join("\n")}\n`, "utf8");
    console.log(`[EXPORT] CSV written to ${exportCsvPath}`);
  }

  process.exit(0);
}

main().catch((err) => {
  console.error("[ERROR]", err);
  process.exit(1);
});
