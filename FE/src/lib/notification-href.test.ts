import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { getNotificationHref } from "./notification-href.ts";

describe("getNotificationHref", () => {
  it("returns null for historical taskId metadata without navigating to deleted task routes", () => {
    assert.equal(getNotificationHref({ taskId: "123" }), null);
    assert.equal(getNotificationHref({ task_id: "456" }), null);
    assert.equal(getNotificationHref(null), null);
    assert.equal(getNotificationHref(undefined), null);
  });

  it("accepts safe internal paths including poverty and social assistance routes", () => {
    assert.equal(getNotificationHref({ href: "/an-sinh/tiep-nhan" }), "/an-sinh/tiep-nhan");
    assert.equal(getNotificationHref({ href: "/bao-cao-ho-ngheo" }), "/bao-cao-ho-ngheo");
    assert.equal(getNotificationHref({ href: "/ho-ngheo/123" }), "/ho-ngheo/123");
  });

  it("rejects external, protocol-relative, root, and deleted legacy task/report paths", () => {
    const rejected = [
      "",
      "/",
      "https://evil.test",
      "//evil.test/path",
      "/nhiem-vu-da-giao",
      "/nhiem-vu-da-giao/123",
      "/nhiem-vu-duoc-giao/1/2",
      "/danh-gia",
      "/danh-gia/1",
      "/bao-cao",
      "/bao-cao/tong-hop-theo-don-vi"
    ];

    for (const href of rejected) {
      assert.equal(getNotificationHref({ href }), null, `expected null for href=${href}`);
    }
  });
});
