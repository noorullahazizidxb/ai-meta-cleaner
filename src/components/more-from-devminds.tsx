"use client";

import { motion, useReducedMotion } from "motion/react";
import { ThemeSwappedImg } from "@/components/brand-logo";
import {
  CURRENT_PRODUCT_SLUG,
  DEVMINDS_PRODUCTS,
  PRODUCT_ICON_HEIGHT,
  productIconSrc,
  type DevMindsProduct,
} from "@/config/devminds-products";
import { useT } from "@/i18n/provider";

const HEADING_ID = "more-from-devminds-heading";

/*
 * Exactly two rows at every width:
 * - <lg: columns flow horizontally inside a snap-scrolling track (the page itself never scrolls sideways);
 *   the track bleeds to the viewport edge and reserves trailing space so the last tile clears the edge fade.
 * - lg+: a static 8 × 2 grid of equal tiles.
 */
const TRACK_CLASS =
  "devminds-products-track -mx-4 grid grid-flow-col grid-rows-[repeat(2,auto)] auto-cols-[minmax(13rem,15rem)] gap-2.5 overflow-x-auto overscroll-x-contain snap-x snap-mandatory scroll-ps-4 ps-4 pe-12 pb-2 sm:-mx-6 sm:scroll-ps-6 sm:ps-6 lg:mx-0 lg:grid-flow-row lg:grid-cols-8 lg:auto-cols-auto lg:overflow-visible lg:p-0";

const TILE_CLASS =
  "flex h-full min-h-14 snap-start items-center gap-3 rounded-xl border border-border bg-card p-2.5 text-start transition-colors hover:border-primary/35 hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-[current=page]:border-primary/45 aria-[current=page]:ring-1 aria-[current=page]:ring-primary/45 lg:flex-col lg:items-start lg:gap-2.5 lg:px-2.5 lg:py-3";

interface ProductTileProps {
  product: DevMindsProduct;
  isCurrent: boolean;
  animate: boolean;
}

function ProductTile({ product, isCurrent, animate }: ProductTileProps) {
  const { locale, t } = useT();

  // Sibling apps follow the footer's convention of opening off-site links in a new tab;
  // the current app's own tile stays in place so it reads as "you are here".
  const linkTarget = isCurrent
    ? { "aria-current": "page" as const }
    : { target: "_blank", rel: "noopener noreferrer" };

  return (
    <motion.a
      href={product.url}
      {...linkTarget}
      className={TILE_CLASS}
      whileHover={animate ? { y: -2 } : undefined}
      whileTap={animate ? { scale: 0.97 } : undefined}
      transition={{ type: "spring", stiffness: 420, damping: 30 }}
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
        <ThemeSwappedImg
          lightSrc={productIconSrc(product.slug, "light")}
          darkSrc={productIconSrc(product.slug, "dark")}
          lightWidth={product.iconWidth.light}
          darkWidth={product.iconWidth.dark}
          height={PRODUCT_ICON_HEIGHT}
          alt=""
          lazy
          className="h-6 w-auto max-w-7"
        />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5 lg:self-stretch">
        <span className="truncate text-[0.8125rem] font-semibold leading-snug text-foreground lg:line-clamp-2 lg:whitespace-normal">
          {product.name[locale]}
        </span>
        <span className="truncate text-xs leading-snug text-muted-foreground lg:line-clamp-2 lg:whitespace-normal">
          {product.descriptor[locale]}
        </span>
        {isCurrent ? null : <span className="sr-only">{t.footer.opensInNewTab}</span>}
      </span>
    </motion.a>
  );
}

export function MoreFromDevMinds() {
  const { t } = useT();
  const animate = !useReducedMotion();

  return (
    <section aria-labelledby={HEADING_ID} className="flex flex-col gap-4">
      <h2 id={HEADING_ID} className="text-sm font-semibold tracking-tight text-foreground">
        {t.footer.moreFromDevMinds}
      </h2>
      <ul className={TRACK_CLASS}>
        {DEVMINDS_PRODUCTS.map((product) => (
          <li key={product.slug} className="min-w-0">
            <ProductTile
              product={product}
              isCurrent={product.slug === CURRENT_PRODUCT_SLUG}
              animate={animate}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
