import { HttpErrors, HttpStatusCode } from "@/helpers/Http.ts";
import { asyncHandler } from "@/helpers/request.ts";
import { apiResponse } from "@/helpers/response.ts";
import { accounts, files, systemConfigs } from "@/schema.ts";
import { db } from "@/services/db/drizzle.ts";
import { and, eq, inArray, isNull } from "drizzle-orm";
import crypto from "node:crypto";
import type { Request, Response } from "express";
import nodemailer from "nodemailer";
import { z } from "zod";
import { getFilesForEntity, uploadFilesForEntity } from "@/handlers/admin/resources/shared/fileAttachments.ts";
import { getSupabaseAdmin } from "@/services/supabase.ts";

const POOR_FUND_QR_ENTITY_TYPE = "poor_fund_qr";
const POOR_FUND_QR_BUCKETS = ["public-assets", "documents", "files"] as const;

const signStoragePath = async (filePath: string): Promise<string | null> => {
  const [bucket, ...rest] = filePath.split("/");
  const storagePath = rest.join("/");
  if (!bucket || !storagePath) return null;
  try {
    const supabaseAdmin = getSupabaseAdmin();
    const { data, error } = await supabaseAdmin.storage.from(bucket).createSignedUrl(storagePath, 3600);
    if (error || !data?.signedUrl) return null;
    return data.signedUrl;
  } catch {
    return null;
  }
};

const uploadPoorFundQrFile = async (
  workspaceId: string,
  attachment: z.infer<typeof poorFundQrAttachmentSchema>,
  uploadedBy?: string
): Promise<{ uuid: string; filePath: string; fileName: string }> => {
  let lastUploadError: unknown = null;
  for (const bucket of POOR_FUND_QR_BUCKETS) {
    try {
      const uploaded = await uploadFilesForEntity({
        attachments: [
          {
            ...attachment,
            storageBucket: bucket
          }
        ],
        entityId: workspaceId,
        entityType: POOR_FUND_QR_ENTITY_TYPE,
        defaultUploadedBy: uploadedBy
      });
      if (uploaded[0]) {
        return {
          uuid: uploaded[0].uuid,
          filePath: uploaded[0].filePath,
          fileName: attachment.fileName
        };
      }
    } catch (uploadError) {
      lastUploadError = uploadError;
    }
  }
  throw lastUploadError instanceof Error
    ? lastUploadError
    : HttpErrors.InternalError("Không thể tải ảnh mã QR lên hệ thống lưu trữ");
};

const isSignedStorageUrl = (url: unknown): boolean =>
  String(url ?? "").includes("/storage/v1/object/sign/");

const attachPoorFundQrPreview = async (
  workspaceId: string,
  general: Record<string, unknown>
): Promise<Record<string, unknown>> => {
  const uploadedQrFiles = await getFilesForEntity({
    entityType: POOR_FUND_QR_ENTITY_TYPE,
    entityId: workspaceId
  });
  const fileByUuid = new Map(uploadedQrFiles.map((f) => [f.uuid, f]));
  const latestQrFile = uploadedQrFiles[0];

  const signForAccount = async (
    raw: Record<string, unknown>,
    allowLatestFallback: boolean
  ): Promise<Record<string, unknown>> => {
    const fileUuid = String(raw.qrFileUuid ?? "").trim();
    const matchedFile = (fileUuid ? fileByUuid.get(fileUuid) : undefined) ?? (allowLatestFallback ? latestQrFile : undefined);
    if (matchedFile) {
      const signedUrl = await signStoragePath(matchedFile.filePath);
      if (signedUrl) {
        return {
          ...raw,
          qrImageUrl: signedUrl,
          qrFileName: matchedFile.fileName,
          qrFileUuid: matchedFile.uuid,
          qrUploaded: true
        };
      }
    }
    return {
      ...raw,
      qrImageUrl: isSignedStorageUrl(raw.qrImageUrl) ? "" : String(raw.qrImageUrl ?? ""),
      qrUploaded: false
    };
  };

  const rawAccounts = Array.isArray(general.poorFundAccounts)
    ? general.poorFundAccounts.filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === "object" && !Array.isArray(entry)))
    : [];

  if (rawAccounts.length > 0) {
    const resolvedAccounts = await Promise.all(
      rawAccounts.map((acc, index) =>
        signForAccount(
          {
            ...acc,
            id: String(acc.id ?? "").trim() || `account-${index + 1}`
          },
          index === 0 && !acc.qrFileUuid && Boolean(acc.qrUploaded)
        )
      )
    );
    return {
      ...general,
      poorFundAccounts: resolvedAccounts,
      poorFundAccount: resolvedAccounts[0]
    };
  }

  const poorFund = asSection(general.poorFundAccount);
  const resolvedSingle = await signForAccount(
    {
      ...poorFund,
      id: String(poorFund.id ?? "").trim() || "primary"
    },
    true
  );
  const hasSingleData = Boolean(
    String(resolvedSingle.accountName ?? "").trim() ||
    String(resolvedSingle.bankName ?? "").trim() ||
    String(resolvedSingle.accountNumber ?? "").trim() ||
    String(resolvedSingle.transferNote ?? "").trim() ||
    String(resolvedSingle.qrImageUrl ?? "").trim()
  );

  return {
    ...general,
    poorFundAccount: resolvedSingle,
    poorFundAccounts: hasSingleData ? [resolvedSingle] : []
  };
};

const isEmptyObject = (obj: unknown): boolean =>
  Boolean(obj && typeof obj === "object" && !Array.isArray(obj) && Object.keys(obj).length === 0);

const systemConfigSectionSchema = z.record(z.string(), z.unknown());

const poorFundQrAttachmentSchema = z.object({
  fileName: z.string().trim().min(1),
  fileContentBase64: z.string().min(1),
  mimeType: z.string().trim().max(150).optional(),
  fileSize: z.number().int().nonnegative().optional()
});

const updateSystemConfigSchema = z
  .object({
    general: systemConfigSectionSchema.optional(),
    sso: systemConfigSectionSchema.optional(),
    email: systemConfigSectionSchema.optional(),
    smartReader: systemConfigSectionSchema.optional(),
    openaiConfig: systemConfigSectionSchema.optional(),
    securityPolicy: systemConfigSectionSchema.optional(),
    poorFundQr: poorFundQrAttachmentSchema.optional(),
    removePoorFundQr: z.boolean().optional(),
    poorFundAccountQrs: z.record(z.string(), poorFundQrAttachmentSchema).optional(),
    removedPoorFundAccountQrIds: z.array(z.string()).optional()
  })
  .refine(
    (value) =>
      value.general !== undefined ||
      value.sso !== undefined ||
      value.email !== undefined ||
      value.smartReader !== undefined ||
      value.openaiConfig !== undefined ||
      value.securityPolicy !== undefined ||
      value.poorFundQr !== undefined ||
      value.removePoorFundQr !== undefined ||
      value.poorFundAccountQrs !== undefined ||
      value.removedPoorFundAccountQrIds !== undefined,
    {
      message: "At least one config section is required"
    }
  );

const emailConfigSchema = z.object({
  senderName: z.string().trim().min(1),
  senderEmail: z.email(),
  replyTo: z.union([z.email(), z.literal("")]).optional(),
  smtpHost: z.string().trim().min(1),
  smtpPort: z.coerce.number().int().min(1).max(65535),
  username: z.string().trim().optional(),
  password: z.string().optional(),
  useTls: z.boolean().default(true),
  useSsl: z.boolean().optional(),
  allowInvalidCert: z.boolean().optional()
});

const testEmailRequestSchema = z.object({
  recipient: z.email(),
  subject: z.string().trim().max(255).optional(),
  body: z.string().trim().max(5000).optional(),
  email: z.record(z.string(), z.unknown()).optional()
});

function asSection(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  return value as Record<string, unknown>;
}

function mergeEmailConfig(
  existing: Record<string, unknown>,
  incoming?: Record<string, unknown>
): Record<string, unknown> {
  if (!incoming) {
    return existing;
  }

  return {
    ...existing,
    ...incoming
  };
}

export const getSystemConfigAdmin = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const workspaceId = req.workspaceId?.trim();
  if (!workspaceId) {
    const response = apiResponse.error(HttpErrors.MissingParameter("x-workspace-id header"));
    res.status(response.code).send(response);
    return;
  }

  let isPermit = false;

  if(req.accountId) {
    const [user] = await db.select().from(accounts).where(
      and(
        eq(accounts.uuid, req.accountId),
        eq(accounts.status, 'active'),
        eq(accounts.isLocked, false)
      )
    ).limit(1);

    if(user && user.isSuperAdmin)
      isPermit = true;
  }

  const [item] = await db.select().from(systemConfigs).where(eq(systemConfigs.workspaceId, workspaceId)).limit(1);
  const resolvedGeneral = await attachPoorFundQrPreview(workspaceId, asSection(item?.general));

  const response = apiResponse.success(
    HttpStatusCode.OK,
    {
      item: {
        workspaceId,
        general: resolvedGeneral,
        sso: isPermit ? asSection(item?.sso) : undefined,
        email: isPermit ? asSection(item?.email) : undefined,
        smartReader: isPermit ? asSection(item?.smartReader) : undefined,
        openaiConfig: isPermit ? asSection(item?.openaiConfig) : undefined,
        securityPolicy: asSection(item?.securityPolicy)
      }
    },
    "System config retrieved successfully"
  );

  res.status(response.code).send(response);
});

export const upsertSystemConfigAdmin = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const workspaceId = req.workspaceId?.trim();
  if (!workspaceId) {
    const response = apiResponse.error(HttpErrors.MissingParameter("x-workspace-id header"));
    res.status(response.code).send(response);
    return;
  }

  const parsed = updateSystemConfigSchema.safeParse(req.body);
  if (!parsed.success) {
    const response = apiResponse.error(HttpErrors.ValidationFailed(parsed.error.message));
    res.status(response.code).send(response);
    return;
  }

  const favicon = req.body.favicon;

  const [existing] = await db.select().from(systemConfigs).where(eq(systemConfigs.workspaceId, workspaceId)).limit(1);

  if (existing && favicon && favicon?.fileContentBase64) {

    if (existing?.general.favicon) {
      await db
        .update(files)
        .set({ deletedAt: new Date() })
        .where(and(eq(files.entityType, "systemConfigs"), eq(files.entityId, existing.uuid), isNull(files.deletedAt)));
    }
    await uploadFilesForEntity({
      attachments: [
        {
          ...favicon,
          storageBucket: "public-assets"
        }
      ],
      entityId: existing?.uuid,
      entityType: "favicon"
    });
  }

  const uploadedFavicon = existing
    ? await getFilesForEntity({ entityType: "favicon", entityId: existing.uuid })
    : undefined;

  const payload = parsed.data;

  const nextGeneral: Record<string, unknown> =
    payload.general && !isEmptyObject(payload.general)
      ? { ...payload.general }
      : { ...asSection(existing?.general) };

  const existingGeneral = asSection(existing?.general);
  const incomingHasMultiAccounts = Array.isArray(nextGeneral.poorFundAccounts);

  if (incomingHasMultiAccounts) {
    const existingRawList = Array.isArray(existingGeneral.poorFundAccounts)
      ? existingGeneral.poorFundAccounts.filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === "object" && !Array.isArray(entry)))
      : Object.keys(asSection(existingGeneral.poorFundAccount)).length > 0
        ? [asSection(existingGeneral.poorFundAccount)]
        : [];
    const existingById = new Map<string, Record<string, unknown>>();
    existingRawList.forEach((acc, idx) => {
      const id = String(acc.id ?? "").trim() || (idx === 0 ? "primary" : `account-${idx + 1}`);
      existingById.set(id, acc);
    });

    const removedQrIdSet = new Set((payload.removedPoorFundAccountQrIds ?? []).map((id) => String(id).trim()));
    const incomingQrs = payload.poorFundAccountQrs ?? {};
    const incomingRawList = (nextGeneral.poorFundAccounts as unknown[])
      .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === "object" && !Array.isArray(entry)))
      .slice(0, 10);

    const fileUuidsToSoftDelete = new Set<string>();
    const keptAccountIds = new Set<string>();
    const normalizedAccounts: Record<string, unknown>[] = [];

    for (const rawAcc of incomingRawList) {
      const id = String(rawAcc.id ?? "").trim() || crypto.randomUUID();
      keptAccountIds.add(id);
      const prev = existingById.get(id) ?? {};
      const prevFileUuid = String(prev.qrFileUuid ?? "").trim();

      const mergedAcc: Record<string, unknown> = {
        id,
        accountName: String(rawAcc.accountName ?? "").trim(),
        bankName: String(rawAcc.bankName ?? "").trim(),
        accountNumber: String(rawAcc.accountNumber ?? "").trim(),
        transferNote: String(rawAcc.transferNote ?? "").trim(),
        qrImageUrl: isSignedStorageUrl(rawAcc.qrImageUrl) ? "" : String(rawAcc.qrImageUrl ?? "").trim()
      };

      const pendingQr = incomingQrs[id];
      const wantsRemoveQr = removedQrIdSet.has(id) || (Boolean(mergedAcc.qrImageUrl) && !pendingQr);

      if (pendingQr) {
        if (prevFileUuid) fileUuidsToSoftDelete.add(prevFileUuid);
        const uploaded = await uploadPoorFundQrFile(workspaceId, pendingQr, req.accountId || undefined);
        mergedAcc.qrFileUuid = uploaded.uuid;
        mergedAcc.qrFilePath = uploaded.filePath;
        mergedAcc.qrFileName = uploaded.fileName;
        mergedAcc.qrUploaded = true;
        mergedAcc.qrImageUrl = "";
      } else if (wantsRemoveQr) {
        if (prevFileUuid) fileUuidsToSoftDelete.add(prevFileUuid);
        mergedAcc.qrUploaded = false;
      } else if (prev.qrUploaded && prevFileUuid) {
        mergedAcc.qrFileUuid = prevFileUuid;
        mergedAcc.qrFilePath = prev.qrFilePath;
        mergedAcc.qrFileName = prev.qrFileName;
        mergedAcc.qrUploaded = true;
        mergedAcc.qrImageUrl = "";
      } else {
        mergedAcc.qrUploaded = false;
      }

      normalizedAccounts.push(mergedAcc);
    }

    // Soft-delete QR files belonging to deleted accounts
    for (const [oldId, oldAcc] of existingById.entries()) {
      if (!keptAccountIds.has(oldId)) {
        const oldUuid = String(oldAcc.qrFileUuid ?? "").trim();
        if (oldUuid) fileUuidsToSoftDelete.add(oldUuid);
      }
    }

    if (fileUuidsToSoftDelete.size > 0) {
      await db
        .update(files)
        .set({ deletedAt: new Date() })
        .where(
          and(
            eq(files.entityType, POOR_FUND_QR_ENTITY_TYPE),
            eq(files.entityId, workspaceId),
            inArray(files.uuid, [...fileUuidsToSoftDelete]),
            isNull(files.deletedAt)
          )
        );
    }

    nextGeneral.poorFundAccounts = normalizedAccounts;
    nextGeneral.poorFundAccount = normalizedAccounts[0] ?? {
      accountName: "",
      bankName: "",
      accountNumber: "",
      transferNote: "",
      qrImageUrl: "",
      qrUploaded: false
    };
  } else {
    // Legacy single poorFundAccount path
    if (payload.removePoorFundQr || payload.poorFundQr) {
      await db
        .update(files)
        .set({ deletedAt: new Date() })
        .where(
          and(
            eq(files.entityType, POOR_FUND_QR_ENTITY_TYPE),
            eq(files.entityId, workspaceId),
            isNull(files.deletedAt)
          )
        );
    }

    let uploadedQrMeta: { uuid: string; filePath: string; fileName: string } | null = null;
    if (payload.poorFundQr) {
      uploadedQrMeta = await uploadPoorFundQrFile(workspaceId, payload.poorFundQr, req.accountId || undefined);
    }

    const existingPoorFund = asSection(existingGeneral.poorFundAccount);
    const incomingPoorFund = asSection(nextGeneral.poorFundAccount);
    const mergedPoorFund: Record<string, unknown> = {
      ...existingPoorFund,
      ...incomingPoorFund
    };
    if (uploadedQrMeta) {
      mergedPoorFund.qrFileUuid = uploadedQrMeta.uuid;
      mergedPoorFund.qrFilePath = uploadedQrMeta.filePath;
      mergedPoorFund.qrFileName = uploadedQrMeta.fileName;
      mergedPoorFund.qrUploaded = true;
      mergedPoorFund.qrImageUrl = "";
    } else if (payload.removePoorFundQr) {
      delete mergedPoorFund.qrFileUuid;
      delete mergedPoorFund.qrFilePath;
      delete mergedPoorFund.qrFileName;
      mergedPoorFund.qrUploaded = false;
      if (!String(incomingPoorFund.qrImageUrl ?? "").trim()) {
        mergedPoorFund.qrImageUrl = "";
      }
    } else if (mergedPoorFund.qrUploaded && isSignedStorageUrl(incomingPoorFund.qrImageUrl)) {
      mergedPoorFund.qrImageUrl = "";
    }
    if (Object.keys(mergedPoorFund).length > 0) {
      nextGeneral.poorFundAccount = mergedPoorFund;
    }
  }

  const nextSso = payload.sso && !isEmptyObject(payload.sso) ? payload.sso : asSection(existing?.sso);

  const nextEmail = payload.email && !isEmptyObject(payload.email) ? payload.email : asSection(existing?.email);

  const nextSmartReader = payload.smartReader && !isEmptyObject(payload.smartReader) ? payload.smartReader : asSection(existing?.smartReader);

  const nextOpenaiConfig =
    payload.openaiConfig && !isEmptyObject(payload.openaiConfig)
      ? payload.openaiConfig
      : asSection(existing?.openaiConfig);

  const nextSecurityPolicy =
    payload.securityPolicy && !isEmptyObject(payload.securityPolicy)
      ? payload.securityPolicy
      : asSection(existing?.securityPolicy);

  nextGeneral.favicon = uploadedFavicon?.[0] || nextGeneral.favicon;

  const [item] = await db
    .insert(systemConfigs)
    .values({
      workspaceId,
      general: nextGeneral,
      sso: nextSso,
      email: nextEmail,
      smartReader: nextSmartReader,
      openaiConfig: nextOpenaiConfig,
      securityPolicy: nextSecurityPolicy,
      updatedBy: req.accountId || null
    })
    .onConflictDoUpdate({
      target: systemConfigs.workspaceId,
      set: {
        general: nextGeneral,
        sso: nextSso,
        email: nextEmail,
        smartReader: nextSmartReader,
        openaiConfig: nextOpenaiConfig,
        securityPolicy: nextSecurityPolicy,
        updatedBy: req.accountId || null,
        updatedAt: new Date()
      }
    })
    .returning();

  if (!item) {
    throw new Error("Unable to save system config");
  }

  const resolvedGeneral = await attachPoorFundQrPreview(workspaceId, asSection(item.general));
  const response = apiResponse.success(
    HttpStatusCode.OK,
    { item: { ...item, general: resolvedGeneral } },
    "System config saved successfully"
  );
  res.status(response.code).send(response);
});

export const testSystemConfigEmailAdmin = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const workspaceId = req.workspaceId?.trim();
  if (!workspaceId) {
    const response = apiResponse.error(HttpErrors.MissingParameter("x-workspace-id header"));
    res.status(response.code).send(response);
    return;
  }

  const parsed = testEmailRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    const response = apiResponse.error(HttpErrors.ValidationFailed(parsed.error.message));
    res.status(response.code).send(response);
    return;
  }

  const [config] = await db.select().from(systemConfigs).where(eq(systemConfigs.workspaceId, workspaceId)).limit(1);
  const mergedEmailConfig = mergeEmailConfig(asSection(config?.email), parsed.data.email);

  const parsedEmailConfig = emailConfigSchema.safeParse(mergedEmailConfig);
  if (!parsedEmailConfig.success) {
    const response = apiResponse.error(
      HttpErrors.ValidationFailed("Email config is invalid. Please check SMTP settings before testing.")
    );
    res.status(response.code).send(response);
    return;
  }

  const emailConfig = parsedEmailConfig.data;
  const secure = emailConfig.useSsl ?? emailConfig.smtpPort === 465;

  const transporter = nodemailer.createTransport({
    host: emailConfig.smtpHost,
    port: emailConfig.smtpPort,
    secure,
    auth:
      emailConfig.username && emailConfig.password
        ? {
            user: emailConfig.username,
            pass: emailConfig.password
          }
        : undefined,
    requireTLS: emailConfig.useTls,
    tls: {
      rejectUnauthorized: !(emailConfig.allowInvalidCert ?? false)
    }
  });

  await transporter.verify();

  const testSubject = parsed.data.subject || "[TEST] Kiem tra cau hinh SMTP";
  const testBody =
    parsed.data.body ||
    "Day la email test tu chuc nang Cau hinh he thong. Neu ban nhan duoc email nay, cau hinh SMTP da hoat dong.";

  const sent = await transporter.sendMail({
    from: `${emailConfig.senderName} <${emailConfig.senderEmail}>`,
    to: parsed.data.recipient,
    replyTo: emailConfig.replyTo || undefined,
    subject: testSubject,
    text: testBody,
    html: `<p>${testBody.replace(/\n/g, "<br/>")}</p>`
  });

  const response = apiResponse.success(
    HttpStatusCode.OK,
    {
      messageId: sent.messageId,
      accepted: sent.accepted,
      rejected: sent.rejected
    },
    "Test email sent successfully"
  );
  res.status(response.code).send(response);
});
