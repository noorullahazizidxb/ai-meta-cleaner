import {
  inspectImage,
  type ImageFormat,
  type InspectionResult,
  type MetadataEntry,
} from "./metadata";
import {
  classifyProcessorError,
  executeClean,
  type CleanProcessResult,
  type ProcessorErrorCode,
  type WorkerMessage,
  type WorkerRequest,
} from "./processor";

export const WORKER_READY_TIMEOUT_MS = 3_000;
export const WORKER_REQUEST_TIMEOUT_MS = 15_000;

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

class WorkerFallbackError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WorkerFallbackError";
  }
}

export type WorkerRequestPayload =
  | {
      type: "inspect";
      bytes: Uint8Array;
    }
  | {
      type: "clean";
      bytes: Uint8Array;
      keepIcc: boolean;
      reencodeFallback: boolean;
      format: ImageFormat;
      entries: MetadataEntry[];
    };

export interface WorkerLike {
  onmessage: ((event: MessageEvent<WorkerMessage>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  onmessageerror: ((event: MessageEvent) => void) | null;
  postMessage(message: WorkerRequest, transfer?: Transferable[]): void;
  terminate(): void;
}

interface QueuedJob {
  id: string;
  payload: WorkerRequestPayload;
  resolve: (value: InspectionResult | CleanProcessResult) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

interface PendingJob {
  resolve: (value: InspectionResult | CleanProcessResult) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export interface MetadataWorkerClientOptions {
  createWorker?: () => WorkerLike;
  readyTimeoutMs?: number;
  requestTimeoutMs?: number;
}

function shouldFallback(err: unknown): boolean {
  if (err instanceof WorkerFallbackError) return true;
  if (err instanceof MetadataProcessorError && err.code === "REENCODE_NEEDS_DOM") {
    return true;
  }
  return false;
}

function toProcessorError(err: unknown): MetadataProcessorError {
  if (err instanceof MetadataProcessorError) return err;
  const classified = classifyProcessorError(err);
  return new MetadataProcessorError(
    classified.errorCode,
    classified.message,
    classified.format
  );
}

export class MetadataWorkerClient {
  private worker: WorkerLike | null = null;
  private isReady = false;
  private workerFailed = false;
  private disposed = false;
  private counter = 0;
  private readyTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly queued: QueuedJob[] = [];
  private readonly pending = new Map<string, PendingJob>();
  private readonly readyTimeoutMs: number;
  private readonly requestTimeoutMs: number;

  constructor(options: MetadataWorkerClientOptions = {}) {
    this.readyTimeoutMs = options.readyTimeoutMs ?? WORKER_READY_TIMEOUT_MS;
    this.requestTimeoutMs =
      options.requestTimeoutMs ?? WORKER_REQUEST_TIMEOUT_MS;

    if (!options.createWorker) {
      this.workerFailed = true;
      return;
    }

    try {
      const worker = options.createWorker();
      this.worker = worker;

      this.readyTimer = setTimeout(() => {
        if (!this.isReady && !this.disposed) {
          this.failWorker("Worker ready timeout; falling back to main thread.");
        }
      }, this.readyTimeoutMs);

      worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
        if (this.disposed) return;
        const msg = event.data;
        if (!msg || typeof msg !== "object") return;

        if (!("id" in msg)) {
          if (msg.type === "ready") {
            this.handleReady();
          }
          return;
        }

        const job = this.pending.get(msg.id);
        if (!job) return;
        this.pending.delete(msg.id);
        clearTimeout(job.timer);

        if (msg.ok) {
          job.resolve(msg.result);
        } else {
          job.reject(
            new MetadataProcessorError(msg.errorCode, msg.message, msg.format)
          );
        }
      };

      worker.onerror = () => {
        if (this.disposed) return;
        this.failWorker("Worker encountered an error; falling back to main thread.");
      };

      worker.onmessageerror = () => {
        if (this.disposed) return;
        this.failWorker(
          "Worker message deserialization failed; falling back to main thread."
        );
      };
    } catch {
      this.workerFailed = true;
      this.worker = null;
    }
  }

  private handleReady(): void {
    if (this.disposed || this.workerFailed || this.isReady) return;
    this.isReady = true;
    if (this.readyTimer !== null) {
      clearTimeout(this.readyTimer);
      this.readyTimer = null;
    }
    this.flushQueue();
  }

  private flushQueue(): void {
    while (this.queued.length > 0 && !this.workerFailed && !this.disposed) {
      const job = this.queued.shift();
      if (!job) break;
      this.dispatchToWorker(job);
    }
  }

  private dispatchToWorker(job: QueuedJob): void {
    const worker = this.worker;
    if (!worker || this.workerFailed || this.disposed) {
      clearTimeout(job.timer);
      job.reject(new WorkerFallbackError("Worker unavailable."));
      return;
    }

    this.pending.set(job.id, {
      resolve: job.resolve,
      reject: job.reject,
      timer: job.timer,
    });

    try {
      const transferableCopy = job.payload.bytes.slice();
      const message: WorkerRequest =
        job.payload.type === "inspect"
          ? {
              id: job.id,
              type: "inspect",
              bytes: transferableCopy,
            }
          : {
              id: job.id,
              type: "clean",
              bytes: transferableCopy,
              keepIcc: job.payload.keepIcc,
              reencodeFallback: job.payload.reencodeFallback,
              format: job.payload.format,
              entries: job.payload.entries,
            };

      worker.postMessage(message, [transferableCopy.buffer]);
    } catch {
      this.pending.delete(job.id);
      clearTimeout(job.timer);
      this.failWorker("Failed to post message to worker.");
      job.reject(new WorkerFallbackError("Failed to post message to worker."));
    }
  }

  private failWorker(reason: string): void {
    this.workerFailed = true;
    this.isReady = false;

    if (this.readyTimer !== null) {
      clearTimeout(this.readyTimer);
      this.readyTimer = null;
    }

    if (this.worker) {
      try {
        this.worker.terminate();
      } catch {
        // Ignore terminate errors
      }
      this.worker = null;
    }

    while (this.queued.length > 0) {
      const job = this.queued.shift();
      if (!job) continue;
      clearTimeout(job.timer);
      job.reject(new WorkerFallbackError(reason));
    }

    for (const [id, job] of this.pending.entries()) {
      this.pending.delete(id);
      clearTimeout(job.timer);
      job.reject(new WorkerFallbackError(reason));
    }
  }

  private runInWorker<T extends InspectionResult | CleanProcessResult>(
    payload: WorkerRequestPayload
  ): Promise<T> {
    if (this.disposed) {
      return Promise.reject(
        new MetadataProcessorError("UNKNOWN", "Metadata processor disposed.")
      );
    }

    if (!this.worker || this.workerFailed) {
      return Promise.reject(new WorkerFallbackError("Worker unavailable."));
    }

    const id = `job-${++this.counter}`;

    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        const queuedIndex = this.queued.findIndex((item) => item.id === id);
        if (queuedIndex !== -1) {
          this.queued.splice(queuedIndex, 1);
        }
        this.pending.delete(id);
        this.failWorker(
          "Worker request timed out; falling back to main thread."
        );
        reject(
          new WorkerFallbackError(
            "Worker request timed out; falling back to main thread."
          )
        );
      }, this.requestTimeoutMs);

      const job: QueuedJob = {
        id,
        payload,
        resolve: resolve as QueuedJob["resolve"],
        reject,
        timer,
      };

      if (this.isReady) {
        this.dispatchToWorker(job);
      } else {
        this.queued.push(job);
      }
    });
  }

  async inspect(bytes: Uint8Array): Promise<InspectionResult> {
    if (this.worker && !this.workerFailed) {
      try {
        return await this.runInWorker<InspectionResult>({
          type: "inspect",
          bytes,
        });
      } catch (err) {
        if (!shouldFallback(err)) {
          throw toProcessorError(err);
        }
      }
    }

    try {
      return inspectImage(bytes);
    } catch (err) {
      throw toProcessorError(err);
    }
  }

  async clean(params: {
    bytes: Uint8Array;
    keepIcc: boolean;
    reencodeFallback: boolean;
    format: ImageFormat;
    entries: MetadataEntry[];
  }): Promise<CleanProcessResult> {
    if (this.worker && !this.workerFailed) {
      try {
        return await this.runInWorker<CleanProcessResult>({
          type: "clean",
          ...params,
        });
      } catch (err) {
        if (!shouldFallback(err)) {
          throw toProcessorError(err);
        }
      }
    }

    try {
      return await executeClean(params);
    } catch (err) {
      throw toProcessorError(err);
    }
  }

  dispose(): void {
    this.disposed = true;
    this.isReady = false;
    this.workerFailed = true;

    if (this.readyTimer !== null) {
      clearTimeout(this.readyTimer);
      this.readyTimer = null;
    }

    if (this.worker) {
      try {
        this.worker.terminate();
      } catch {
        // Ignore terminate errors
      }
      this.worker = null;
    }

    while (this.queued.length > 0) {
      const job = this.queued.shift();
      if (!job) continue;
      clearTimeout(job.timer);
      job.reject(
        new MetadataProcessorError("UNKNOWN", "Metadata processor disposed.")
      );
    }

    for (const [id, job] of this.pending.entries()) {
      this.pending.delete(id);
      clearTimeout(job.timer);
      job.reject(
        new MetadataProcessorError("UNKNOWN", "Metadata processor disposed.")
      );
    }
  }
}
