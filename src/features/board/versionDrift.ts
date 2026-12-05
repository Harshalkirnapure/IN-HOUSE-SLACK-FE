/**
 * The version a form was filled from versus the version the board now holds.
 * Versions only ever increase, so any difference means the fields on screen are
 * older than the server's copy — worth telling the user before they type.
 */
export function hasVersionDrift(
  liveVersion: number | null | undefined,
  loadedVersion: number | null | undefined,
): boolean {
  if (typeof liveVersion !== 'number' || typeof loadedVersion !== 'number') return false;

  return liveVersion !== loadedVersion;
}
