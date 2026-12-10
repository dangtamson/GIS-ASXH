import test from "node:test";
import assert from "node:assert/strict";
import { filterCommandCenterResults } from "./command-center-utils.ts";

const sampleMarkers = [
    {
        id: "h1",
        code: "HN-001",
        headFullName: "Nguyễn Văn An",
        address: "Đường 30/4, Ninh Kiều",
        wardCode: "31117",
        wardName: "Phường An Khánh",
        areaId: "a1",
        areaName: "Khu vực 1",
        povertyType: "POOR",
    },
    {
        id: "h2",
        code: "CN-002",
        headFullName: "Trần Thị Bình",
        address: "Ấp Mỹ Phước",
        wardCode: "31120",
        wardName: "Phường Hưng Lợi",
        areaId: "a2",
        areaName: "Khu vực 2",
        povertyType: "NEAR_POOR",
    },
];

const samplePrograms = [
    {
        id: "p1",
        title: "Hỗ trợ nhà Đại đoàn kết 2026",
        publicDescription: "Xây mới và sửa chữa nhà ở cho hộ nghèo",
        category: "HOUSING",
    },
    {
        id: "p2",
        title: "Học bổng tiếp sức đến trường",
        publicDescription: "Hỗ trợ học sinh khó khăn",
        category: "EDUCATION",
    },
];

test("filterCommandCenterResults returns empty results before user clicks Search", () => {
    const result = filterCommandCenterResults({
        markers: sampleMarkers,
        programs: samplePrograms,
        searchText: "Nguyễn",
        hasSearched: false,
    });

    assert.deepEqual(result.households, []);
    assert.deepEqual(result.programs, []);
});

test("filterCommandCenterResults filters households and ASXH programs after Search is triggered", () => {
    const byKeyword = filterCommandCenterResults({
        markers: sampleMarkers,
        programs: samplePrograms,
        searchText: "nhà",
        hasSearched: true,
    });
    assert.equal(byKeyword.households.length, 0);
    assert.deepEqual(byKeyword.programs.map((p) => p.id), ["p1"]);

    const byWardAndName = filterCommandCenterResults({
        markers: sampleMarkers,
        programs: samplePrograms,
        searchText: "an",
        wardCode: "31117",
        hasSearched: true,
    });
    assert.deepEqual(byWardAndName.households.map((h) => h.id), ["h1"]);

    const byWardOnly = filterCommandCenterResults({
        markers: sampleMarkers,
        programs: samplePrograms,
        wardCode: "31120",
        hasSearched: true,
    });
    assert.deepEqual(byWardOnly.households.map((h) => h.id), ["h2"]);
    assert.equal(byWardOnly.programs.length, 2);
});
