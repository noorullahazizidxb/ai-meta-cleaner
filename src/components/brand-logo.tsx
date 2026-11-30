"use client";

import { cn } from "@/lib/utils";

export type BrandLogoVariant = "header" | "footer" | "mark";

interface BrandLogoProps {
  variant: BrandLogoVariant;
  alt?: string;
  /** Visible accessible label rendered next to the square mark on <640px in header mode. */
  mobileLabel?: string;
  className?: string;
}

interface ThemeSwappedImgProps {
  lightSrc: string;
  darkSrc: string;
  lightWidth: number;
  darkWidth: number;
  height: number;
  alt: string;
  className?: string;
}

function ThemeSwappedImg({
  lightSrc,
  darkSrc,
  lightWidth,
  darkWidth,
  height,
  alt,
  className,
}: ThemeSwappedImgProps) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={lightSrc}
        alt={alt}
        width={lightWidth}
        height={height}
        className={cn("block dark:hidden", className)}
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={darkSrc}
        alt={alt}
        width={darkWidth}
        height={height}
        className={cn("hidden dark:block", className)}
      />
    </>
  );
}

const DEFAULT_ALT = "AI Meta Cleaner — DevMinds";

export function BrandLogo({
  variant,
  alt = DEFAULT_ALT,
  mobileLabel,
  className,
}: BrandLogoProps) {
  if (variant === "mark") {
    return (
      <span className={cn("inline-flex shrink-0 items-center", className)}>
        <ThemeSwappedImg
          lightSrc="/logo.svg"
          darkSrc="/logo-dark.svg"
          lightWidth={32}
          darkWidth={32}
          height={32}
          alt={alt}
          className="size-8 shrink-0"
        />
      </span>
    );
  }

  if (variant === "footer") {
    return (
      <span dir="ltr" className={cn("inline-flex shrink-0 items-center", className)}>
        <ThemeSwappedImg
          lightSrc="/ai-meta-cleaner-light.svg"
          darkSrc="/ai-meta-cleaner-dark.svg"
          lightWidth={408}
          darkWidth={379}
          height={32}
          alt={alt}
          className="h-7 w-auto max-w-full sm:h-8"
        />
      </span>
    );
  }

  return (
    <span className={cn("inline-flex min-w-0 items-center", className)}>
      {/* Narrow screens (<640px): square mark + concise visible accessible name */}
      <span className="inline-flex min-w-0 items-center gap-2.5 sm:hidden">
        <ThemeSwappedImg
          lightSrc="/logo.svg"
          darkSrc="/logo-dark.svg"
          lightWidth={32}
          darkWidth={32}
          height={32}
          alt={mobileLabel ? "" : alt}
          className="size-8 shrink-0"
        />
        {mobileLabel ? (
          <span className="truncate text-sm font-semibold tracking-tight text-foreground">
            {mobileLabel}
          </span>
        ) : null}
      </span>

      {/* Wide screens (>=640px): full DevMinds wordmark lockup, no duplicate text */}
      <span dir="ltr" className="hidden items-center sm:inline-flex">
        <ThemeSwappedImg
          lightSrc="/logo-wordmark.svg"
          darkSrc="/logo-wordmark-dark.svg"
          lightWidth={358}
          darkWidth={359}
          height={32}
          alt={alt}
          className="h-8 w-auto shrink-0"
        />
      </span>
    </span>
  );
}
