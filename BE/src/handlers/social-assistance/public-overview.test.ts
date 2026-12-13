import { describe, expect, it } from "vitest";
import {
  maskPublicBeneficiaryRows,
  resolvePoorFundAccountConfig
} from "./public-overview.repository.ts";

describe("Phase 5 public overview & PII masking helpers", () => {
  it("masks beneficiary records to fullName, wardName, areaName, and supportItemName without PII", () => {
    const masked = maskPublicBeneficiaryRows([
      {
        id: "b1",
        fullName: "Nguyễn Văn A",
        wardName: "Phường An Khánh",
        areaName: "Khu vực 1",
        supportItemName: "Quà Tết 2026",
        citizenId: "092090123456",
        phone: "0909123456",
        address: "123 Đường 30/4"
      } as never
    ]);

    expect(masked).toEqual([
      {
        id: "b1",
        fullName: "Nguyễn Văn A",
        wardName: "Phường An Khánh",
        areaName: "Khu vực 1",
        supportItemName: "Quà Tết 2026"
      }
    ]);
    expect("citizenId" in (masked[0] ?? {})).toBe(false);
    expect("phone" in (masked[0] ?? {})).toBe(false);
    expect("address" in (masked[0] ?? {})).toBe(false);
  });

  it("resolves poorFundAccount from system_configs general json with safe defaults", () => {
    const fallback = resolvePoorFundAccountConfig(null);
    expect(fallback.accountName).toContain("Vì người nghèo");

    const custom = resolvePoorFundAccountConfig({
      poorFundAccount: {
        accountName: "Quỹ Vì người nghèo TP. Cần Thơ",
        bankName: "Vietcombank Chi nhánh Cần Thơ",
        accountNumber: "0111000123456",
        transferNote: "Ung ho Quy Vi nguoi ngheo",
        qrImageUrl: "https://example.com/qr.png"
      }
    });
    expect(custom).toEqual({
      accountName: "Quỹ Vì người nghèo TP. Cần Thơ",
      bankName: "Vietcombank Chi nhánh Cần Thơ",
      accountNumber: "0111000123456",
      transferNote: "Ung ho Quy Vi nguoi ngheo",
      qrImageUrl: "https://example.com/qr.png"
    });

    const uploadedOverride = resolvePoorFundAccountConfig(
      { poorFundAccount: { qrImageUrl: "https://example.com/old.png" } },
      "https://storage.example.com/signed-qr.png"
    );
    expect(uploadedOverride.qrImageUrl).toBe("https://storage.example.com/signed-qr.png");
  });
});
