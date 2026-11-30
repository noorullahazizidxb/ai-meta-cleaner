"use client";

import * as React from "react";
import { Languages, MessageSquare, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/theme-provider";
import { useT } from "@/i18n/provider";

interface NavbarProps {
  onOpenFeedback: () => void;
}

const emptySubscribe = () => () => {};

export function Navbar({ onOpenFeedback }: NavbarProps) {
  const { t, toggleLocale } = useT();
  const { resolvedTheme, toggleTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/80 glass-panel">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <a
          href="#top"
          className="flex min-h-11 items-center gap-3 rounded-xl px-1.5 transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.svg"
            alt=""
            width={34}
            height={34}
            className="size-[34px] shrink-0 rounded-[10px] shadow-sm"
          />
          <div className="flex flex-col">
            <span className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
              {t.meta.appName}
            </span>
            <span className="hidden text-[11px] leading-tight text-muted-foreground sm:block">
              {t.meta.brandName}
            </span>
          </div>
        </a>

        <nav
          aria-label="Primary utilities"
          className="flex items-center gap-1.5 sm:gap-2"
        >
          <Button
            type="button"
            variant="ghost"
            onClick={onOpenFeedback}
            className="min-h-11 gap-2 rounded-xl px-3 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <MessageSquare className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">{t.nav.feedbackButton}</span>
            <span className="sr-only sm:hidden">{t.nav.feedbackButton}</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={toggleLocale}
            aria-label={t.nav.switchLanguage}
            className="min-h-11 min-w-11 gap-1.5 rounded-xl px-3 text-sm font-medium"
          >
            <Languages className="size-4 text-primary" aria-hidden="true" />
            <span>{t.nav.languageLabel}</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={toggleTheme}
            aria-label={t.nav.toggleTheme}
            title={
              mounted
                ? resolvedTheme === "dark"
                  ? t.nav.themeLight
                  : t.nav.themeDark
                : t.nav.toggleTheme
            }
            className="min-h-11 min-w-11 rounded-xl"
          >
            {mounted && resolvedTheme === "light" ? (
              <Moon className="size-4" aria-hidden="true" />
            ) : (
              <Sun className="size-4" aria-hidden="true" />
            )}
          </Button>
        </nav>
      </div>
    </header>
  );
}
