import { detectAiSignal } from "./ai-signals";
import { extractPrintableStrings, truncateValue } from "./bytes";
import type { MetadataEntry, MetadataKind } from "./types";

export interface EntryInput {
  kind: MetadataKind;
  label: string;
  key?: string;
  rawValue?: string;
  size: number;
  extraSignalText?: string;
}

export function createMetadataEntry(input: EntryInput): MetadataEntry {
  const parts: string[] = [];
  if (input.key) parts.push(input.key);
  if (input.rawValue) parts.push(input.rawValue);
  if (input.extraSignalText) parts.push(input.extraSignalText);

  const signalCheckText = parts.join("\n");
  const { aiSignal, reason } = detectAiSignal(signalCheckText);
  const value = truncateValue(input.rawValue);

  const entry: MetadataEntry = {
    kind: input.kind,
    label: input.label,
    size: input.size,
    aiSignal,
  };

  if (input.key !== undefined && input.key.length > 0) {
    entry.key = input.key;
  }
  if (value !== undefined && value.length > 0) {
    entry.value = value;
  }
  if (aiSignal && reason) {
    entry.aiReason = reason;
  }

  return entry;
}

/**
 * Create a metadata entry describing trailing bytes found after a container's logical end.
 */
export function createTrailingDataEntry(
  label: string,
  trailing: Uint8Array
): MetadataEntry {
  return createMetadataEntry({
    kind: "other",
    label,
    rawValue: extractPrintableStrings(trailing, 2),
    size: trailing.length,
  });
}
