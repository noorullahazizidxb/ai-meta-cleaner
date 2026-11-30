import { describe, expect, it, vi } from "vitest";
import { InMemoryRateLimiter, processFeedbackRequest } from "../feedback";
import type { RecaptchaConfig } from "../recaptcha-enterprise";

const SAMPLE_CONFIG: RecaptchaConfig = {
  projectId: "test-project",
  apiKey: "test-api-key",
  siteKey: "test-site-key",
  minScore: 0.5,
};

describe("feedback handler logic", () => {
  it("returns 503 in production when reCAPTCHA Enterprise config is missing", async () => {
    const logMock = vi.fn();
    const res = await processFeedbackRequest(
      { message: "Great tool!" },
      {
        nodeEnv: "production",
        recaptchaConfig: undefined,
        clientIp: "127.0.0.1",
        rateLimiter: new InMemoryRateLimiter(),
        verifyRecaptcha: vi.fn(),
        onLogFeedback: logMock,
      }
    );

    expect(res.status).toBe(503);
    expect(res.body).toEqual({ ok: false, error: "Feedback disabled" });
    expect(logMock).not.toHaveBeenCalled();
  });

  it("accepts valid payload without config in development", async () => {
    const logMock = vi.fn();
    const verifyMock = vi.fn();
    const res = await processFeedbackRequest(
      { email: "user@example.com", message: "Works nicely on PNGs!" },
      {
        nodeEnv: "development",
        recaptchaConfig: undefined,
        clientIp: "127.0.0.1",
        rateLimiter: new InMemoryRateLimiter(),
        verifyRecaptcha: verifyMock,
        onLogFeedback: logMock,
      }
    );

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
    expect(verifyMock).not.toHaveBeenCalled();
    expect(logMock).toHaveBeenCalledWith({
      email: "user@example.com",
      message: "Works nicely on PNGs!",
    });
  });

  it("rejects invalid email, short messages, and missing token with 400", async () => {
    const baseDeps = {
      nodeEnv: "development",
      recaptchaConfig: undefined,
      clientIp: "127.0.0.1",
      rateLimiter: new InMemoryRateLimiter(),
      verifyRecaptcha: vi.fn(),
      onLogFeedback: vi.fn(),
    };

    const shortMsg = await processFeedbackRequest({ message: "hi" }, baseDeps);
    expect(shortMsg.status).toBe(400);

    const badEmail = await processFeedbackRequest(
      { email: "not-an-email", message: "Valid feedback message" },
      baseDeps
    );
    expect(badEmail.status).toBe(400);

    const missingToken = await processFeedbackRequest(
      { message: "Hello there!" },
      {
        ...baseDeps,
        nodeEnv: "production",
        recaptchaConfig: SAMPLE_CONFIG,
      }
    );
    expect(missingToken.status).toBe(400);
  });

  it("returns 403 with reason on verification failures (low_score, invalid_token, action_mismatch)", async () => {
    const logMock = vi.fn();

    for (const reason of [
      "low_score",
      "invalid_token",
      "action_mismatch",
    ] as const) {
      const verifier = vi.fn().mockResolvedValue({ ok: false, reason });
      const res = await processFeedbackRequest(
        { message: "Hello there!", recaptchaToken: "tok", action: "feedback" },
        {
          nodeEnv: "production",
          recaptchaConfig: SAMPLE_CONFIG,
          clientIp: "1.2.3.4",
          rateLimiter: new InMemoryRateLimiter(),
          verifyRecaptcha: verifier,
          onLogFeedback: logMock,
        }
      );
      expect(res.status).toBe(403);
      expect(res.body).toEqual({
        ok: false,
        error: "Verification failed.",
        reason,
      });
    }

    expect(logMock).not.toHaveBeenCalled();
  });

  it("returns 502 on upstream verification error or thrown verifier error", async () => {
    const logMock = vi.fn();

    const upstreamRes = await processFeedbackRequest(
      { message: "Hello there!", recaptchaToken: "tok" },
      {
        nodeEnv: "production",
        recaptchaConfig: SAMPLE_CONFIG,
        clientIp: "1.2.3.4",
        rateLimiter: new InMemoryRateLimiter(),
        verifyRecaptcha: vi
          .fn()
          .mockResolvedValue({ ok: false, reason: "upstream_error" }),
        onLogFeedback: logMock,
      }
    );
    expect(upstreamRes.status).toBe(502);
    expect(upstreamRes.body.reason).toBe("upstream_error");

    const thrownRes = await processFeedbackRequest(
      { message: "Hello there!", recaptchaToken: "tok" },
      {
        nodeEnv: "production",
        recaptchaConfig: SAMPLE_CONFIG,
        clientIp: "1.2.3.4",
        rateLimiter: new InMemoryRateLimiter(),
        verifyRecaptcha: vi.fn().mockRejectedValue(new Error("boom")),
        onLogFeedback: logMock,
      }
    );
    expect(thrownRes.status).toBe(502);
    expect(thrownRes.body.reason).toBe("upstream_error");
    expect(logMock).not.toHaveBeenCalled();
  });

  it("returns 200 and logs score when verification succeeds", async () => {
    const logMock = vi.fn();
    const verifier = vi.fn().mockResolvedValue({ ok: true, score: 0.9 });

    const okRes = await processFeedbackRequest(
      {
        email: "",
        message: "Valid feedback with token",
        recaptchaToken: "tok",
        action: "feedback",
      },
      {
        nodeEnv: "production",
        recaptchaConfig: SAMPLE_CONFIG,
        clientIp: "1.2.3.4",
        rateLimiter: new InMemoryRateLimiter(),
        verifyRecaptcha: verifier,
        onLogFeedback: logMock,
      }
    );

    expect(okRes.status).toBe(200);
    expect(okRes.body).toEqual({ ok: true });
    expect(verifier).toHaveBeenCalledWith({
      token: "tok",
      config: SAMPLE_CONFIG,
      expectedAction: "feedback",
    });
    expect(logMock).toHaveBeenCalledWith({
      email: null,
      message: "Valid feedback with token",
      score: 0.9,
    });
  });

  it("enforces per-IP rate limiting with 429", async () => {
    const limiter = new InMemoryRateLimiter(2, 60_000);
    const deps = {
      nodeEnv: "development",
      recaptchaConfig: undefined,
      clientIp: "10.0.0.5",
      rateLimiter: limiter,
      verifyRecaptcha: vi.fn(),
      onLogFeedback: vi.fn(),
    };

    const r1 = await processFeedbackRequest({ message: "First message" }, deps);
    const r2 = await processFeedbackRequest({ message: "Second message" }, deps);
    const r3 = await processFeedbackRequest({ message: "Third message" }, deps);

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(429);
  });
});
