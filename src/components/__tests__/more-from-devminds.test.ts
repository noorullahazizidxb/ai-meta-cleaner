import { existsSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MoreFromDevMinds } from "@/components/more-from-devminds";
import {
  CURRENT_PRODUCT_SLUG,
  DEVMINDS_PRODUCTS,
  productIconSrc,
} from "@/config/devminds-products";
import { I18nProvider } from "@/i18n/provider";

// Pinned copy of the brand kit's `products.json` order; update both together.
const KIT_SLUGS = [
  "portfolio",
  "noor",
  "ourworks",
  "marketplace",
  "jobs",
  "notes",
  "budget-manager",
  "date-converter",
  "restaurant-maps",
  "ai-meta-cleaner",
  "kinetic",
  "freelanceos",
  "viralmatrix",
  "careerforge",
  "talabat",
  "calc",
];

function render(): string {
  return renderToStaticMarkup(createElement(I18nProvider, null, createElement(MoreFromDevMinds)));
}

describe("DEVMINDS_PRODUCTS", () => {
  it("matches the 16 brand-kit slugs in kit order", () => {
    expect(DEVMINDS_PRODUCTS.map((p) => p.slug)).toEqual(KIT_SLUGS);
  });

  it("has complete English and Dari copy and https URLs", () => {
    for (const p of DEVMINDS_PRODUCTS) {
      for (const text of [p.name.en, p.name["fa-AF"], p.descriptor.en, p.descriptor["fa-AF"]]) {
        expect(text.trim(), p.slug).not.toBe("");
      }
      expect(new URL(p.url).protocol, p.slug).toBe("https:");
    }
  });

  it("ships both theme icons for every product", () => {
    for (const p of DEVMINDS_PRODUCTS) {
      for (const theme of ["light", "dark"] as const) {
        const file = path.join(process.cwd(), "public", productIconSrc(p.slug, theme));
        expect(existsSync(file), file).toBe(true);
      }
    }
  });
});

describe("MoreFromDevMinds", () => {
  const html = render();

  it("renders one tile per product in kit order", () => {
    const hrefs = [...html.matchAll(/<a href="([^"]+)"/g)].map((m) => m[1]);
    expect(hrefs).toEqual(DEVMINDS_PRODUCTS.map((p) => p.url));
  });

  it("lays out exactly 2 rows: an 8-column grid on desktop, a 2-row column-flow track below", () => {
    const listClass = /<ul class="([^"]+)"/.exec(html)?.[1]?.split(" ") ?? [];
    expect(listClass).toEqual(
      expect.arrayContaining(["grid-flow-col", "grid-rows-[repeat(2,auto)]", "lg:grid-flow-row", "lg:grid-cols-8"]),
    );
    expect(DEVMINDS_PRODUCTS.length / 8).toBe(2);
  });

  it("marks only the current app's tile as the current page and opens siblings safely", () => {
    const current = DEVMINDS_PRODUCTS.find((p) => p.slug === CURRENT_PRODUCT_SLUG);
    expect(current).toBeDefined();
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toContain(`<a href="${current?.url}" aria-current="page"`);
    expect(html.match(/rel="noopener noreferrer"/g)).toHaveLength(DEVMINDS_PRODUCTS.length - 1);
  });

  it("labels the section with the localized heading", () => {
    expect(html).toContain('aria-labelledby="more-from-devminds-heading"');
    expect(html).toContain(">More from DevMinds</h2>");
  });
});
