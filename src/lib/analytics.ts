export type AnalyticsEventName = "files_added" | "clean_completed";

export interface AnalyticsEventParams {
  count: number;
}

declare global {
  interface Window {
    gtag?: (
      command: "event" | "config" | "js",
      targetOrName: string | Date,
      params?: Record<string, unknown>
    ) => void;
    dataLayer?: unknown[];
  }
}

export function getGaId(): string | undefined {
  const id = process.env.NEXT_PUBLIC_GA_ID?.trim();
  return id ? id : undefined;
}

/**
 * Fires privacy-safe GA4 count-only events. Never transmits filenames or metadata.
 * No-ops safely when NEXT_PUBLIC_GA_ID is unset or gtag is not loaded.
 */
export function track(
  eventName: AnalyticsEventName,
  params: AnalyticsEventParams,
  gaId: string | undefined = getGaId()
): boolean {
  if (!gaId) return false;
  if (typeof window === "undefined") return false;
  if (typeof window.gtag !== "function") return false;

  const safeCount = Math.max(0, Math.floor(params.count));
  window.gtag("event", eventName, { count: safeCount });
  return true;
}
