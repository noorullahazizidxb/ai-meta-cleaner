import { inspectImage } from "../lib/metadata";
import {
  classifyProcessorError,
  executeClean,
  type WorkerMessage,
  type WorkerReadyMessage,
  type WorkerRequest,
  type WorkerResponse,
} from "../lib/processor";

interface WorkerGlobalScopeLike {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage(message: WorkerMessage, transfer?: Transferable[]): void;
}

const workerGlobal = self as unknown as WorkerGlobalScopeLike;

workerGlobal.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const req = event.data;
  if (!req || typeof req !== "object" || typeof req.id !== "string") {
    return;
  }

  try {
    if (req.type === "inspect") {
      const result = inspectImage(req.bytes);
      const response: WorkerResponse = {
        id: req.id,
        ok: true,
        type: "inspect",
        result,
      };
      workerGlobal.postMessage(response);
      return;
    }

    if (req.type === "clean") {
      const result = await executeClean({
        bytes: req.bytes,
        keepIcc: req.keepIcc,
        reencodeFallback: req.reencodeFallback,
        format: req.format,
        entries: req.entries,
      });

      const transferBytes = result.bytes.slice();

      const response: WorkerResponse = {
        id: req.id,
        ok: true,
        type: "clean",
        result: {
          ...result,
          bytes: transferBytes,
        },
      };
      workerGlobal.postMessage(response, [transferBytes.buffer]);
    }
  } catch (err) {
    const classified = classifyProcessorError(err);
    const response: WorkerResponse = {
      id: req.id,
      ok: false,
      errorCode: classified.errorCode,
      message: classified.message,
      format: classified.format,
    };
    workerGlobal.postMessage(response);
  }
};

const readyMessage: WorkerReadyMessage = { type: "ready" };
workerGlobal.postMessage(readyMessage);
