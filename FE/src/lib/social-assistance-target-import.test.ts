import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
    normalizeVietnameseLookupKey,
    parseProgramTargetImportRows
} from "./social-assistance-target-import.ts";

describe("parseProgramTargetImportRows", () => {
    const wards = new Map([
        [normalizeVietnameseLookupKey("Phường Hưng Phú"), { code: "31168", name: "Phường Hưng Phú" }],
        [normalizeVietnameseLookupKey("Xã Giai Xuân"), { code: "31210", name: "Xã Giai Xuân" }]
    ]);

    it("parses Vietnamese Excel headers, coordinates, budget, ward lookup, and dynamic extra columns", () => {
        const result = parseProgramTargetImportRows(
            [
                {
                    "STT": 1,
                    "Tên đối tượng": "Cầu Kênh Rạch Gòi",
                    "Loại đối tượng": "Cầu dân sinh",
                    "Xã / Phường": "Phường Hưng Phú",
                    "Địa chỉ chi tiết": "Khu vực 3, phường Hưng Phú",
                    "Vĩ độ (Latitude)": "10,01245",
                    "Kinh độ (Longitude)": "105,78123",
                    "Kinh phí dự kiến (VNĐ)": "350.000.000",
                    "Đã vận động (VNĐ)": "120000000",
                    "Trạng thái": "Đang kêu gọi",
                    "Chiều dài": "24m",
                    "Chiều rộng": "3,2m"
                }
            ],
            wards
        );

        assert.equal(result.errors.length, 0);
        assert.equal(result.validItems.length, 1);
        const item = result.validItems[0];
        assert.equal(item.name, "Cầu Kênh Rạch Gòi");
        assert.equal(item.targetType, "Cầu dân sinh");
        assert.equal(item.wardCode, "31168");
        assert.equal(item.latitude, 10.01245);
        assert.equal(item.longitude, 105.78123);
        assert.equal(item.estimatedBudget, 350000000);
        assert.equal(item.status, "NEEDING_SUPPORT");
        assert.deepEqual(item.customFields, { "Chiều dài": "24m", "Chiều rộng": "3,2m" });
    });

    it("reports row errors for missing names or invalid coordinates", () => {
        const result = parseProgramTargetImportRows(
            [
                { "Loại đối tượng": "Cầu dân sinh", "Địa chỉ": "Thiếu tên" },
                { "Tên đối tượng": "Cầu lỗi tọa độ", "Vĩ độ": 99.5, "Kinh độ": 105.7 }
            ],
            wards
        );

        assert.equal(result.validItems.length, 0);
        assert.equal(result.errors.length, 2);
    });
});
