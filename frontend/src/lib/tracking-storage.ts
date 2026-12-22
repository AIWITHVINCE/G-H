const STORAGE_KEY = "water-station-tracking-codes";
const TRACKING_CODE_PATTERN = /^WRS-[A-Z0-9]{12}$/;
const MAX_SAVED_CODES = 5;

export function getRememberedTrackingCodes(): string[] {
  const savedValue = window.localStorage.getItem(STORAGE_KEY);
  if (savedValue === null) {
    return [];
  }

  let parsedValue: unknown;
  try {
    parsedValue = JSON.parse(savedValue);
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error("Saved tracking codes could not be read on this device.");
    }
    throw error;
  }

  if (
    !Array.isArray(parsedValue) ||
    !parsedValue.every(
      (trackingCode) =>
        typeof trackingCode === "string" && TRACKING_CODE_PATTERN.test(trackingCode),
    )
  ) {
    throw new Error("Saved tracking codes are invalid on this device.");
  }

  return parsedValue;
}

export function rememberTrackingCode(trackingCode: string): void {
  if (!TRACKING_CODE_PATTERN.test(trackingCode)) {
    throw new Error("The tracking code has an invalid format.");
  }
  const savedCodes = getRememberedTrackingCodes();
  const updatedCodes = [
    trackingCode,
    ...savedCodes.filter((savedCode) => savedCode !== trackingCode),
  ].slice(0, MAX_SAVED_CODES);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedCodes));
}
