"use client";

import * as React from "react";
import { Check, Copy, ShieldAlert, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatBytes, formatNumber } from "@/i18n/format";
import { useT } from "@/i18n/provider";
import type { MetadataEntry, MetadataKind } from "@/lib/metadata";
import { cn } from "@/lib/utils";
import type { ProcessedFileItem } from "@/types/cleaner";

interface MetadataInspectorProps {
  item: ProcessedFileItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const KIND_ORDER: MetadataKind[] = [
  "c2pa",
  "iptc",
  "xmp",
  "exif",
  "text",
  "icc",
  "comment",
  "other",
];

function groupByKind(
  entries: MetadataEntry[]
): Array<{ kind: MetadataKind; entries: MetadataEntry[] }> {
  const map = new Map<MetadataKind, MetadataEntry[]>();
  for (const entry of entries) {
    const list = map.get(entry.kind) ?? [];
    list.push(entry);
    map.set(entry.kind, list);
  }
  return KIND_ORDER.filter((kind) => map.has(kind)).map((kind) => ({
    kind,
    entries: map.get(kind)!,
  }));
}

function EntryRow({
  entry,
  variant,
}: {
  entry: MetadataEntry;
  variant: "before" | "after";
}) {
  const { locale, t } = useT();
  const [expanded, setExpanded] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const rawValue = entry.value ?? "";
  const isLong = rawValue.length > 220;
  const displayedValue =
    isLong && !expanded ? `${rawValue.slice(0, 220)}…` : rawValue;

  const handleCopy = async () => {
    if (!rawValue) return;
    try {
      await navigator.clipboard.writeText(rawValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard write restrictions
    }
  };

  return (
    <div
      className={cn(
        "rounded-2xl border p-3.5 transition-colors",
        entry.aiSignal && variant === "before"
          ? "border-rose-500/40 bg-rose-500/10 dark:border-rose-400/35 dark:bg-rose-400/10"
          : "border-border/80 bg-background/50"
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-foreground">
            {entry.label}
          </span>
          {entry.key ? (
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
              {entry.key}
            </code>
          ) : null}
          {entry.aiSignal && variant === "before" ? (
            <Badge className="gap-1 rounded-md border border-rose-500/40 bg-rose-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-rose-800 dark:text-rose-200">
              <ShieldAlert className="size-3" aria-hidden="true" />
              <span>{t.inspector.aiSignalTag}</span>
            </Badge>
          ) : null}
          {variant === "after" ? (
            <Badge className="gap-1 rounded-md border border-emerald-600/35 bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200">
              <ShieldCheck className="size-3" aria-hidden="true" />
              <span>{t.inspector.keptTag}</span>
            </Badge>
          ) : null}
        </div>
        <span className="font-mono text-xs text-muted-foreground">
          {formatBytes(entry.size, locale)}
        </span>
      </div>

      {entry.aiReason && variant === "before" ? (
        <p className="mt-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">
          {t.inspector.aiReasonPrefix} {entry.aiReason}
        </p>
      ) : null}

      {rawValue ? (
        <div className="mt-2.5 space-y-2">
          <pre
            dir="ltr"
            className="max-h-64 overflow-x-auto whitespace-pre-wrap break-all rounded-xl border border-border/60 bg-muted/50 p-2.5 font-mono text-xs leading-relaxed text-foreground"
          >
            {displayedValue}
          </pre>
          <div className="flex items-center gap-2">
            {isLong ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setExpanded((prev) => !prev)}
                className="min-h-9 px-2.5 text-xs"
              >
                {expanded ? t.inspector.collapseValue : t.inspector.expandValue}
              </Button>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleCopy}
              className="min-h-9 gap-1.5 px-2.5 text-xs text-muted-foreground"
            >
              {copied ? (
                <Check className="size-3.5 text-primary" aria-hidden="true" />
              ) : (
                <Copy className="size-3.5" aria-hidden="true" />
              )}
              <span>{copied ? t.inspector.copied : t.inspector.copyValue}</span>
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function EntryGroupList({
  entries,
  variant,
  emptyMessage,
}: {
  entries: MetadataEntry[];
  variant: "before" | "after";
  emptyMessage: string;
}) {
  const { locale, t } = useT();
  const groups = React.useMemo(() => groupByKind(entries), [entries]);

  if (groups.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {groups.map((group) => (
        <section key={group.kind} className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t.inspector.kinds[group.kind]}
            </h4>
            <span className="font-mono text-xs text-muted-foreground">
              {formatNumber(group.entries.length, locale)}
            </span>
          </div>
          <div className="space-y-2.5">
            {group.entries.map((entry, idx) => (
              <EntryRow
                key={`${group.kind}-${entry.label}-${idx}`}
                entry={entry}
                variant={variant}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function InspectorTabs({ item }: { item: ProcessedFileItem }) {
  const { locale, t } = useT();
  const [tab, setTab] = React.useState<"before" | "after">(
    item.status === "cleaned" ? "after" : "before"
  );

  const afterEntries = item.keptEntries ?? [];

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => setTab(value as "before" | "after")}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="border-b border-border/70 px-5 py-3">
        <TabsList className="grid h-11 w-full grid-cols-2 rounded-xl p-1">
          <TabsTrigger value="before" className="min-h-9 rounded-lg text-sm">
            {t.inspector.beforeTab} ({formatNumber(item.beforeEntries.length, locale)})
          </TabsTrigger>
          <TabsTrigger
            value="after"
            disabled={item.status !== "cleaned"}
            className="min-h-9 rounded-lg text-sm"
          >
            {t.inspector.afterTab} (
            {item.status === "cleaned"
              ? formatNumber(afterEntries.length, locale)
              : "—"}
            )
          </TabsTrigger>
        </TabsList>
      </div>

      <ScrollArea className="min-h-0 flex-1 px-5 py-4">
        <TabsContent value="before" className="mt-0">
          <EntryGroupList
            entries={item.beforeEntries}
            variant="before"
            emptyMessage={t.inspector.noMetadataBefore}
          />
        </TabsContent>

        <TabsContent value="after" className="mt-0 space-y-4">
          {item.reencoded ? (
            <div className="rounded-2xl border border-sky-500/35 bg-sky-500/10 p-3.5 text-xs font-medium text-sky-900 dark:border-sky-400/30 dark:bg-sky-400/10 dark:text-sky-200">
              {t.inspector.reencodedAfterNote}
            </div>
          ) : null}
          <EntryGroupList
            entries={afterEntries}
            variant="after"
            emptyMessage={t.inspector.noMetadataAfter}
          />
        </TabsContent>
      </ScrollArea>
    </Tabs>
  );
}

export function MetadataInspector({
  item,
  open,
  onOpenChange,
}: MetadataInspectorProps) {
  const { dir, t } = useT();

  if (!item) return null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={dir === "rtl" ? "left" : "right"}
        className="flex w-full flex-col gap-0 p-0 sm:max-w-xl"
      >
        <SheetHeader className="border-b border-border/80 px-5 py-4 pe-12">
          <SheetTitle className="truncate text-base font-semibold">
            {t.inspector.title} — {item.fileName}
          </SheetTitle>
          <SheetDescription className="text-xs">
            {t.inspector.subtitle}
          </SheetDescription>
        </SheetHeader>

        <InspectorTabs key={`${item.id}-${item.status}`} item={item} />
      </SheetContent>
    </Sheet>
  );
}
