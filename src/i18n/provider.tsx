"use client";

import * as React from "react";
import { en } from "./dictionaries/en";
import { faAF } from "./dictionaries/fa-AF";
import type { Dictionary, Locale } from "./types";

const LOCALE_STORAGE_KEY = "amc-locale";

const DICTIONARIES: Record<Locale, Dictionary> = {
  en,
  "fa-AF": faAF,
};

interface I18nContextValue {
  locale: Locale;
  dir: "ltr" | "rtl";
  t: Dictionary;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
}

const I18nContext = React.createContext<I18nContextValue | null>(null);

const localeListeners = new Set<() => void>();

function notifyLocaleListeners(): void {
  for (const listener of localeListeners) {
    listener();
  }
}

function readStoredLocale(): Locale {
  if (typeof window === "undefined") return "en";
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === "en" || saved === "fa-AF") {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return "en";
}

function subscribeLocaleStore(onStoreChange: () => void): () => void {
  localeListeners.add(onStoreChange);
  if (typeof window === "undefined") {
    return () => {
      localeListeners.delete(onStoreChange);
    };
  }
  const onStorage = (e: StorageEvent) => {
    if (e.key === LOCALE_STORAGE_KEY) onStoreChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    localeListeners.delete(onStoreChange);
    window.removeEventListener("storage", onStorage);
  };
}

function applyDocumentLocale(locale: Locale): void {
  const dir = locale === "fa-AF" ? "rtl" : "ltr";
  document.documentElement.lang = locale;
  document.documentElement.dir = dir;
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const locale = React.useSyncExternalStore<Locale>(
    subscribeLocaleStore,
    readStoredLocale,
    () => "en"
  );

  React.useEffect(() => {
    applyDocumentLocale(locale);
  }, [locale]);

  const setLocale = React.useCallback((next: Locale) => {
    applyDocumentLocale(next);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
    notifyLocaleListeners();
  }, []);

  const toggleLocale = React.useCallback(() => {
    setLocale(locale === "en" ? "fa-AF" : "en");
  }, [locale, setLocale]);

  const value = React.useMemo<I18nContextValue>(
    () => ({
      locale,
      dir: locale === "fa-AF" ? "rtl" : "ltr",
      t: DICTIONARIES[locale],
      setLocale,
      toggleLocale,
    }),
    [locale, setLocale, toggleLocale]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useT(): I18nContextValue {
  const ctx = React.useContext(I18nContext);
  if (!ctx) {
    throw new Error("useT must be used within an I18nProvider");
  }
  return ctx;
}
