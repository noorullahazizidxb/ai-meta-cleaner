import { describe, expect, it, vi } from "vitest";
import { createAssessment, getRecaptchaConfig } from "../recaptcha-enterprise";

describe("getRecaptchaConfig", () => {
  it("returns undefined when any required variable is missing or blank", () => {
    expect(getRecaptchaConfig({})).toBeUndefined();
    expect(
      getRecaptchaConfig({
        RECAPTCHA_PROJECT_ID: "proj-1",
        RECAPTCHA_ENTERPRISE_API_KEY: "api-key",
      })
    ).toBeUndefined();
    expect(
      getRecaptchaConfig({
        RECAPTCHA_PROJECT_ID: "   ",
        RECAPTCHA_ENTERPRISE_API_KEY: "api-key",
        NEXT_PUBLIC_RECAPTCHA_SITE_KEY: "site-key",
      })
    ).toBeUndefined();
  });

  it("returns trimmed config with default minScore 0.5", () => {
    expect(
      getRecaptchaConfig({
        RECAPTCHA_PROJECT_ID: " proj-1 ",
        RECAPTCHA_ENTERPRISE_API_KEY: " key-1 ",
        NEXT_PUBLIC_RECAPTCHA_SITE_KEY: " site-1 ",
      })
    ).toEqual({
      projectId: "proj-1",
      apiKey: "key-1",
      siteKey: "site-1",
      minScore: 0.5,
    });
  });

  it("parses RECAPTCHA_MIN_SCORE when valid and falls back to 0.5 when invalid", () => {
    const base = {
      RECAPTCHA_PROJECT_ID: "proj-1",
      RECAPTCHA_ENTERPRISE_API_KEY: "key-1",
      NEXT_PUBLIC_RECAPTCHA_SITE_KEY: "site-1",
    };

    expect(
      getRecaptchaConfig({ ...base, RECAPTCHA_MIN_SCORE: "0.7" })?.minScore
    ).toBe(0.7);
    expect(
      getRecaptchaConfig({ ...base, RECAPTCHA_MIN_SCORE: "0" })?.minScore
    ).toBe(0);
    expect(
      getRecaptchaConfig({ ...base, RECAPTCHA_MIN_SCORE: "abc" })?.minScore
    ).toBe(0.5);
    expect(
      getRecaptchaConfig({ ...base, RECAPTCHA_MIN_SCORE: "1.2" })?.minScore
    ).toBe(0.5);
    expect(
      getRecaptchaConfig({ ...base, RECAPTCHA_MIN_SCORE: "-0.1" })?.minScore
    ).toBe(0.5);
  });
});

describe("createAssessment", () => {
  const baseInput = {
    token: "client-token",
    siteKey: "site-key-123",
    expectedAction: "feedback",
    projectId: "my/project",
    apiKey: "secret+key",
  };

  it("sends expected POST URL, JSON body, and AbortSignal, returning ok on valid high-score assessment", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          tokenProperties: { valid: true, action: "feedback" },
          riskAnalysis: { score: 0.85 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const result = await createAssessment({
      ...baseInput,
      fetchImpl: fetchMock,
    });

    expect(result).toEqual({ ok: true, score: 0.85 });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(
      "https://recaptchaenterprise.googleapis.com/v1/projects/my%2Fproject/assessments?key=secret%2Bkey"
    );
    expect(init?.method).toBe("POST");
    expect(init?.headers).toEqual({ "Content-Type": "application/json" });
    expect(JSON.parse(String(init?.body))).toEqual({
      event: {
        token: "client-token",
        siteKey: "site-key-123",
        expectedAction: "feedback",
      },
    });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it("returns invalid_token when tokenProperties.valid is false", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          tokenProperties: {
            valid: false,
            invalidReason: "EXPIRED",
            action: "feedback",
          },
          riskAnalysis: { score: 0.9 },
        }),
        { status: 200 }
      )
    );

    const result = await createAssessment({
      ...baseInput,
      fetchImpl: fetchMock,
    });

    expect(result).toEqual({
      ok: false,
      reason: "invalid_token",
      invalidReason: "EXPIRED",
    });
  });

  it("returns action_mismatch when tokenProperties.action differs from expectedAction", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          tokenProperties: { valid: true, action: "login" },
          riskAnalysis: { score: 0.9 },
        }),
        { status: 200 }
      )
    );

    const result = await createAssessment({
      ...baseInput,
      fetchImpl: fetchMock,
    });

    expect(result).toEqual({ ok: false, reason: "action_mismatch" });
  });

  it("returns low_score when score is below threshold or missing", async () => {
    const lowFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          tokenProperties: { valid: true, action: "feedback" },
          riskAnalysis: { score: 0.2 },
        }),
        { status: 200 }
      )
    );

    expect(
      await createAssessment({ ...baseInput, fetchImpl: lowFetch })
    ).toEqual({
      ok: false,
      reason: "low_score",
      score: 0.2,
    });

    const missingScoreFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          tokenProperties: { valid: true, action: "feedback" },
        }),
        { status: 200 }
      )
    );

    expect(
      await createAssessment({ ...baseInput, fetchImpl: missingScoreFetch })
    ).toEqual({
      ok: false,
      reason: "low_score",
    });
  });

  it("returns upstream_error on non-200 status, network error, error payload, or timeout", async () => {
    const non200 = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("Forbidden", { status: 403 }));
    expect(
      await createAssessment({ ...baseInput, fetchImpl: non200 })
    ).toEqual({ ok: false, reason: "upstream_error" });

    const networkErr = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new Error("ECONNRESET"));
    expect(
      await createAssessment({ ...baseInput, fetchImpl: networkErr })
    ).toEqual({ ok: false, reason: "upstream_error" });

    const apiErrorBody = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({ error: { code: 400, status: "INVALID_ARGUMENT" } }),
        { status: 200 }
      )
    );
    expect(
      await createAssessment({ ...baseInput, fetchImpl: apiErrorBody })
    ).toEqual({ ok: false, reason: "upstream_error" });

    vi.useFakeTimers();
    try {
      const hangingFetch = vi.fn<typeof fetch>(
        (_url, init) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              reject(new DOMException("Aborted", "AbortError"));
            });
          })
      );

      const pending = createAssessment({
        ...baseInput,
        timeoutMs: 50,
        fetchImpl: hangingFetch,
      });
      await vi.advanceTimersByTimeAsync(60);
      expect(await pending).toEqual({ ok: false, reason: "upstream_error" });
    } finally {
      vi.useRealTimers();
    }
  });
});
