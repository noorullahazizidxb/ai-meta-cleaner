import { NextResponse } from "next/server";
import {
  InMemoryRateLimiter,
  processFeedbackRequest,
  verifyRecaptchaToken,
} from "@/lib/feedback";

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

  const outcome = await processFeedbackRequest(rawBody, {
    nodeEnv: process.env.NODE_ENV,
    recaptchaSecretKey: process.env.RECAPTCHA_SECRET_KEY?.trim() || undefined,
    clientIp: getClientIp(request),
    rateLimiter: globalRateLimiter,
    verifyRecaptcha: verifyRecaptchaToken,
    onLogFeedback: (entry) => {
      console.info("[feedback]", {
        hasEmail: Boolean(entry.email),
        email: entry.email,
        message: entry.message,
        receivedAt: new Date().toISOString(),
      });
    },
  });

  return NextResponse.json(outcome.body, { status: outcome.status });
}
