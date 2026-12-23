export function parseInboxCursor(value: string | null | undefined) {
  if (!value) return null;
  const separator = value.indexOf("_");
  if (separator < 1) return null;
  const id = value.slice(separator + 1);
  const date = new Date(Number(value.slice(0, separator)));
  return id && Number.isFinite(date.getTime()) ? { date, id } : null;
}
