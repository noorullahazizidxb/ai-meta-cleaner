"use client";

import * as React from "react";
import {
  inspectImage,
  type ImageFormat,
  type InspectionResult,
  type MetadataEntry,
} from "@/lib/metadata";
import {
  classifyProcessorError,
  executeClean,
  type CleanProcessResult,
  type ProcessorErrorCode,
  type WorkerRequest,
  type WorkerResponse,
} from "@/workers/metadata.worker";

export class MetadataProcessorError extends Error {
  readonly code: ProcessorErrorCode;
  readonly format?: ImageFormat;

  constructor(
    code: ProcessorErrorCode,
    message: string,
    format?: ImageFormat
  ) {
    super(message);
    this.name = "MetadataProcessorError";
    this.code = code;
    this.format = format;
  }
}

interface PendingJob {
  resolve: (value: InspectionResult | CleanProcessResult) => void;
  reject: (err: MetadataProcessorError) => void;
}

export function useMetadataProcessor() {
  const workerRef = React.useRef<Worker | null>(null);
  const pendingRef = React.useRef<Map<string, PendingJob>>(new Map());
  const counterRef = React.useRef(0);
  const workerFailedRef = React.useRef(false);

  React.useEffect(() => {
    if (typeof Worker === "undefined") {
      workerFailedRef.current = true;
      return;
    }

    try {
      const worker = new Worker(
        new URL("../workers/metadata.worker.ts", import.meta.url)
      );
      worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        const msg = event.data;
        const job = pendingRef.current.get(msg.id);
        if (!job) return;
        pendingRef.current.delete(msg.id);

        if (msg.ok) {
          job.resolve(msg.result);
        } else {
          job.reject(
            new MetadataProcessorError(msg.errorCode, msg.message, msg.format)
          );
        }
      };

      worker.onerror = () => {
        workerFailedRef.current = true;
        for (const [id, job] of pendingRef.current.entries()) {
          pendingRef.current.delete(id);
          job.reject(
            new MetadataProcessorError(
              "REENCODE_NEEDS_DOM",
              "Worker encountered an error; falling back to main thread."
            )
          );
        }
      };

      const pendingJobs = pendingRef.current;
      workerRef.current = worker;
      return () => {
        worker.terminate();
        workerRef.current = null;
        pendingJobs.clear();
      };
    } catch {
      workerFailedRef.current = true;
      return;
    }
  }, []);

  const runInWorker = React.useCallback(
    <T extends InspectionResult | CleanProcessResult>(
      payload: Omit<WorkerRequest, "id">
    ): Promise<T> => {
      const worker = workerRef.current;
      if (!worker || workerFailedRef.current) {
        return Promise.reject(
          new MetadataProcessorError("REENCODE_NEEDS_DOM", "Worker unavailable")
        );
      }

      const id = `job-${++counterRef.current}`;
      return new Promise<T>((resolve, reject) => {
        pendingRef.current.set(id, {
          resolve: resolve as PendingJob["resolve"],
          reject,
        });
        const message = { ...payload, id } as WorkerRequest;
        worker.postMessage(message);
      });
    },
    []
  );

  const inspect = React.useCallback(
    async (bytes: Uint8Array): Promise<InspectionResult> => {
      if (workerRef.current && !workerFailedRef.current) {
        try {
          return await runInWorker<InspectionResult>({
            type: "inspect",
            bytes,
          });
        } catch (err) {
          if (
            err instanceof MetadataProcessorError &&
            err.code !== "REENCODE_NEEDS_DOM"
          ) {
            throw err;
          }
        }
      }

      try {
        return inspectImage(bytes);
      } catch (err) {
        const classified = classifyProcessorError(err);
        throw new MetadataProcessorError(
          classified.errorCode,
          classified.message,
          classified.format
        );
      }
    },
    [runInWorker]
  );

  const clean = React.useCallback(
    async (params: {
      bytes: Uint8Array;
      keepIcc: boolean;
      reencodeFallback: boolean;
      format: ImageFormat;
      entries: MetadataEntry[];
    }): Promise<CleanProcessResult> => {
      if (workerRef.current && !workerFailedRef.current) {
        try {
          return await runInWorker<CleanProcessResult>({
            type: "clean",
            ...params,
          });
        } catch (err) {
          if (
            err instanceof MetadataProcessorError &&
            err.code !== "REENCODE_NEEDS_DOM"
          ) {
            throw err;
          }
          // Fall through to DOM main thread when OffscreenCanvas is unavailable in Worker
        }
      }

      try {
        return await executeClean(params);
      } catch (err) {
        const classified = classifyProcessorError(err);
        throw new MetadataProcessorError(
          classified.errorCode,
          classified.message,
          classified.format
        );
      }
    },
    [runInWorker]
  );

  return { inspect, clean };
}
