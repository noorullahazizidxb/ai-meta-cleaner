"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { ClipboardPaste, ImagePlus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/provider";
import { cn } from "@/lib/utils";

interface DropZoneProps {
  onFilesSelected: (files: File[]) => void;
  disabled?: boolean;
}

const ACCEPTED_INPUT =
  "image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.avif,.heic,.heif";

export function DropZone({ onFilesSelected, disabled = false }: DropZoneProps) {
  const { t } = useT();
  const prefersReducedMotion = useReducedMotion();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const dragDepthRef = React.useRef(0);

  const openPicker = React.useCallback(() => {
    if (disabled) return;
    inputRef.current?.click();
  }, [disabled]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length > 0) {
      onFilesSelected(files);
    }
    e.target.value = "";
  };

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);
    if (disabled) return;
    const files = e.dataTransfer?.files ? Array.from(e.dataTransfer.files) : [];
    if (files.length > 0) {
      onFilesSelected(files);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openPicker();
    }
  };

  const handlePasteButton = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (typeof navigator === "undefined" || !navigator.clipboard?.read) {
      return;
    }
    try {
      const items = await navigator.clipboard.read();
      const pastedFiles: File[] = [];
      for (const item of items) {
        const imageType = item.types.find((type) => type.startsWith("image/"));
        if (imageType) {
          const blob = await item.getType(imageType);
          const ext = imageType.split("/")[1]?.replace("jpeg", "jpg") || "png";
          pastedFiles.push(
            new File([blob], `pasted-image.${ext}`, { type: imageType })
          );
        }
      }
      if (pastedFiles.length > 0) {
        onFilesSelected(pastedFiles);
      }
    } catch {
      // Clipboard API read may be denied by browser; Ctrl/Cmd+V global listener still works
    }
  };

  return (
    <motion.div
      role="button"
      tabIndex={0}
      aria-label={t.dropzone.ariaLabel}
      aria-disabled={disabled}
      onClick={openPicker}
      onKeyDown={handleKeyDown}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      animate={
        prefersReducedMotion
          ? undefined
          : {
              scale: isDragging ? 1.015 : 1,
            }
      }
      transition={{ type: "spring", stiffness: 380, damping: 30 }}
      className={cn(
        "group relative flex min-h-[240px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[24px] p-6 text-center transition-colors sm:min-h-[270px] sm:p-10",
        "glass-panel focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
        isDragging
          ? "border-primary/70 ring-4 ring-primary/20"
          : "hover:border-primary/40"
      )}
    >
      {/* Subtle Apple-style ambient radial highlight */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 transition-opacity duration-300",
          isDragging ? "opacity-100" : "opacity-60 group-hover:opacity-90"
        )}
        style={{
          background:
            "radial-gradient(circle at 50% 0%, var(--ambient-glow-1), transparent 65%), radial-gradient(circle at 85% 95%, var(--ambient-glow-2), transparent 55%)",
        }}
      />

      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPTED_INPUT}
        onChange={handleFileChange}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />

      <div className="relative z-10 flex max-w-lg flex-col items-center gap-4">
        <div
          className={cn(
            "flex size-16 items-center justify-center rounded-2xl border border-border/80 bg-background/70 shadow-sm transition-colors",
            isDragging && "border-primary/50 bg-primary/10 text-primary"
          )}
        >
          {isDragging ? (
            <Sparkles className="size-7 text-primary" aria-hidden="true" />
          ) : (
            <ImagePlus
              className="size-7 text-primary transition-transform duration-200 group-hover:scale-105"
              aria-hidden="true"
            />
          )}
        </div>

        <div className="space-y-1.5">
          <p className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
            {isDragging ? t.dropzone.activeDrag : t.dropzone.title}
          </p>
          <p className="text-sm text-muted-foreground">{t.dropzone.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <Button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openPicker();
            }}
            className="min-h-11 rounded-xl px-5 font-medium shadow-sm"
          >
            {t.dropzone.browseButton}
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={handlePasteButton}
            className="min-h-11 gap-2 rounded-xl px-4 font-medium"
          >
            <ClipboardPaste className="size-4" aria-hidden="true" />
            <span>{t.dropzone.pasteHint}</span>
          </Button>
        </div>

        <p className="text-xs font-medium tracking-wide text-muted-foreground">
          {t.dropzone.formatsHint}
        </p>
      </div>
    </motion.div>
  );
}
