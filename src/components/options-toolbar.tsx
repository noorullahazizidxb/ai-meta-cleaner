"use client";

import * as React from "react";
import { Archive, Eraser, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useT } from "@/i18n/provider";

interface OptionsToolbarProps {
  keepIcc: boolean;
  onKeepIccChange: (value: boolean) => void;
  reencodeFallback: boolean;
  onReencodeFallbackChange: (value: boolean) => void;
  hasFiles: boolean;
  hasCleanableFiles: boolean;
  hasCleanedFiles: boolean;
  isBusy: boolean;
  isCleaning: boolean;
  onCleanAll: () => void;
  onDownloadZip: () => void;
  onClearAll: () => void;
}

export function OptionsToolbar({
  keepIcc,
  onKeepIccChange,
  reencodeFallback,
  onReencodeFallbackChange,
  hasFiles,
  hasCleanableFiles,
  hasCleanedFiles,
  isBusy,
  isCleaning,
  onCleanAll,
  onDownloadZip,
  onClearAll,
}: OptionsToolbarProps) {
  const { t } = useT();

  return (
    <section
      aria-label="Cleaning options and batch actions"
      className="glass-panel rounded-[20px] p-4 sm:p-5"
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="grid gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap lg:gap-6">
          <label
            htmlFor="switch-keep-icc"
            className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl p-1.5 transition-colors hover:bg-muted/40"
          >
            <Switch
              id="switch-keep-icc"
              checked={keepIcc}
              onCheckedChange={onKeepIccChange}
              className="mt-0.5 shrink-0"
            />
            <span className="space-y-0.5">
              <span className="block text-sm font-medium leading-tight text-foreground">
                {t.options.keepIccLabel}
              </span>
              <span className="block max-w-[260px] text-xs leading-snug text-muted-foreground">
                {t.options.keepIccDescription}
              </span>
            </span>
          </label>

          <label
            htmlFor="switch-reencode"
            className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl p-1.5 transition-colors hover:bg-muted/40"
          >
            <Switch
              id="switch-reencode"
              checked={reencodeFallback}
              onCheckedChange={onReencodeFallbackChange}
              className="mt-0.5 shrink-0"
            />
            <span className="space-y-0.5">
              <span className="block text-sm font-medium leading-tight text-foreground">
                {t.options.reencodeLabel}
              </span>
              <span className="block max-w-[280px] text-xs leading-snug text-muted-foreground">
                {t.options.reencodeDescription}
              </span>
            </span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 border-t border-border/70 pt-3 lg:border-t-0 lg:pt-0">
          <Button
            type="button"
            onClick={onCleanAll}
            disabled={!hasCleanableFiles || isBusy}
            className="min-h-11 gap-2 rounded-xl px-4 font-medium"
          >
            <Eraser className="size-4" aria-hidden="true" />
            <span>{isCleaning ? t.actions.cleaning : t.actions.cleanAll}</span>
          </Button>

          <Button
            type="button"
            variant="secondary"
            onClick={onDownloadZip}
            disabled={!hasCleanedFiles || isBusy}
            className="min-h-11 gap-2 rounded-xl px-4 font-medium"
          >
            <Archive className="size-4" aria-hidden="true" />
            <span>{t.actions.downloadAllZip}</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            onClick={onClearAll}
            disabled={!hasFiles || isBusy}
            className="min-h-11 gap-2 rounded-xl px-3.5 text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="size-4" aria-hidden="true" />
            <span>{t.actions.clearList}</span>
          </Button>
        </div>
      </div>
    </section>
  );
}
