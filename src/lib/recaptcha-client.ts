export interface GrecaptchaEnterprise {
  ready: (callback: () => void) => void;
  execute: (
    siteKey: string,
    options: { action: string }
  ) => Promise<string>;
}

export interface GrecaptchaGlobal {
  enterprise?: GrecaptchaEnterprise;
}

declare global {
  interface Window {
    grecaptcha?: GrecaptchaGlobal;
  }
}

const RECAPTCHA_SCRIPT_SELECTOR = 'script[data-amc-recaptcha="true"]';

let loadPromise: Promise<void> | null = null;

/**
 * Loads the Google reCAPTCHA Enterprise script once (idempotent).
 * Safe to call multiple times or concurrently; resolves on load or error so callers can fail gracefully.
 */
export function loadRecaptchaEnterprise(siteKey: string): Promise<void> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return Promise.resolve();
  }

  const trimmedKey = siteKey.trim();
  if (!trimmedKey) return Promise.resolve();
  if (window.grecaptcha?.enterprise) return Promise.resolve();
  if (loadPromise) return loadPromise;

  const existing = document.querySelector<HTMLScriptElement>(
    RECAPTCHA_SCRIPT_SELECTOR
  );
  if (existing) {
    loadPromise = new Promise<void>((resolve) => {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => {
          loadPromise = null;
          resolve();
        },
        { once: true }
      );
    });
    return loadPromise;
  }

  loadPromise = new Promise<void>((resolve) => {
    const script = document.createElement("script");
    script.src = `https://www.google.com/recaptcha/enterprise.js?render=${encodeURIComponent(
      trimmedKey
    )}`;
    script.async = true;
    script.defer = true;
    script.dataset.amcRecaptcha = "true";
    script.onload = () => resolve();
    script.onerror = () => {
      loadPromise = null;
      resolve();
    };
    document.head.appendChild(script);
  });

  return loadPromise;
}

/**
 * Ensures reCAPTCHA Enterprise is loaded and executes an action to obtain a token.
 * Returns undefined if unavailable or execution fails.
 */
export async function executeRecaptcha(
  siteKey: string,
  action = "feedback"
): Promise<string | undefined> {
  const trimmedKey = siteKey.trim();
  if (!trimmedKey) return undefined;

  await loadRecaptchaEnterprise(trimmedKey);
  const enterprise = window.grecaptcha?.enterprise;
  if (!enterprise) return undefined;

  return new Promise<string | undefined>((resolve) => {
    try {
      enterprise.ready(() => {
        enterprise
          .execute(trimmedKey, { action })
          .then((token) => resolve(token || undefined))
          .catch(() => resolve(undefined));
      });
    } catch {
      resolve(undefined);
    }
  });
}

/** Resets cached loader state for isolated unit tests. */
export function resetRecaptchaLoaderForTest(): void {
  loadPromise = null;
}
