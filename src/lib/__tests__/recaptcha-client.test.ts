import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  executeRecaptcha,
  loadRecaptchaEnterprise,
  resetRecaptchaLoaderForTest,
} from "../recaptcha-client";

interface FakeScript {
  src: string;
  async: boolean;
  defer: boolean;
  dataset: Record<string, string>;
  onload: (() => void) | null;
  onerror: (() => void) | null;
  addEventListener: ReturnType<typeof vi.fn>;
}

describe("recaptcha-client", () => {
  beforeEach(() => {
    resetRecaptchaLoaderForTest();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    resetRecaptchaLoaderForTest();
  });

  it("loads enterprise.js once and is idempotent across concurrent calls", async () => {
    const appended: FakeScript[] = [];
    const fakeDocument = {
      querySelector: vi.fn(() => null),
      createElement: vi.fn(() => {
        const script: FakeScript = {
          src: "",
          async: false,
          defer: false,
          dataset: {},
          onload: null,
          onerror: null,
          addEventListener: vi.fn(),
        };
        return script;
      }),
      head: {
        appendChild: vi.fn((node: FakeScript) => {
          appended.push(node);
          return node;
        }),
      },
    };

    vi.stubGlobal("window", {});
    vi.stubGlobal("document", fakeDocument);

    const p1 = loadRecaptchaEnterprise("site-abc");
    const p2 = loadRecaptchaEnterprise("site-abc");

    expect(p1).toBe(p2);
    expect(appended).toHaveLength(1);
    expect(appended[0]?.src).toBe(
      "https://www.google.com/recaptcha/enterprise.js?render=site-abc"
    );
    expect(appended[0]?.dataset.amcRecaptcha).toBe("true");

    appended[0]?.onload?.();
    await Promise.all([p1, p2]);
  });

  it("executes grecaptcha.enterprise.ready -> execute with feedback action", async () => {
    const executeMock = vi.fn().mockResolvedValue("enterprise-token-123");
    const readyMock = vi.fn((cb: () => void) => cb());

    vi.stubGlobal("window", {
      grecaptcha: {
        enterprise: {
          ready: readyMock,
          execute: executeMock,
        },
      },
    });
    vi.stubGlobal("document", {});

    const token = await executeRecaptcha("site-abc", "feedback");

    expect(token).toBe("enterprise-token-123");
    expect(readyMock).toHaveBeenCalledTimes(1);
    expect(executeMock).toHaveBeenCalledWith("site-abc", {
      action: "feedback",
    });
  });

  it("returns undefined safely when siteKey is empty or enterprise is unavailable", async () => {
    vi.stubGlobal("window", {});
    vi.stubGlobal("document", {
      querySelector: vi.fn(() => null),
      createElement: vi.fn(() => ({
        src: "",
        async: false,
        defer: false,
        dataset: {},
        onload: null as (() => void) | null,
        onerror: null as (() => void) | null,
      })),
      head: {
        appendChild: vi.fn((node: { onerror: (() => void) | null }) => {
          queueMicrotask(() => node.onerror?.());
          return node;
        }),
      },
    });

    expect(await executeRecaptcha("")).toBeUndefined();
    expect(await executeRecaptcha("site-abc", "feedback")).toBeUndefined();
  });
});
