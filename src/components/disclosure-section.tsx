"use client";

import { AlertCircle, ShieldCheck } from "lucide-react";
import { useT } from "@/i18n/provider";

export function DisclosureSection() {
  const { t } = useT();

  return (
    <section
      aria-labelledby="disclosure-heading"
      className="glass-panel rounded-[22px] p-5 sm:p-7"
    >
      <h2
        id="disclosure-heading"
        className="text-lg font-semibold tracking-tight text-foreground"
      >
        {t.disclosure.title}
      </h2>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/8 p-4 dark:border-rose-400/25 dark:bg-rose-400/8">
          <div className="flex items-start gap-3">
            <AlertCircle
              className="mt-0.5 size-5 shrink-0 text-rose-600 dark:text-rose-400"
              aria-hidden="true"
            />
            <div className="space-y-1.5">
              <h3 className="text-sm font-semibold text-foreground">
                {t.disclosure.watermarkTitle}
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t.disclosure.watermarkBody}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-primary/25 bg-primary/8 p-4">
          <div className="flex items-start gap-3">
            <ShieldCheck
              className="mt-0.5 size-5 shrink-0 text-primary"
              aria-hidden="true"
            />
            <div className="space-y-1.5">
              <h3 className="text-sm font-semibold text-foreground">
                {t.disclosure.ethicsTitle}
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t.disclosure.ethicsBody}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
