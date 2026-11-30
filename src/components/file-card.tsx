"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eraser,
  Eye,
  Loader2,
  ShieldAlert,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  formatBytes,
  formatPercentDiff,
  interpolate,
} from "@/i18n/format";
import { useT } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import type { ProcessedFileItem } from "@/types/cleaner";

interface FileCardProps {
  item: ProcessedFileItem;
  onInspect: (id: string) => void;
  onClean: (id: string) => void;
  onDownload: (id: string) => void;
  onRemove: (id: string) => void;
}

export function FileCard({
  item,
  onInspect,
  onClean,
  onDownload,
  onRemove,
}: FileCardProps) {
  const { locale, t } = useT();
  const prefersReducedMotion = useReducedMotion();

  const resolvedError = React.useMemo(() => {
    if (item.status !== "error") return null;
    if (item.errorCode === "HEIC_DECODE_UNSUPPORTED") {
      return t.fileCard.heicDecodeUnsupported;
    }
    if (item.errorCode === "UNSUPPORTED_FORMAT") {
      return t.fileCard.unknownFormatError;
    }
    if (item.errorCode === "CORRUPT_IMAGE") {
      return t.fileCard.corruptImageError;
    }
    if (item.errorCode === "UNSUPPORTED_OPERATION") {
      return t.fileCard.needsReencodeHint;
    }
    return item.errorMessage || t.fileCard.unknownFormatError;
  }, [item.errorCode, item.errorMessage, item.status, t.fileCard]);

  const aiBadgeText = React.useMemo(() => {
    if (item.aiSignals === 1) return t.fileCard.aiSignalSingle;
    return interpolate(t.fileCard.aiSignalsFound, { count: item.aiSignals }, locale);
  }, [item.aiSignals, locale, t.fileCard]);

  return (
    <motion.article
      layout={!prefersReducedMotion}
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.985 }}
      animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
      transition={{ type: "spring", stiffness: 380, damping: 30 }}
      className="glass-panel rounded-[20px] p-4 sm:p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Start: Thumbnail + file identity */}
        <div className="flex min-w-0 items-start gap-3.5 sm:items-center">
          <div className="relative size-16 shrink-0 overflow-hidden rounded-2xl border border-border/80 bg-muted/60">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.previewUrl}
              alt={item.fileName}
              className="size-full object-cover"
            />
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-sm font-semibold text-foreground sm:text-base">
                {item.cleanedFileName ?? item.fileName}
              </h3>

              <Badge
                variant="secondary"
                className="rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide"
              >
                {item.format}
              </Badge>

              {item.status === "cleaned" ? (
                <Badge className="gap-1 rounded-md border border-emerald-600/30 bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-400/15 dark:text-emerald-300">
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                  <span>{t.fileCard.cleanBadge}</span>
                </Badge>
              ) : item.aiSignals > 0 ? (
                <Badge className="gap-1 rounded-md border border-rose-500/40 bg-rose-500/12 px-2 py-0.5 text-xs font-medium text-rose-800 dark:border-rose-400/35 dark:bg-rose-400/15 dark:text-rose-200">
                  <ShieldAlert className="size-3.5" aria-hidden="true" />
                  <span>{aiBadgeText}</span>
                </Badge>
              ) : item.status === "ready" ? (
                <Badge
                  variant="outline"
                  className="rounded-md px-2 py-0.5 text-xs text-muted-foreground"
                >
                  {t.fileCard.noAiSignals}
                </Badge>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span className="font-mono">
                {formatBytes(item.originalSize, locale)}
                {item.cleanedSize !== undefined ? (
                  <>
                    {" → "}
                    <strong className="font-semibold text-foreground">
                      {formatBytes(item.cleanedSize, locale)}
                    </strong>{" "}
                    <span className="text-emerald-800 dark:text-emerald-300">
                      ({formatPercentDiff(item.originalSize, item.cleanedSize, locale)})
                    </span>
                  </>
                ) : null}
              </span>

              {item.totalMetadataBytes > 0 && item.status !== "cleaned" ? (
                <span>
                  {t.fileCard.metadataBytesLabel}:{" "}
                  <span className="font-mono">
                    {formatBytes(item.totalMetadataBytes, locale)}
                  </span>
                </span>
              ) : null}

              <span
                className={cn(
                  "inline-flex items-center gap-1 font-medium",
                  item.status === "inspecting" || item.status === "cleaning"
                    ? "text-primary"
                    : item.status === "error"
                      ? "text-destructive"
                      : "text-muted-foreground"
                )}
              >
                {(item.status === "inspecting" || item.status === "cleaning") && (
                  <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                )}
                {item.status === "inspecting"
                  ? t.fileCard.statusInspecting
                  : item.status === "cleaning"
                    ? t.fileCard.statusCleaning
                    : item.status === "cleaned"
                      ? t.fileCard.statusCleaned
                      : item.status === "error"
                        ? t.fileCard.statusError
                        : t.fileCard.statusReady}
              </span>
            </div>

            {item.reencoded ? (
              <p className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-900 dark:bg-sky-400/10 dark:text-sky-200">
                <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{t.fileCard.reencodedNotice}</span>
              </p>
            ) : null}

            {resolvedError ? (
              <p
                role="alert"
                className="flex items-start gap-1.5 rounded-lg bg-destructive/10 px-2.5 py-1.5 text-xs font-medium text-destructive"
              >
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <span>{resolvedError}</span>
              </p>
            ) : null}
          </div>
        </div>

        {/* End: Card Actions */}
        <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
          {item.format !== "unknown" && (
            <Button
              type="button"
              variant="outline"
              onClick={() => onInspect(item.id)}
              disabled={item.status === "inspecting" || item.status === "cleaning"}
              className="min-h-11 gap-1.5 rounded-xl px-3.5"
            >
              <Eye className="size-4" aria-hidden="true" />
              <span>{t.actions.inspect}</span>
            </Button>
          )}

          {item.status === "cleaned" ? (
            <Button
              type="button"
              onClick={() => onDownload(item.id)}
              className="min-h-11 gap-1.5 rounded-xl px-4"
            >
              <Download className="size-4" aria-hidden="true" />
              <span>{t.actions.downloadOne}</span>
            </Button>
          ) : (
            <Button
              type="button"
              onClick={() => onClean(item.id)}
              disabled={
                item.status === "inspecting" ||
                item.status === "cleaning" ||
                item.format === "unknown"
              }
              className="min-h-11 gap-1.5 rounded-xl px-4"
            >
              <Eraser className="size-4" aria-hidden="true" />
              <span>{t.actions.cleanOne}</span>
            </Button>
          )}

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => onRemove(item.id)}
            aria-label={`${t.actions.removeOne}: ${item.fileName}`}
            className="min-h-11 min-w-11 rounded-xl text-muted-foreground hover:text-destructive"
          >
            <X className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </motion.article>
  );
}
