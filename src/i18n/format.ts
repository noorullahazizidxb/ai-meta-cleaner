import type { Locale } from "./types";

export function formatBytes(bytes: number, locale: Locale): string {
  const numFmt = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 1,
  });
  if (bytes < 1024) {
    return `${new Intl.NumberFormat(locale).format(bytes)} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${numFmt.format(kb)} KB`;
  }
  const mb = kb / 1024;
  return `${numFmt.format(mb)} MB`;
}

export function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale).format(value);
}

export function formatPercentDiff(
  beforeBytes: number,
  afterBytes: number,
  locale: Locale
): string {
  if (beforeBytes <= 0) return "0%";
  const diffRatio = (afterBytes - beforeBytes) / beforeBytes;
  return new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 1,
    signDisplay: "exceptZero",
  }).format(diffRatio);
}

export function interpolate(
  template: string,
  vars: Record<string, string | number>,
  locale: Locale
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => {
    const val = vars[key];
    if (val === undefined) return "";
    return typeof val === "number" ? formatNumber(val, locale) : val;
  });
}
