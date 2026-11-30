import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MetadataProcessorError,
  MetadataWorkerClient,
  WORKER_READY_TIMEOUT_MS,
  WORKER_REQUEST_TIMEOUT_MS,
  type WorkerLike,
} from "../worker-client";
import type { WorkerMessage, WorkerRequest } from "../processor";

const JPEG_FIXTURE = new Uint8Array(
  fs.readFileSync(
    path.resolve(__dirname, "../metadata/__tests__/fixtures/ai-firefly.jpg")
  )
);

class MockWorker implements WorkerLike {
  onmessage: ((event: MessageEvent<WorkerMessage>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  onmessageerror: ((event: MessageEvent) => void) | null = null;
  posted: Array<{ message: WorkerRequest; transfer?: Transferable[] }> = [];
  terminated = false;

  postMessage(message: WorkerRequest, transfer?: Transferable[]): void {
    this.posted.push({ message, transfer });
  }

  terminate(): void {
    this.terminated = true;
  }

  emitMessage(data: WorkerMessage): void {
    this.onmessage?.({ data } as MessageEvent<WorkerMessage>);
  }

  emitError(): void {
    this.onerror?.(new Event("error") as ErrorEvent);
  }

  emitMessageError(): void {
    this.onmessageerror?.({} as MessageEvent);
  }
}

describe("MetadataWorkerClient", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("queues requests until worker posts {type:'ready'} and transfers byte copies", async () => {
    const worker = new MockWorker();
    const client = new MetadataWorkerClient({
      createWorker: () => worker,
    });

    const inputCopy = JPEG_FIXTURE.slice();
    const pendingPromise = client.inspect(inputCopy);

    // Queued before ready — not posted yet
    expect(worker.posted).toHaveLength(0);

    // Worker announces ready
    worker.emitMessage({ type: "ready" });
    expect(worker.posted).toHaveLength(1);

    const sent = worker.posted[0]!;
    expect(sent.message.type).toBe("inspect");
    expect(sent.transfer).toHaveLength(1);
    // Transferred buffer must be a copy, not the caller's underlying buffer
    expect(sent.transfer?.[0]).not.toBe(inputCopy.buffer);
    expect(sent.transfer?.[0]).toBe(sent.message.bytes.buffer);
    expect(inputCopy.byteLength).toBe(JPEG_FIXTURE.byteLength);

    worker.emitMessage({
      id: sent.message.id,
      ok: true,
      type: "inspect",
      result: {
        format: "jpeg",
        entries: [],
        aiSignals: 4,
        totalMetadataBytes: 120,
      },
    });

    const result = await pendingPromise;
    expect(result.format).toBe("jpeg");
    expect(result.aiSignals).toBe(4);
    client.dispose();
  });

  it("falls back to main thread when worker is not ready within ~3s", async () => {
    vi.useFakeTimers();
    const worker = new MockWorker();
    const client = new MetadataWorkerClient({
      createWorker: () => worker,
    });

    const inputCopy = JPEG_FIXTURE.slice();
    const promise = client.inspect(inputCopy);

    await vi.advanceTimersByTimeAsync(WORKER_READY_TIMEOUT_MS);

    const result = await promise;
    expect(worker.terminated).toBe(true);
    expect(result.format).toBe("jpeg");
    expect(result.aiSignals).toBeGreaterThanOrEqual(4);
    client.dispose();
  });

  it("falls back to main thread when a request times out after ~15s", async () => {
    vi.useFakeTimers();
    const worker = new MockWorker();
    const client = new MetadataWorkerClient({
      createWorker: () => worker,
    });

    worker.emitMessage({ type: "ready" });
    const inputCopy = JPEG_FIXTURE.slice();
    const promise = client.inspect(inputCopy);
    expect(worker.posted).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(WORKER_REQUEST_TIMEOUT_MS);

    const result = await promise;
    expect(worker.terminated).toBe(true);
    expect(result.format).toBe("jpeg");
    expect(result.aiSignals).toBeGreaterThanOrEqual(4);
    client.dispose();
  });

  it("falls back to main thread on worker error and messageerror", async () => {
    const worker1 = new MockWorker();
    const client1 = new MetadataWorkerClient({
      createWorker: () => worker1,
    });
    const p1 = client1.inspect(JPEG_FIXTURE.slice());
    worker1.emitError();
    const res1 = await p1;
    expect(worker1.terminated).toBe(true);
    expect(res1.format).toBe("jpeg");
    client1.dispose();

    const worker2 = new MockWorker();
    const client2 = new MetadataWorkerClient({
      createWorker: () => worker2,
    });
    worker2.emitMessage({ type: "ready" });
    const p2 = client2.clean({
      bytes: JPEG_FIXTURE.slice(),
      keepIcc: true,
      reencodeFallback: false,
      format: "jpeg",
      entries: [],
    });
    worker2.emitMessageError();
    const res2 = await p2;
    expect(worker2.terminated).toBe(true);
    expect(res2.bytes.byteLength).toBeLessThan(JPEG_FIXTURE.byteLength);
    client2.dispose();
  });

  it("propagates real image errors from worker without falling back", async () => {
    const worker = new MockWorker();
    const client = new MetadataWorkerClient({
      createWorker: () => worker,
    });
    worker.emitMessage({ type: "ready" });

    const promise = client.inspect(new Uint8Array([0xff, 0xd8, 0xff]));
    const sent = worker.posted[0]!;
    worker.emitMessage({
      id: sent.message.id,
      ok: false,
      errorCode: "CORRUPT_IMAGE",
      message: "Truncated JPEG",
    });

    await expect(promise).rejects.toMatchObject({
      name: "MetadataProcessorError",
      code: "CORRUPT_IMAGE",
      message: "Truncated JPEG",
    });
    expect(worker.terminated).toBe(false);
    await expect(
      Promise.reject(new MetadataProcessorError("CORRUPT_IMAGE", "Truncated JPEG"))
    ).rejects.toBeInstanceOf(MetadataProcessorError);
    client.dispose();
  });
});
