"use client";

import { Button, Input, Popconfirm, Tag } from "antd";
import { ArrowDown, ArrowUp, Landmark, Plus, Trash2 } from "lucide-react";
import PoorFundQrUploadField, { type PendingPoorFundQrFile } from "./PoorFundQrUploadField";

export type EditablePoorFundAccount = {
    id: string;
    accountName: string;
    bankName: string;
    accountNumber: string;
    transferNote: string;
    savedQrUrl: string;
    savedQrFileName: string;
    savedQrFileUuid: string;
    pendingQrFile: PendingPoorFundQrFile | null;
    qrRemoved: boolean;
    externalQrUrl: string;
};

const createAccountId = (): string => {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID();
    }
    return `acc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
};

export const createEmptyPoorFundAccount = (): EditablePoorFundAccount => ({
    id: createAccountId(),
    accountName: "",
    bankName: "",
    accountNumber: "",
    transferNote: "",
    savedQrUrl: "",
    savedQrFileName: "",
    savedQrFileUuid: "",
    pendingQrFile: null,
    qrRemoved: false,
    externalQrUrl: ""
});

const parseOneAccount = (raw: Record<string, unknown>, fallbackId: string): EditablePoorFundAccount => {
    const isUploaded = Boolean(raw.qrUploaded);
    const resolvedQrUrl = String(raw.qrImageUrl ?? "");
    return {
        id: String(raw.id ?? "").trim() || fallbackId,
        accountName: String(raw.accountName ?? ""),
        bankName: String(raw.bankName ?? ""),
        accountNumber: String(raw.accountNumber ?? ""),
        transferNote: String(raw.transferNote ?? ""),
        savedQrUrl: isUploaded ? resolvedQrUrl : "",
        savedQrFileName: isUploaded ? String(raw.qrFileName ?? "") : "",
        savedQrFileUuid: isUploaded ? String(raw.qrFileUuid ?? "") : "",
        pendingQrFile: null,
        qrRemoved: false,
        externalQrUrl: isUploaded ? "" : resolvedQrUrl
    };
};

export const parsePoorFundAccountsFromGeneral = (
    general: Record<string, unknown> | null | undefined
): EditablePoorFundAccount[] => {
    const rawList =
        general && Array.isArray(general.poorFundAccounts)
            ? general.poorFundAccounts.filter(
                  (entry): entry is Record<string, unknown> =>
                      Boolean(entry && typeof entry === "object" && !Array.isArray(entry))
              )
            : [];

    if (rawList.length > 0) {
        return rawList.map((item, index) => parseOneAccount(item, `account-${index + 1}`));
    }

    const single =
        general && general.poorFundAccount && typeof general.poorFundAccount === "object" && !Array.isArray(general.poorFundAccount)
            ? (general.poorFundAccount as Record<string, unknown>)
            : null;
    if (single) {
        return [parseOneAccount(single, "primary")];
    }

    return [createEmptyPoorFundAccount()];
};

export const buildPoorFundAccountsPayload = (accounts: EditablePoorFundAccount[]) => {
    const poorFundAccountQrs: Record<
        string,
        { fileName: string; fileContentBase64: string; mimeType: string; fileSize: number }
    > = {};
    const removedPoorFundAccountQrIds: string[] = [];

    const poorFundAccounts = accounts.map((acc) => {
        const trimmedExternal = acc.externalQrUrl.trim();
        if (acc.pendingQrFile) {
            poorFundAccountQrs[acc.id] = {
                fileName: acc.pendingQrFile.fileName,
                fileContentBase64: acc.pendingQrFile.fileContentBase64,
                mimeType: acc.pendingQrFile.mimeType,
                fileSize: acc.pendingQrFile.fileSize
            };
        } else if (acc.qrRemoved || (Boolean(trimmedExternal) && Boolean(acc.savedQrUrl))) {
            removedPoorFundAccountQrIds.push(acc.id);
        }

        return {
            id: acc.id,
            accountName: acc.accountName.trim(),
            bankName: acc.bankName.trim(),
            accountNumber: acc.accountNumber.trim(),
            transferNote: acc.transferNote.trim(),
            qrImageUrl: acc.pendingQrFile ? "" : trimmedExternal,
            qrFileUuid: acc.savedQrFileUuid || undefined,
            qrUploaded: Boolean(acc.pendingQrFile || (!acc.qrRemoved && !trimmedExternal && acc.savedQrUrl))
        };
    });

    return {
        poorFundAccounts,
        poorFundAccount: poorFundAccounts[0] ?? {
            accountName: "",
            bankName: "",
            accountNumber: "",
            transferNote: "",
            qrImageUrl: ""
        },
        poorFundAccountQrs: Object.keys(poorFundAccountQrs).length > 0 ? poorFundAccountQrs : undefined,
        removedPoorFundAccountQrIds: removedPoorFundAccountQrIds.length > 0 ? removedPoorFundAccountQrIds : undefined
    };
};

type Props = {
    accounts: EditablePoorFundAccount[];
    onChange: (next: EditablePoorFundAccount[]) => void;
    compact?: boolean;
};

const MAX_ACCOUNTS = 10;

export default function PoorFundAccountsEditor({ accounts, onChange, compact = false }: Props) {
    const updateAt = (index: number, patch: Partial<EditablePoorFundAccount>) => {
        onChange(accounts.map((item, i) => (i === index ? { ...item, ...patch } : item)));
    };

    const addAccount = () => {
        if (accounts.length >= MAX_ACCOUNTS) return;
        const first = accounts[0];
        onChange([
            ...accounts,
            {
                ...createEmptyPoorFundAccount(),
                accountName: first?.accountName ?? "",
                transferNote: first?.transferNote ?? ""
            }
        ]);
    };

    const removeAt = (index: number) => {
        if (accounts.length <= 1) {
            onChange([createEmptyPoorFundAccount()]);
            return;
        }
        onChange(accounts.filter((_, i) => i !== index));
    };

    const move = (index: number, direction: -1 | 1) => {
        const target = index + direction;
        if (target < 0 || target >= accounts.length) return;
        const next = [...accounts];
        const [moved] = next.splice(index, 1);
        next.splice(target, 0, moved);
        onChange(next);
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-orange-200/80 bg-orange-50/50 px-3.5 py-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <Landmark size={15} className="text-[#b93815]" />
                    <span>
                        Danh sách tài khoản tiếp nhận ủng hộ ({accounts.length}/{MAX_ACCOUNTS})
                    </span>
                </div>
                <Button
                    type="primary"
                    size="small"
                    icon={<Plus size={14} />}
                    disabled={accounts.length >= MAX_ACCOUNTS}
                    onClick={addAccount}
                >
                    Thêm tài khoản
                </Button>
            </div>

            <div className="space-y-4">
                {accounts.map((account, index) => (
                    <div
                        key={account.id}
                        className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-3.5 py-2.5">
                            <div className="flex min-w-0 items-center gap-2">
                                <span className="inline-flex h-6 items-center rounded-md bg-orange-100/80 px-2 text-xs font-bold text-[#93290e]">
                                    Tài khoản #{index + 1}
                                </span>
                                {index === 0 ? (
                                    <Tag color="volcano" className="!m-0 !text-[11px]">
                                        Mặc định
                                    </Tag>
                                ) : null}
                                {account.bankName.trim() ? (
                                    <span className="truncate text-xs font-semibold text-slate-600">
                                        {account.bankName.trim()}
                                    </span>
                                ) : null}
                            </div>
                            <div className="flex items-center gap-1">
                                {accounts.length > 1 ? (
                                    <>
                                        <Button
                                            size="small"
                                            type="text"
                                            aria-label="Đưa lên trên"
                                            disabled={index === 0}
                                            icon={<ArrowUp size={13} />}
                                            onClick={() => move(index, -1)}
                                        />
                                        <Button
                                            size="small"
                                            type="text"
                                            aria-label="Đưa xuống dưới"
                                            disabled={index === accounts.length - 1}
                                            icon={<ArrowDown size={13} />}
                                            onClick={() => move(index, 1)}
                                        />
                                    </>
                                ) : null}
                                <Popconfirm
                                    title={accounts.length <= 1 ? "Xóa trắng thông tin tài khoản này?" : "Xóa tài khoản này khỏi danh sách?"}
                                    okText="Xóa"
                                    cancelText="Hủy"
                                    onConfirm={() => removeAt(index)}
                                >
                                    <Button size="small" type="text" danger aria-label="Xóa tài khoản" icon={<Trash2 size={14} />} />
                                </Popconfirm>
                            </div>
                        </div>

                        <div className="space-y-3 p-3.5">
                            <div className={`grid gap-3 ${compact ? "grid-cols-1" : "grid-cols-1 lg:grid-cols-2"}`}>
                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                                        Ngân hàng / Kho bạc
                                    </label>
                                    <Input
                                        value={account.bankName}
                                        onChange={(e) => updateAt(index, { bankName: e.target.value })}
                                        placeholder="VD: Vietcombank - CN Cần Thơ / Agribank / Kho bạc Nhà nước"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                                        Tên đơn vị thụ hưởng / Chủ tài khoản
                                    </label>
                                    <Input
                                        value={account.accountName}
                                        onChange={(e) => updateAt(index, { accountName: e.target.value })}
                                        placeholder='VD: Ban Vận động Quỹ "Vì người nghèo" TP. Cần Thơ'
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                                        Số tài khoản
                                    </label>
                                    <Input
                                        value={account.accountNumber}
                                        onChange={(e) => updateAt(index, { accountNumber: e.target.value })}
                                        placeholder="VD: 0111000123456"
                                        className="font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                                        Nội dung chuyển khoản gợi ý
                                    </label>
                                    <Input
                                        value={account.transferNote}
                                        onChange={(e) => updateAt(index, { transferNote: e.target.value })}
                                        placeholder="VD: Ung ho Quy Vi nguoi ngheo TP Can Tho"
                                    />
                                </div>
                            </div>

                            <PoorFundQrUploadField
                                savedQrUrl={account.savedQrUrl}
                                savedQrFileName={account.savedQrFileName}
                                pendingFile={account.pendingQrFile}
                                removed={account.qrRemoved}
                                externalUrl={account.externalQrUrl}
                                onSelectFile={(file) =>
                                    updateAt(index, {
                                        pendingQrFile: file,
                                        qrRemoved: false,
                                        externalQrUrl: ""
                                    })
                                }
                                onRemove={() =>
                                    updateAt(index, {
                                        pendingQrFile: null,
                                        qrRemoved: true,
                                        externalQrUrl: ""
                                    })
                                }
                                onExternalUrlChange={(url) =>
                                    updateAt(index, {
                                        externalQrUrl: url,
                                        pendingQrFile: url.trim() ? null : account.pendingQrFile
                                    })
                                }
                            />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
