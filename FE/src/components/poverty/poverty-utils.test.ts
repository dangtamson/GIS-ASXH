import test from "node:test";
import assert from "node:assert/strict";
import {
    householdSupportNeedOptions,
    normalizePovertyFormValue,
    normalizePovertyType,
    povertyTypeColor,
    povertyTypeLabel,
    povertyTypeOptions,
    supportNeedLabel,
} from "./poverty-utils.ts";

test("poverty-utils supports VULNERABLE household type alongside POOR, NEAR_POOR, and NONE", () => {
    const values = povertyTypeOptions.map((item) => item.value);
    assert.deepEqual(values, ["POOR", "NEAR_POOR", "VULNERABLE", "NONE"]);
    assert.equal(normalizePovertyType("VULNERABLE"), "VULNERABLE");
    assert.equal(normalizePovertyType("Hộ khó khăn, yếu thế"), "VULNERABLE");
    assert.equal(normalizePovertyFormValue("VULNERABLE"), "VULNERABLE");
    assert.equal(povertyTypeLabel("VULNERABLE"), "Hộ khó khăn, yếu thế");
    assert.equal(povertyTypeColor("VULNERABLE"), "purple");
});

test("poverty-utils exposes standard household support need options and labels", () => {
    assert.equal(householdSupportNeedOptions.length, 7);
    assert.equal(supportNeedLabel("HOUSING"), "Nhà ở");
    assert.equal(supportNeedLabel("SCHOLARSHIP"), "Học bổng");
    assert.equal(supportNeedLabel("LIVELIHOOD"), "Sinh kế");
    assert.equal(supportNeedLabel("HOLIDAY_GIFTS"), "Quà dịp lễ, Tết");
    assert.equal(supportNeedLabel("HEALTHCARE"), "Khám chữa bệnh");
    assert.equal(supportNeedLabel("PERIODIC_CASH_FOOD"), "Tiền mặt / nhu yếu phẩm định kỳ");
    assert.equal(supportNeedLabel("OTHER"), "Hỗ trợ khác");
});
