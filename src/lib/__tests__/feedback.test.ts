import { describe, expect, it, vi } from "vitest";
import { InMemoryRateLimiter, processFeedbackRequest } from "../feedback";

describe("feedback handler logic", () => {
  it("returns 503 in production when RECAPTCHA_SECRET_KEY is missing", async () => {
    const logMock = vi.fn();
    const res = await processFeedbackRequest(
      { message: "Great tool!" },
      {
        nodeEnv: "production",
        recaptchaSecretKey: undefined,
        clientIp: "127.0.0.1",
        rateLimiter: new InMemoryRateLimiter(),
        verifyRecaptcha: vi.fn(),
        onLogFeedback: logMock,
      }
    );

    expect(res.status).toBe(503);
    expect(res.body.ok).toBe(false);
    expect(logMock).not.toHaveBeenCalled();
  });

  it("accepts valid payload without secret key in development", async () => {
    const logMock = vi.fn();
    const res = await processFeedbackRequest(
      { email: "user@example.com", message: "Works nicely on PNGs!" },
      {
        nodeEnv: "development",
        recaptchaSecretKey: undefined,
        clientIp: "127.0.0.1",
        rateLimiter: new InMemoryRateLimiter(),
        verifyRecaptcha: vi.fn(),
        onLogFeedback: logMock,
      }
    );

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(logMock).toHaveBeenCalledWith({
      email: "user@example.com",
      message: "Works nicely on PNGs!",
    });
  });

  it("rejects invalid email and short messages with 400", async () => {
    const baseDeps = {
      nodeEnv: "development",
      recaptchaSecretKey: undefined,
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
  });

  it("requires valid recaptcha token and score >= 0.5 when secret key is configured", async () => {
    const logMock = vi.fn();
    const verifyLowScore = vi.fn().mockResolvedValue({ success: true, score: 0.2 });
    const missingToken = await processFeedbackRequest(
      { message: "Hello there!" },
      {
        nodeEnv: "production",
        recaptchaSecretKey: "secret-key",
        clientIp: "1.2.3.4",
        rateLimiter: new InMemoryRateLimiter(),
        verifyRecaptcha: verifyLowScore,
        onLogFeedback: logMock,
      }
    );
    expect(missingToken.status).toBe(400);

    const lowScore = await processFeedbackRequest(
      { message: "Hello there!", recaptchaToken: "tok" },
      {
        nodeEnv: "production",
        recaptchaSecretKey: "secret-key",
        clientIp: "1.2.3.4",
        rateLimiter: new InMemoryRateLimiter(),
        verifyRecaptcha: verifyLowScore,
        onLogFeedback: logMock,
      }
    );
    expect(lowScore.status).toBe(403);
    expect(logMock).not.toHaveBeenCalled();

    const verifyHighScore = vi.fn().mockResolvedValue({ success: true, score: 0.9 });
    const okRes = await processFeedbackRequest(
      { email: "", message: "Valid feedback with token", recaptchaToken: "tok" },
      {
        nodeEnv: "production",
        recaptchaSecretKey: "secret-key",
        clientIp: "1.2.3.4",
        rateLimiter: new InMemoryRateLimiter(),
        verifyRecaptcha: verifyHighScore,
        onLogFeedback: logMock,
      }
    );
    expect(okRes.status).toBe(200);
    expect(logMock).toHaveBeenCalledWith({
      email: null,
      message: "Valid feedback with token",
    });
  });

  it("enforces per-IP rate limiting", async () => {
    const limiter = new InMemoryRateLimiter(2, 60_000);
    const deps = {
      nodeEnv: "development",
      recaptchaSecretKey: undefined,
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
