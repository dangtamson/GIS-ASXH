const REMOVED_LEGACY_PREFIXES = [
  "/nhiem-vu-da-giao",
  "/nhiem-vu-duoc-giao",
  "/danh-gia",
  "/bao-cao"
] as const;

function isRemovedLegacyPath(pathname: string): boolean {
  return REMOVED_LEGACY_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function getNotificationHref(metadata?: Record<string, unknown> | null): string | null {
  if (!metadata || typeof metadata !== "object") {
    return null;
  }

  const rawRequestId = typeof metadata.requestId === "string" ? metadata.requestId.trim() : "";
  const rawHref = metadata.href;

  if (typeof rawHref === "string") {
    const href = rawHref.trim();
    if (href && href.startsWith("/") && !href.startsWith("//") && href !== "/") {
      const pathname = href.split(/[?#]/)[0] || "";
      if (isRemovedLegacyPath(pathname)) {
        return null;
      }
      if (pathname === "/an-sinh/tiep-nhan" && rawRequestId && !href.includes("requestId=")) {
        return `/an-sinh/tiep-nhan?requestId=${encodeURIComponent(rawRequestId)}`;
      }
      return href;
    }
  }

  if (rawRequestId) {
    return `/an-sinh/tiep-nhan?requestId=${encodeURIComponent(rawRequestId)}`;
  }

  return null;
}
