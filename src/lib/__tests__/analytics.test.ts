import { afterEach, describe, expect, it, vi } from "vitest";
import { track } from "../analytics";

describe("analytics track()", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.NEXT_PUBLIC_GA_ID;
  });

  it("no-ops when GA ID is absent", () => {
    const gtagMock = vi.fn();
    vi.stubGlobal("window", { gtag: gtagMock });

    const sent = track("files_added", { count: 3 }, undefined);
    expect(sent).toBe(false);
    expect(gtagMock).not.toHaveBeenCalled();
  });

  it("no-ops when window or gtag is absent even if GA ID is provided", () => {
    vi.stubGlobal("window", {});
    expect(track("clean_completed", { count: 2 }, "G-TEST1234")).toBe(false);
  });

  it("forwards count-only event when GA ID and window.gtag are present", () => {
    const gtagMock = vi.fn();
    vi.stubGlobal("window", { gtag: gtagMock });

    const sent = track("clean_completed", { count: 4.8 }, "G-TEST1234");
    expect(sent).toBe(true);
    expect(gtagMock).toHaveBeenCalledTimes(1);
    expect(gtagMock).toHaveBeenCalledWith("event", "clean_completed", {
      count: 4,
    });
  });
});
