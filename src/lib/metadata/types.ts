export type ImageFormat = "jpeg" | "png" | "webp" | "avif" | "heic" | "unknown";

export type MetadataKind =
  | "exif"
  | "xmp"
  | "iptc"
  | "c2pa"
  | "icc"
  | "text"
  | "comment"
  | "other";

export interface MetadataEntry {
  kind: MetadataKind;
  label: string;
  key?: string;
  value?: string;
  size: number;
  aiSignal: boolean;
  aiReason?: string;
}

export interface InspectionResult {
  format: ImageFormat;
  entries: MetadataEntry[];
  aiSignals: number;
  totalMetadataBytes: number;
}

export interface StripOptions {
  keepIcc: boolean;
}

export interface StripResult {
  bytes: Uint8Array;
  removed: MetadataEntry[];
  kept: MetadataEntry[];
}

export interface FormatHandler {
  readonly format: ImageFormat;
  canHandle(bytes: Uint8Array): boolean;
  inspect(bytes: Uint8Array): MetadataEntry[];
  strip(bytes: Uint8Array, opts: StripOptions): StripResult;
}
