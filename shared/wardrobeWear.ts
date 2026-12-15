import { calendarDate } from "./wardrobeFinancial";
export function ownedWearIds(value: unknown): string[] {
  if (
    !Array.isArray(value) ||
    !value.length ||
    value.length > 50 ||
    value.some(
      (id) => typeof id !== "string" || !/^[a-zA-Z0-9_-]{1,180}$/.test(id),
    )
  )
    throw new Error("Choose valid owned garments for this wear.");
  return [...new Set(value as string[])].sort();
}
/** Normal daily controls share a stable key across screens/retries/relaunches.
 * An explicit additional wear supplies a separately retained action ID. */
export function wearActionKey(
  date: string,
  itemIds: string[],
  actionId?: string,
): string {
  if (!calendarDate(date)) throw new Error("Choose a wear date.");
  const ids = ownedWearIds(itemIds);
  if (actionId !== undefined && !/^[a-zA-Z0-9_-]{8,180}$/.test(actionId))
    throw new Error("Invalid wear action identifier.");
  return actionId ? `action:${actionId}` : `daily:${date}:${ids.join(",")}`;
}
