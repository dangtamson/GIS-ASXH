export function buildPrimaryNavOrder<T>(groups: T[], mainItems: T[]): T[] {
  return [...groups, ...mainItems];
}
