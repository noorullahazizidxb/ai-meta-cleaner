import type { ImageFormat, MetadataEntry } from "@/lib/metadata";
import type { ProcessorErrorCode } from "@/workers/metadata.worker";

export type FileStatus = "inspecting" | "ready" | "cleaning" | "cleaned" | "error";

export interface ProcessedFileItem {
  id: string;
  fileName: string;
  originalBytes: Uint8Array;
  originalSize: number;
  previewUrl: string;
  status: FileStatus;
  format: ImageFormat;
  beforeEntries: MetadataEntry[];
  aiSignals: number;
  totalMetadataBytes: number;
  cleanedBytes?: Uint8Array;
  cleanedSize?: number;
  cleanedFileName?: string;
  keptEntries?: MetadataEntry[];
  removedEntries?: MetadataEntry[];
  reencoded?: boolean;
  errorCode?: ProcessorErrorCode;
  errorMessage?: string;
}
