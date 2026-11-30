"use client";

import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/provider";

export function FormatsSection() {
  const { t } = useT();

  return (
    <section
      aria-labelledby="formats-heading"
      className="glass-panel rounded-[22px] p-5 sm:p-7"
    >
      <div className="space-y-1.5">
        <h2
          id="formats-heading"
          className="text-lg font-semibold tracking-tight text-foreground"
        >
          {t.formatsSection.title}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t.formatsSection.subtitle}
        </p>
      </div>

      {/* Desktop table */}
      <div className="mt-5 hidden overflow-x-auto rounded-2xl border border-border/80 md:block">
        <table className="w-full border-collapse text-start text-sm">
          <thead>
            <tr className="border-b border-border/80 bg-muted/50 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <th scope="col" className="px-4 py-3 text-start">
                {t.formatsSection.columns.format}
              </th>
              <th scope="col" className="px-4 py-3 text-start">
                {t.formatsSection.columns.mode}
              </th>
              <th scope="col" className="px-4 py-3 text-start">
                {t.formatsSection.columns.removes}
              </th>
              <th scope="col" className="px-4 py-3 text-start">
                {t.formatsSection.columns.notes}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {t.formatsSection.rows.map((row) => (
              <tr key={row.format} className="bg-background/40">
                <td className="px-4 py-3.5 align-top font-semibold text-foreground">
                  <Badge variant="secondary" className="rounded-md font-mono text-xs">
                    {row.format}
                  </Badge>
                </td>
                <td className="px-4 py-3.5 align-top font-medium text-foreground">
                  {row.mode}
                </td>
                <td className="px-4 py-3.5 align-top text-muted-foreground">
                  {row.removes}
                </td>
                <td className="px-4 py-3.5 align-top text-muted-foreground">
                  {row.notes}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="mt-4 grid gap-3 md:hidden">
        {t.formatsSection.rows.map((row) => (
          <div
            key={row.format}
            className="rounded-2xl border border-border/80 bg-background/50 p-4 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <Badge variant="secondary" className="rounded-md font-mono text-xs">
                {row.format}
              </Badge>
              <span className="text-xs font-medium text-primary">{row.mode}</span>
            </div>
            <p className="text-xs leading-relaxed text-foreground">{row.removes}</p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {row.notes}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
