import { z } from "zod";

export const feedbackPayloadSchema = z.object({
  email: z
    .string()
    .trim()
    .max(254, "Email is too long")
    .email("Invalid email address")
    .optional()
    .or(z.literal("")),
  message: z
    .string()
    .trim()
    .min(5, "Message must be at least 5 characters")
    .max(2000, "Message must be at most 2000 characters"),
  recaptchaToken: z.string().trim().optional(),
});

export type FeedbackPayload = z.infer<typeof feedbackPayloadSchema>;

export interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export class InMemoryRateLimiter {
  private readonly store = new Map<string, RateLimitEntry>();
  private readonly maxRequests: number;
  private readonly windowMs: number;

  constructor(maxRequests = 5, windowMs = 60_000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  check(key: string, now = Date.now()): { allowed: boolean; retryAfterSec: number } {
    const existing = this.store.get(key);
    if (!existing || now >= existing.resetAt) {
      this.store.set(key, { count: 1, resetAt: now + this.windowMs });
      return { allowed: true, retryAfterSec: 0 };
    }

    if (existing.count >= this.maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      return { allowed: false, retryAfterSec };
    }

    existing.count += 1;
    return { allowed: true, retryAfterSec: 0 };
  }
}

export interface RecaptchaVerifyResult {
  success: boolean;
  score?: number;
}

export type VerifyRecaptchaFn = (
  token: string,
  secretKey: string
) => Promise<RecaptchaVerifyResult>;

export async function verifyRecaptchaToken(
  token: string,
  secretKey: string
): Promise<RecaptchaVerifyResult> {
  const body = new URLSearchParams({
    secret: secretKey,
    response: token,
  });

  const response = await fetch("https://www.google.com/recaptcha/api/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  if (!response.ok) {
    return { success: false };
  }

  const data = (await response.json()) as { success?: boolean; score?: number };
  return {
    success: Boolean(data.success),
    score: typeof data.score === "number" ? data.score : undefined,
  };
}

export interface FeedbackHandlerDeps {
  nodeEnv: string | undefined;
  recaptchaSecretKey: string | undefined;
  clientIp: string;
  rateLimiter: InMemoryRateLimiter;
  verifyRecaptcha: VerifyRecaptchaFn;
  onLogFeedback: (entry: { email: string | null; message: string }) => void;
}

export interface FeedbackHandlerOutcome {
  status: number;
  body: {
    ok: boolean;
    error?: string;
  };
}

export async function processFeedbackRequest(
  rawBody: unknown,
  deps: FeedbackHandlerDeps
): Promise<FeedbackHandlerOutcome> {
  if (!deps.recaptchaSecretKey && deps.nodeEnv === "production") {
    return {
      status: 503,
      body: { ok: false, error: "Feedback disabled" },
    };
  }

  const rate = deps.rateLimiter.check(deps.clientIp);
  if (!rate.allowed) {
    return {
      status: 429,
      body: { ok: false, error: "Too many requests. Please try again later." },
    };
  }

  const parsed = feedbackPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Invalid feedback payload";
    return {
      status: 400,
      body: { ok: false, error: firstIssue },
    };
  }

  if (deps.recaptchaSecretKey) {
    const token = parsed.data.recaptchaToken;
    if (!token) {
      return {
        status: 400,
        body: { ok: false, error: "Verification token is required." },
      };
    }

    let verification: RecaptchaVerifyResult;
    try {
      verification = await deps.verifyRecaptcha(token, deps.recaptchaSecretKey);
    } catch {
      return {
        status: 502,
        body: { ok: false, error: "Verification service unreachable." },
      };
    }

    if (
      !verification.success ||
      typeof verification.score !== "number" ||
      verification.score < 0.5
    ) {
      return {
        status: 403,
        body: { ok: false, error: "Verification failed." },
      };
    }
  }

  const cleanEmail = parsed.data.email ? parsed.data.email : null;
  deps.onLogFeedback({
    email: cleanEmail,
    message: parsed.data.message,
  });

  return {
    status: 200,
    body: { ok: true },
  };
}
