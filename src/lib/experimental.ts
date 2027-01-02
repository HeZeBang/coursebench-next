/**
 * Experimental feature flags.
 *
 * The `/feed` discovery page is exposed as an experimental feature without
 * replacing the main `/` course catalog homepage. It defaults to enabled on
 * `feat/feed-homepage` and can be disabled via environment variable
 * `NEXT_PUBLIC_ENABLE_FEED_EXPERIMENTAL=false` (or `0`).
 */

function parseBooleanFlag(value: string | undefined, defaultValue: boolean): boolean {
  if (value === undefined || value === "") return defaultValue;
  const normalized = value.trim().toLowerCase();
  if (normalized === "0" || normalized === "false" || normalized === "off" || normalized === "no") {
    return false;
  }
  if (normalized === "1" || normalized === "true" || normalized === "on" || normalized === "yes") {
    return true;
  }
  return defaultValue;
}

export function isFeedExperimentalEnabled(): boolean {
  return parseBooleanFlag(
    process.env.NEXT_PUBLIC_ENABLE_FEED_EXPERIMENTAL ?? process.env.ENABLE_FEED_EXPERIMENTAL,
    true,
  );
}
