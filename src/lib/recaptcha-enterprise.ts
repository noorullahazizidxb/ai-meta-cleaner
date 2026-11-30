export const DEFAULT_RECAPTCHA_MIN_SCORE = 0.5;
export const DEFAULT_ASSESSMENT_TIMEOUT_MS = 5_000;

export type RecaptchaFailureReason =
  | "invalid_token"
  | "action_mismatch"
  | "low_score"
  | "upstream_error";

export interface RecaptchaAssessmentResult {
  ok: boolean;
  score?: number;
  reason?: RecaptchaFailureReason;
  invalidReason?: string;
}

export interface CreateAssessmentInput {
  token: string;
  siteKey: string;
  expectedAction: string;
  projectId: string;
  apiKey: string;
  minScore?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export interface RecaptchaConfig {
  projectId: string;
  apiKey: string;
  siteKey: string;
  minScore: number;
}

interface GoogleAssessmentResponse {
  tokenProperties?: {
    valid?: boolean;
    invalidReason?: string;
    action?: string;
  };
  riskAnalysis?: {
    score?: number;
  };
  error?: {
    code?: number;
    status?: string;
  };
}

function parseMinScore(raw: string | undefined): number {
  const trimmed = raw?.trim();
  if (!trimmed) return DEFAULT_RECAPTCHA_MIN_SCORE;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
    return DEFAULT_RECAPTCHA_MIN_SCORE;
  }
  return parsed;
}

/**
 * Resolves reCAPTCHA Enterprise configuration from environment variables.
 * Returns undefined unless all three required variables are non-empty.
 */
export function getRecaptchaConfig(
  env: Record<string, string | undefined> = process.env
): RecaptchaConfig | undefined {
  const projectId = env.RECAPTCHA_PROJECT_ID?.trim() || undefined;
  const apiKey = env.RECAPTCHA_ENTERPRISE_API_KEY?.trim() || undefined;
  const siteKey = env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY?.trim() || undefined;

  if (!projectId || !apiKey || !siteKey) {
    return undefined;
  }

  return {
    projectId,
    apiKey,
    siteKey,
    minScore: parseMinScore(env.RECAPTCHA_MIN_SCORE),
  };
}

/**
 * Calls Google reCAPTCHA Enterprise assessments.create API and evaluates token validity,
 * expected action, and minimum risk score. Never logs API keys or tokens.
 */
export async function createAssessment({
  token,
  siteKey,
  expectedAction,
  projectId,
  apiKey,
  minScore = DEFAULT_RECAPTCHA_MIN_SCORE,
  timeoutMs = DEFAULT_ASSESSMENT_TIMEOUT_MS,
  fetchImpl = fetch,
}: CreateAssessmentInput): Promise<RecaptchaAssessmentResult> {
  const url = `https://recaptchaenterprise.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/assessments?key=${encodeURIComponent(apiKey)}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: {
          token,
          siteKey,
          expectedAction,
        },
      }),
      signal: controller.signal,
      cache: "no-store",
    });
  } catch {
    return { ok: false, reason: "upstream_error" };
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    return { ok: false, reason: "upstream_error" };
  }

  let data: GoogleAssessmentResponse;
  try {
    data = (await response.json()) as GoogleAssessmentResponse;
  } catch {
    return { ok: false, reason: "upstream_error" };
  }

  if (!data || typeof data !== "object" || data.error) {
    return { ok: false, reason: "upstream_error" };
  }

  const tokenProps = data.tokenProperties;
  if (tokenProps?.valid !== true) {
    return {
      ok: false,
      reason: "invalid_token",
      ...(tokenProps?.invalidReason
        ? { invalidReason: tokenProps.invalidReason }
        : {}),
    };
  }

  if (tokenProps.action !== expectedAction) {
    return {
      ok: false,
      reason: "action_mismatch",
    };
  }

  const rawScore = data.riskAnalysis?.score;
  const score =
    typeof rawScore === "number" && Number.isFinite(rawScore)
      ? rawScore
      : undefined;

  if (score === undefined || score < minScore) {
    return {
      ok: false,
      reason: "low_score",
      ...(score !== undefined ? { score } : {}),
    };
  }

  return {
    ok: true,
    score,
  };
}
