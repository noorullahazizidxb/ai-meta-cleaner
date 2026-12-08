import type { Locale } from "@/i18n/types";

/**
 * The DevMinds product family shown in the footer's "More from DevMinds" block.
 *
 * Synced by hand from the canonical brand kit (`brand-kit/products.json` and
 * `products.fa.json`); order is the kit's order and is pinned by a unit test.
 * Kept as static data so the footer never depends on a runtime fetch.
 */

type Localized = Readonly<Record<Locale, string>>;

export interface DevMindsProduct {
  readonly slug: string;
  readonly url: string;
  readonly name: Localized;
  readonly descriptor: Localized;
  /** Intrinsic icon widths at the kit's fixed 32px height, used to reserve layout space (no CLS). */
  readonly iconWidth: Readonly<{ light: number; dark: number }>;
}

/** Height every kit icon SVG is authored at. */
export const PRODUCT_ICON_HEIGHT = 32;

/** Slug of this app inside the family; its tile is marked as the current page instead of being hidden. */
export const CURRENT_PRODUCT_SLUG = "ai-meta-cleaner";

export const DEVMINDS_PRODUCTS: readonly DevMindsProduct[] = [
  {
    slug: "portfolio",
    url: "https://devminds.net/",
    name: { en: "DevMinds Portfolio & CMS", "fa-AF": "پورتفولیو و CMS DevMinds" },
    descriptor: { en: "Digital product studio", "fa-AF": "استودیوی محصولات دیجیتال" },
    iconWidth: { light: 38.05, dark: 38.1 },
  },
  {
    slug: "noor",
    url: "https://noor.devminds.net/",
    name: { en: "Noor — Senior Software Engineer", "fa-AF": "Noor — انجنیر ارشد نرم‌افزار" },
    descriptor: { en: "3D engineering portfolio", "fa-AF": "پورتفولیوی سه‌بعدی انجنیری" },
    iconWidth: { light: 34.02, dark: 34 },
  },
  {
    slug: "ourworks",
    url: "https://ourworks.devminds.net/",
    name: { en: "DevMinds Works", "fa-AF": "کارهای DevMinds" },
    descriptor: { en: "Case studies & shipped work", "fa-AF": "نمونه‌کارها و پروژه‌ها" },
    iconWidth: { light: 28.67, dark: 26.58 },
  },
  {
    slug: "marketplace",
    url: "https://marketplace.devminds.net/",
    name: { en: "DevMinds Marketplace", "fa-AF": "بازار DevMinds" },
    descriptor: { en: "Buy, sell & rent online", "fa-AF": "خرید، فروش و کرایه آنلاین" },
    iconWidth: { light: 29.5, dark: 29.44 },
  },
  {
    slug: "jobs",
    url: "https://jobs.devminds.net/",
    name: { en: "DevMinds Jobs", "fa-AF": "کاریابی DevMinds" },
    descriptor: { en: "Jobs, companies & hiring", "fa-AF": "وظایف، شرکت‌ها و استخدام" },
    iconWidth: { light: 38.51, dark: 38.49 },
  },
  {
    slug: "notes",
    url: "https://notes.devminds.net/",
    name: { en: "DevMinds Notes", "fa-AF": "یادداشت‌های DevMinds" },
    descriptor: { en: "Free note-taking app", "fa-AF": "اپ رایگان یادداشت‌برداری" },
    iconWidth: { light: 35.91, dark: 35.88 },
  },
  {
    slug: "budget-manager",
    url: "https://budget-manager.devminds.net/",
    name: { en: "DevMinds Budget App", "fa-AF": "برنامهٔ بودجهٔ DevMinds" },
    descriptor: { en: "Budget planning & tracking", "fa-AF": "برنامه‌ریزی و پیگیری بودجه" },
    iconWidth: { light: 28.67, dark: 26.58 },
  },
  {
    slug: "date-converter",
    url: "https://date-converter.devminds.net/",
    name: { en: "DevMinds Date Converter", "fa-AF": "تبدیل تاریخ DevMinds" },
    descriptor: { en: "Every calendar, one moment.", "fa-AF": "هر تقویم، یک لحظه." },
    iconWidth: { light: 32, dark: 32 },
  },
  {
    slug: "restaurant-maps",
    url: "https://resturant-maps.devminds.net/",
    name: { en: "Restaurant Maps", "fa-AF": "نقشهٔ رستورانت‌ها" },
    descriptor: { en: "Find restaurants on a map", "fa-AF": "یافتن رستورانت روی نقشه" },
    iconWidth: { light: 25.52, dark: 25.58 },
  },
  {
    slug: "ai-meta-cleaner",
    url: "https://ai-meta-cleaner.devminds.net/",
    name: { en: "AI Meta Cleaner", "fa-AF": "AI Meta Cleaner" },
    descriptor: { en: "Image metadata scrubber", "fa-AF": "پاک‌کنندهٔ متادیتای عکس" },
    iconWidth: { light: 32.07, dark: 32.07 },
  },
  {
    slug: "kinetic",
    url: "https://kinetic.devminds.net/",
    name: { en: "KineticAI", "fa-AF": "KineticAI" },
    descriptor: { en: "AI fitness & form coach", "fa-AF": "مربی هوشمند تناسب اندام" },
    iconWidth: { light: 28.1, dark: 28.13 },
  },
  {
    slug: "freelanceos",
    url: "https://freelanceos.devminds.net/",
    name: { en: "FreelanceOS", "fa-AF": "FreelanceOS" },
    descriptor: { en: "Contracts, receipts & scope", "fa-AF": "قرارداد، رسید و محدودهٔ کار" },
    iconWidth: { light: 25.36, dark: 25.43 },
  },
  {
    slug: "viralmatrix",
    url: "https://viralmatrix.devminds.net/",
    name: { en: "ViralMatrix AI", "fa-AF": "ViralMatrix AI" },
    descriptor: { en: "Videos to vertical shorts", "fa-AF": "تبدیل ویدیو به کلیپ عمودی" },
    iconWidth: { light: 32.32, dark: 32.32 },
  },
  {
    slug: "careerforge",
    url: "https://careerforge.devminds.net/",
    name: { en: "CareerForge AI", "fa-AF": "CareerForge AI" },
    descriptor: { en: "AI resume builder", "fa-AF": "رزومه‌ساز هوشمند" },
    iconWidth: { light: 34.23, dark: 34.15 },
  },
  {
    slug: "talabat",
    url: "https://talabatclone.vercel.app/",
    name: { en: "Talabat Clone", "fa-AF": "کلون Talabat" },
    descriptor: { en: "Food delivery UI demo", "fa-AF": "نمونهٔ رابط سفارش غذا" },
    iconWidth: { light: 39.75, dark: 40.13 },
  },
  {
    slug: "calc",
    url: "https://calc-seven-rho.vercel.app/",
    name: { en: "Basic Calculator", "fa-AF": "ماشین حساب ساده" },
    descriptor: { en: "Simple online calculator", "fa-AF": "ماشین حساب آنلاین ساده" },
    iconWidth: { light: 26.9, dark: 26.95 },
  },
];

/** Light icons are the blue family mark, dark icons the orange one — matching the site theme. */
export function productIconSrc(slug: string, theme: "light" | "dark"): string {
  return `/brand/products/${slug}-icon-${theme}.svg`;
}
