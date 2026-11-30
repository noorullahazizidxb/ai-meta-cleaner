"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useT } from "@/i18n/provider";

interface FeedbackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

declare global {
  interface Window {
    grecaptcha?: {
      ready: (cb: () => void) => void;
      execute: (
        siteKey: string,
        options: { action: string }
      ) => Promise<string>;
    };
  }
}

const RECAPTCHA_SITE_KEY =
  process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY?.trim() || undefined;

function loadRecaptchaScript(siteKey: string): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.grecaptcha) return Promise.resolve();

  const existing = document.querySelector<HTMLScriptElement>(
    'script[data-amc-recaptcha="true"]'
  );
  if (existing) {
    return new Promise((resolve) => {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => resolve(), { once: true });
    });
  }

  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(
      siteKey
    )}`;
    script.async = true;
    script.defer = true;
    script.dataset.amcRecaptcha = "true";
    script.onload = () => resolve();
    script.onerror = () => resolve();
    document.head.appendChild(script);
  });
}

async function getRecaptchaToken(siteKey: string): Promise<string | undefined> {
  await loadRecaptchaScript(siteKey);
  const grecaptcha = window.grecaptcha;
  if (!grecaptcha) return undefined;

  return new Promise((resolve) => {
    grecaptcha.ready(() => {
      grecaptcha
        .execute(siteKey, { action: "feedback" })
        .then((token) => resolve(token))
        .catch(() => resolve(undefined));
    });
  });
}

export function FeedbackDialog({ open, onOpenChange }: FeedbackDialogProps) {
  const { t } = useT();
  const [email, setEmail] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open && RECAPTCHA_SITE_KEY) {
      void loadRecaptchaScript(RECAPTCHA_SITE_KEY);
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (message.trim().length < 5) {
      setFormError(t.feedback.validationMin);
      return;
    }

    setSubmitting(true);
    try {
      let recaptchaToken: string | undefined;
      if (RECAPTCHA_SITE_KEY) {
        recaptchaToken = await getRecaptchaToken(RECAPTCHA_SITE_KEY);
      }

      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          message: message.trim(),
          recaptchaToken,
        }),
      });

      if (response.status === 503) {
        toast.error(t.feedback.disabledToast);
        return;
      }

      if (response.status === 429) {
        toast.error(t.feedback.rateLimitToast);
        return;
      }

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        setFormError(data.error || t.feedback.errorToast);
        return;
      }

      toast.success(t.feedback.successToast);
      setEmail("");
      setMessage("");
      onOpenChange(false);
    } catch {
      toast.error(t.feedback.errorToast);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-[22px] p-6 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t.feedback.title}</DialogTitle>
          <DialogDescription>{t.feedback.description}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="feedback-email"
              className="block text-sm font-medium text-foreground"
            >
              {t.feedback.emailLabel}
            </label>
            <input
              id="feedback-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t.feedback.emailPlaceholder}
              dir="ltr"
              className="min-h-11 w-full rounded-xl border border-input bg-background px-3.5 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="feedback-message"
              className="block text-sm font-medium text-foreground"
            >
              {t.feedback.messageLabel}
            </label>
            <textarea
              id="feedback-message"
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t.feedback.messagePlaceholder}
              className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
            />
          </div>

          {formError ? (
            <p role="alert" className="text-xs font-medium text-destructive">
              {formError}
            </p>
          ) : null}

          {RECAPTCHA_SITE_KEY ? (
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              {t.feedback.recaptchaNoticePrefix}
              <a
                href="https://policies.google.com/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-foreground"
              >
                {t.feedback.recaptchaPrivacy}
              </a>
              {t.feedback.recaptchaAnd}
              <a
                href="https://policies.google.com/terms"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-foreground"
              >
                {t.feedback.recaptchaTerms}
              </a>
              {t.feedback.recaptchaNoticeSuffix}
            </p>
          ) : null}

          <DialogFooter className="mt-2 bg-transparent border-t-0 p-0 mx-0 mb-0">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              className="min-h-11 rounded-xl"
            >
              {t.feedback.cancel}
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="min-h-11 rounded-xl px-5"
            >
              {submitting ? t.feedback.submitting : t.feedback.submit}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
