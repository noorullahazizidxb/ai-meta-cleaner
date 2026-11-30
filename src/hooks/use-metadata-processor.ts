"use client";

import * as React from "react";
import type { ImageFormat, InspectionResult, MetadataEntry } from "@/lib/metadata";
import type { CleanProcessResult } from "@/lib/processor";
import {
  MetadataProcessorError,
  MetadataWorkerClient,
} from "@/lib/worker-client";

export { MetadataProcessorError };

export function useMetadataProcessor() {
  const clientRef = React.useRef<MetadataWorkerClient | null>(null);

  React.useEffect(() => {
    const client = new MetadataWorkerClient({
      createWorker:
        typeof Worker !== "undefined"
          ? () =>
              new Worker(
                new URL("../workers/metadata.worker.ts", import.meta.url)
              )
          : undefined,
    });
    clientRef.current = client;

    return () => {
      client.dispose();
      if (clientRef.current === client) {
        clientRef.current = null;
      }
    };
  }, []);

  const inspect = React.useCallback(
    async (bytes: Uint8Array): Promise<InspectionResult> => {
      const client = clientRef.current ?? new MetadataWorkerClient();
      return client.inspect(bytes);
    },
    []
  );

  const clean = React.useCallback(
    async (params: {
      bytes: Uint8Array;
      keepIcc: boolean;
      reencodeFallback: boolean;
      format: ImageFormat;
      entries: MetadataEntry[];
    }): Promise<CleanProcessResult> => {
      const client = clientRef.current ?? new MetadataWorkerClient();
      return client.clean(params);
    },
    []
  );

  return { inspect, clean };
}
