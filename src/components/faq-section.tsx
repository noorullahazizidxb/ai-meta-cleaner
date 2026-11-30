"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { useT } from "@/i18n/provider";
import { cn } from "@/lib/utils";

export function FaqSection() {
  const { t } = useT();
  const [openIndex, setOpenIndex] = React.useState<number | null>(0);

  return (
    <section
      aria-labelledby="faq-heading"
      className="glass-panel rounded-[22px] p-5 sm:p-7"
    >
      <h2
        id="faq-heading"
        className="text-lg font-semibold tracking-tight text-foreground"
      >
        {t.faq.title}
      </h2>

      <div className="mt-4 divide-y divide-border/80 rounded-2xl border border-border/80 bg-background/40">
        {t.faq.items.map((item, idx) => {
          const isOpen = openIndex === idx;
          const panelId = `faq-panel-${idx}`;
          const buttonId = `faq-button-${idx}`;

          return (
            <div key={item.question}>
              <h3>
                <button
                  id={buttonId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="flex min-h-12 w-full items-center justify-between gap-4 px-4 py-3.5 text-start text-sm font-medium text-foreground transition-colors hover:bg-muted/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-5"
                >
                  <span>{item.question}</span>
                  <ChevronDown
                    className={cn(
                      "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
                      isOpen && "rotate-180 text-primary"
                    )}
                    aria-hidden="true"
                  />
                </button>
              </h3>
              <div
                id={panelId}
                role="region"
                aria-labelledby={buttonId}
                hidden={!isOpen}
                className="px-4 pb-4 text-sm leading-relaxed text-muted-foreground sm:px-5"
              >
                {item.answer}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
