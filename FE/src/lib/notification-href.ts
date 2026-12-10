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

  const rawHref = metadata.href;
  if (typeof rawHref !== "string") {
    return null;
  }

  const href = rawHref.trim();
  if (!href || !href.startsWith("/") || href.startsWith("//") || href === "/") {
    return null;
  }

  const pathname = href.split(/[?#]/)[0] || "";
  if (isRemovedLegacyPath(pathname)) {
    return null;
  }

  return href;
}
