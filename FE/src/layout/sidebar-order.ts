export function buildPrimaryNavOrder<T>(groups: T[], mainItems: T[]): T[] {
  return [...groups, ...mainItems];
}

function normalizeNavPath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed) {
    return "";
  }
  return trimmed.endsWith("/") && trimmed !== "/" ? trimmed.slice(0, -1) : trimmed;
}

export function deduplicateNavSubItemsByPath<T extends { path: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const result: T[] = [];

  for (const item of items) {
    const key = normalizeNavPath(item.path);
    if (!key) {
      result.push(item);
      continue;
    }
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(item);
  }

  return result;
}
