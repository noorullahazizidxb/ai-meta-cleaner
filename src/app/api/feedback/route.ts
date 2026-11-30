import { NextResponse } from "next/server";
import { InMemoryRateLimiter, processFeedbackRequest } from "@/lib/feedback";
import {
  createAssessment,
  getRecaptchaConfig,
} from "@/lib/recaptcha-enterprise";

const globalRateLimiter = new InMemoryRateLimiter(5, 60_000);

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON body" },
      { status: 400 }
    );
  }

  const recaptchaConfig = getRecaptchaConfig();

  const outcome = await processFeedbackRequest(rawBody, {
    nodeEnv: process.env.NODE_ENV,
    recaptchaConfig,
    clientIp: getClientIp(request),
    rateLimiter: globalRateLimiter,
    verifyRecaptcha: ({ token, config, expectedAction }) =>
      createAssessment({
        token,
        siteKey: config.siteKey,
        expectedAction,
        projectId: config.projectId,
        apiKey: config.apiKey,
        minScore: config.minScore,
      }),
    onLogFeedback: (entry) => {
      console.info("[feedback]", {
        hasEmail: Boolean(entry.email),
        email: entry.email,
        emailLength: entry.email ? entry.email.length : 0,
        messageLength: entry.message.length,
        message: entry.message,
        score: entry.score ?? null,
        receivedAt: new Date().toISOString(),
      });
    },
  });

  if (outcome.status === 403 || outcome.status === 502) {
    console.warn("[feedback] verification failed", {
      status: outcome.status,
      reason: outcome.body.reason ?? "unknown",
    });
  }

  return NextResponse.json(outcome.body, { status: outcome.status });
}
