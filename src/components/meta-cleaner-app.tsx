"use client";

import * as React from "react";
import JSZip from "jszip";
import { AnimatePresence } from "motion/react";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { DisclosureSection } from "@/components/disclosure-section";
import { DropZone } from "@/components/drop-zone";
import { FaqSection } from "@/components/faq-section";
import { FeedbackDialog } from "@/components/feedback-dialog";
import { FileCard } from "@/components/file-card";
import { Footer } from "@/components/footer";
import { FormatsSection } from "@/components/formats-section";
import { MetadataInspector } from "@/components/metadata-inspector";
import { Navbar } from "@/components/navbar";
import { OptionsToolbar } from "@/components/options-toolbar";
import { Progress } from "@/components/ui/progress";
import {
  MetadataProcessorError,
  useMetadataProcessor,
} from "@/hooks/use-metadata-processor";
import { interpolate } from "@/i18n/format";
import { useT } from "@/i18n/provider";
import { track } from "@/lib/analytics";
import { buildCleanFilename, isSupportedImageFile } from "@/lib/filename";
import { getMimeTypeForFormat } from "@/lib/reencode";
import type { ProcessedFileItem } from "@/types/cleaner";

function renderHighlightedTitle(title: string, highlight: string): React.ReactNode {
  const index = highlight ? title.indexOf(highlight) : -1;
  if (index === -1) return title;
  return (
    <>
      {title.slice(0, index)}
      <span className="brand-text-gradient">{highlight}</span>
      {title.slice(index + highlight.length)}
    </>
  );
}

function triggerDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function MetaCleanerApp() {
  const { locale, t } = useT();
  const { inspect, clean } = useMetadataProcessor();

  const [files, setFiles] = React.useState<ProcessedFileItem[]>([]);
  const [keepIcc, setKeepIcc] = React.useState(true);
  const [reencodeFallback, setReencodeFallback] = React.useState(false);
  const [isBatchCleaning, setIsBatchCleaning] = React.useState(false);
  const [inspectedId, setInspectedId] = React.useState<string | null>(null);
  const [feedbackOpen, setFeedbackOpen] = React.useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = React.useState("");

  const previewUrlsRef = React.useRef<Set<string>>(new Set());
  const idCounterRef = React.useRef(0);

  // Revoke any active object URLs on unmount
  React.useEffect(() => {
    const urls = previewUrlsRef.current;
    return () => {
      for (const url of urls) {
        URL.revokeObjectURL(url);
      }
      urls.clear();
    };
  }, []);

  const revokeUrl = React.useCallback((url: string) => {
    if (previewUrlsRef.current.has(url)) {
      URL.revokeObjectURL(url);
      previewUrlsRef.current.delete(url);
    }
  }, []);

  const handleFilesAdded = React.useCallback(
    async (incoming: File[]) => {
      const supported: File[] = [];
      let skippedCount = 0;

      for (const file of incoming) {
        if (isSupportedImageFile(file)) {
          supported.push(file);
        } else {
          skippedCount += 1;
        }
      }

      if (skippedCount > 0) {
        toast.warning(t.dropzone.unsupportedDropped);
      }

      if (supported.length === 0) return;

      track("files_added", { count: supported.length });
      setLiveAnnouncement(
        interpolate(t.announcements.filesAdded, { count: supported.length }, locale)
      );

      const staged = await Promise.all(
        supported.map(async (file) => {
          const id = `file-${++idCounterRef.current}`;
          const previewUrl = URL.createObjectURL(file);
          previewUrlsRef.current.add(previewUrl);
          const buffer = await file.arrayBuffer();
          const bytes = new Uint8Array(buffer);

          const item: ProcessedFileItem = {
            id,
            fileName: file.name || `image-${idCounterRef.current}`,
            originalBytes: bytes,
            originalSize: bytes.byteLength,
            previewUrl,
            status: "inspecting",
            format: "unknown",
            beforeEntries: [],
            aiSignals: 0,
            totalMetadataBytes: 0,
          };
          return item;
        })
      );

      setFiles((prev) => [...prev, ...staged]);

      await Promise.all(
        staged.map(async (item) => {
          try {
            const result = await inspect(item.originalBytes);
            setFiles((prev) =>
              prev.map((current) =>
                current.id === item.id
                  ? {
                      ...current,
                      status: "ready",
                      format: result.format,
                      beforeEntries: result.entries,
                      aiSignals: result.aiSignals,
                      totalMetadataBytes: result.totalMetadataBytes,
                    }
                  : current
              )
            );
          } catch (err) {
            const procErr =
              err instanceof MetadataProcessorError
                ? err
                : new MetadataProcessorError("UNKNOWN", "Inspection failed");
            setFiles((prev) =>
              prev.map((current) =>
                current.id === item.id
                  ? {
                      ...current,
                      status: "error",
                      errorCode: procErr.code,
                      errorMessage: procErr.message,
                    }
                  : current
              )
            );
          }
        })
      );
    },
    [inspect, locale, t.announcements.filesAdded, t.dropzone.unsupportedDropped]
  );

  // Global clipboard paste support for images
  React.useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      const items = event.clipboardData?.items;
      if (!items) return;

      const imageFiles: File[] = [];
      for (const item of Array.from(items)) {
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) imageFiles.push(file);
        }
      }

      if (imageFiles.length > 0) {
        event.preventDefault();
        void handleFilesAdded(imageFiles);
      }
    };

    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [handleFilesAdded]);

  const cleanSingleItem = React.useCallback(
    async (item: ProcessedFileItem): Promise<boolean> => {
      if (item.format === "unknown") return false;

      setFiles((prev) =>
        prev.map((current) =>
          current.id === item.id
            ? {
                ...current,
                status: "cleaning",
                errorCode: undefined,
                errorMessage: undefined,
              }
            : current
        )
      );

      try {
        const result = await clean({
          bytes: item.originalBytes,
          keepIcc,
          reencodeFallback,
          format: item.format,
          entries: item.beforeEntries,
        });

        const cleanedFileName = buildCleanFilename(
          item.fileName,
          result.outputFormat,
          result.outputExtension
        );

        setFiles((prev) =>
          prev.map((current) =>
            current.id === item.id
              ? {
                  ...current,
                  status: "cleaned",
                  cleanedBytes: result.bytes,
                  cleanedSize: result.bytes.byteLength,
                  cleanedFileName,
                  keptEntries: result.kept,
                  removedEntries: result.removed,
                  reencoded: result.reencoded,
                }
              : current
          )
        );
        return true;
      } catch (err) {
        const procErr =
          err instanceof MetadataProcessorError
            ? err
            : new MetadataProcessorError("UNKNOWN", "Cleaning failed");
        setFiles((prev) =>
          prev.map((current) =>
            current.id === item.id
              ? {
                  ...current,
                  status: "error",
                  errorCode: procErr.code,
                  errorMessage: procErr.message,
                }
              : current
          )
        );
        return false;
      }
    },
    [clean, keepIcc, reencodeFallback]
  );

  const handleCleanOne = React.useCallback(
    async (id: string) => {
      const target = files.find((f) => f.id === id);
      if (!target) return;
      const ok = await cleanSingleItem(target);
      if (ok) {
        track("clean_completed", { count: 1 });
        setLiveAnnouncement(
          interpolate(t.announcements.cleanFinished, { count: 1 }, locale)
        );
      }
    },
    [cleanSingleItem, files, locale, t.announcements.cleanFinished]
  );

  const handleCleanAll = React.useCallback(async () => {
    const targets = files.filter(
      (f) =>
        (f.status === "ready" || f.status === "error") && f.format !== "unknown"
    );
    if (targets.length === 0) return;

    setIsBatchCleaning(true);
    let cleanedCount = 0;
    try {
      for (const item of targets) {
        const ok = await cleanSingleItem(item);
        if (ok) cleanedCount += 1;
      }
      if (cleanedCount > 0) {
        track("clean_completed", { count: cleanedCount });
        setLiveAnnouncement(
          interpolate(
            t.announcements.cleanFinished,
            { count: cleanedCount },
            locale
          )
        );
      }
    } finally {
      setIsBatchCleaning(false);
    }
  }, [cleanSingleItem, files, locale, t.announcements.cleanFinished]);

  const handleDownloadOne = React.useCallback((id: string) => {
    const target = files.find((f) => f.id === id);
    if (!target || !target.cleanedBytes) return;
    const outputFormat = target.reencoded
      ? target.cleanedFileName?.endsWith(".jpg")
        ? "jpeg"
        : target.cleanedFileName?.endsWith(".webp")
          ? "webp"
          : "png"
      : target.format;
    const blob = new Blob([new Uint8Array(target.cleanedBytes)], {
      type: getMimeTypeForFormat(outputFormat),
    });
    triggerDownload(
      blob,
      target.cleanedFileName ?? buildCleanFilename(target.fileName, target.format)
    );
  }, [files]);

  const handleDownloadZip = React.useCallback(async () => {
    const cleanedItems = files.filter(
      (f) => f.status === "cleaned" && f.cleanedBytes
    );
    if (cleanedItems.length === 0) return;

    const zip = new JSZip();
    const usedNames = new Map<string, number>();

    for (const item of cleanedItems) {
      if (!item.cleanedBytes) continue;
      let name =
        item.cleanedFileName ?? buildCleanFilename(item.fileName, item.format);
      const count = usedNames.get(name) ?? 0;
      usedNames.set(name, count + 1);
      if (count > 0) {
        const dot = name.lastIndexOf(".");
        name =
          dot > 0
            ? `${name.slice(0, dot)}-${count + 1}${name.slice(dot)}`
            : `${name}-${count + 1}`;
      }
      zip.file(name, item.cleanedBytes);
    }

    const zipBlob = await zip.generateAsync({ type: "blob" });
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerDownload(zipBlob, `ai-meta-cleaner-${dateStamp}.zip`);
    setLiveAnnouncement(
      interpolate(
        t.announcements.zipDownloaded,
        { count: cleanedItems.length },
        locale
      )
    );
  }, [files, locale, t.announcements.zipDownloaded]);

  const handleRemoveOne = React.useCallback(
    (id: string) => {
      setFiles((prev) => {
        const target = prev.find((f) => f.id === id);
        if (target) revokeUrl(target.previewUrl);
        return prev.filter((f) => f.id !== id);
      });
      if (inspectedId === id) {
        setInspectedId(null);
      }
    },
    [inspectedId, revokeUrl]
  );

  const handleClearAll = React.useCallback(() => {
    setFiles((prev) => {
      for (const item of prev) {
        revokeUrl(item.previewUrl);
      }
      return [];
    });
    setInspectedId(null);
    setLiveAnnouncement(t.announcements.listCleared);
  }, [revokeUrl, t.announcements.listCleared]);

  const inspectedItem = React.useMemo(
    () => files.find((f) => f.id === inspectedId) ?? null,
    [files, inspectedId]
  );

  const hasCleanableFiles = files.some(
    (f) => (f.status === "ready" || f.status === "error") && f.format !== "unknown"
  );
  const hasCleanedFiles = files.some((f) => f.status === "cleaned");
  const isCleaning =
    isBatchCleaning || files.some((f) => f.status === "cleaning");
  const isAnyBusy =
    isCleaning || files.some((f) => f.status === "inspecting");
  const cleanedCount = files.filter((f) => f.status === "cleaned").length;
  const progressValue =
    files.length > 0 ? Math.round((cleanedCount / files.length) * 100) : 0;

  return (
    <div id="top" className="relative flex min-h-screen flex-col overflow-x-clip">
      {/* Skip link for keyboard navigation */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-primary-foreground focus:shadow-lg"
      >
        {t.nav.skipToContent}
      </a>

      <Navbar onOpenFeedback={() => setFeedbackOpen(true)} />

      {/* Screen-reader live announcements */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {liveAnnouncement}
      </div>

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 py-8 sm:gap-10 sm:px-6 sm:py-12"
      >
        {/* Hero */}
        <section className="mx-auto flex max-w-3xl flex-col items-center space-y-4 text-center">
          <div className="inline-flex min-h-9 items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-xs font-semibold text-primary sm:text-sm">
            <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
            <span>{t.hero.privacyBadge}</span>
          </div>

          <h1 className="text-balance text-3xl font-bold tracking-tight text-foreground sm:text-5xl">
            {renderHighlightedTitle(t.hero.title, t.hero.titleHighlight)}
          </h1>

          <p className="max-w-2xl text-pretty text-sm leading-relaxed text-muted-foreground sm:text-base">
            {t.hero.subtitle}
          </p>
        </section>

        {/* Drop Zone */}
        <DropZone onFilesSelected={(selected) => void handleFilesAdded(selected)} />

        {/* Options + File List */}
        {files.length > 0 ? (
          <div className="space-y-4">
            <OptionsToolbar
              keepIcc={keepIcc}
              onKeepIccChange={setKeepIcc}
              reencodeFallback={reencodeFallback}
              onReencodeFallbackChange={setReencodeFallback}
              hasFiles={files.length > 0}
              hasCleanableFiles={hasCleanableFiles}
              hasCleanedFiles={hasCleanedFiles}
              isBusy={isAnyBusy}
              isCleaning={isCleaning}
              onCleanAll={() => void handleCleanAll()}
              onDownloadZip={() => void handleDownloadZip()}
              onClearAll={handleClearAll}
            />

            {files.length > 1 && (isBatchCleaning || cleanedCount > 0) ? (
              <div className="px-1">
                <Progress
                  value={progressValue}
                  aria-label="Batch cleaning progress"
                  className="h-1.5"
                />
              </div>
            ) : null}

            <div className="space-y-3" role="list" aria-label="Images">
              <AnimatePresence mode="popLayout">
                {files.map((item) => (
                  <div key={item.id} role="listitem">
                    <FileCard
                      item={item}
                      onInspect={(id) => setInspectedId(id)}
                      onClean={(id) => void handleCleanOne(id)}
                      onDownload={handleDownloadOne}
                      onRemove={handleRemoveOne}
                    />
                  </div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        ) : (
          <OptionsToolbar
            keepIcc={keepIcc}
            onKeepIccChange={setKeepIcc}
            reencodeFallback={reencodeFallback}
            onReencodeFallbackChange={setReencodeFallback}
            hasFiles={false}
            hasCleanableFiles={false}
            hasCleanedFiles={false}
            isBusy={false}
            isCleaning={false}
            onCleanAll={() => {}}
            onDownloadZip={() => {}}
            onClearAll={() => {}}
          />
        )}

        {/* Honest disclosure */}
        <DisclosureSection />

        {/* Supported Formats */}
        <FormatsSection />

        {/* FAQ */}
        <FaqSection />
      </main>

      <Footer onOpenFeedback={() => setFeedbackOpen(true)} />

      <MetadataInspector
        item={inspectedItem}
        open={inspectedItem !== null}
        onOpenChange={(open) => {
          if (!open) setInspectedId(null);
        }}
      />

      <FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} />
    </div>
  );
}
