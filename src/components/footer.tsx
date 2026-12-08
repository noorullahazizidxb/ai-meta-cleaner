"use client";

import { ExternalLink } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { MoreFromDevMinds } from "@/components/more-from-devminds";
import { siteConfig } from "@/config/site";
import { useT } from "@/i18n/provider";

interface FooterProps {
  onOpenFeedback: () => void;
}

export function Footer({ onOpenFeedback }: FooterProps) {
  const { t } = useT();

  return (
    <footer className="mt-auto border-t border-border/70 py-8">
      <div className="mx-auto flex max-w-5xl flex-col gap-8 px-4 sm:px-6">
        <MoreFromDevMinds />
        <div className="flex flex-col items-start justify-between gap-4 border-t border-border/70 pt-8 sm:flex-row sm:items-center">
          <div className="flex flex-col items-start gap-2.5">
            <BrandLogo variant="footer" />
            <div className="text-xs text-muted-foreground sm:text-sm">
              <span>{t.footer.builtBy} </span>
              <a
                href={siteConfig.links.devminds}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-foreground underline-offset-4 hover:underline"
              >
                <span>{t.footer.devMinds}</span>
                <ExternalLink className="size-3" aria-hidden="true" />
              </a>
              <span className="mx-2 text-border">·</span>
              <span>{t.footer.privacySummary}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm">
            <a
              href={siteConfig.links.noor}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1 font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              <span>{t.footer.noorLink}</span>
              <ExternalLink className="size-3" aria-hidden="true" />
            </a>

            <button
              type="button"
              onClick={onOpenFeedback}
              className="inline-flex min-h-11 items-center font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {t.footer.feedbackLink}
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
