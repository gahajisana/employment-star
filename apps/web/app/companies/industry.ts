/** "FinTech / Digital Banking" belongs to "FinTech", the name filters use. */
export const mainIndustry = (label: string) => label.split("/")[0].trim();

/** Main industries, most companies first. */
export function mainIndustries(labels: string[]) {
  const counts = new Map<string, number>();
  for (const label of labels) {
    const name = mainIndustry(label);
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts]
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .map(([name]) => name);
}
