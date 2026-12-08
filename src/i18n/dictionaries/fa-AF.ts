import type { Dictionary } from "../types";

export const faAF = {
  meta: {
    brandName: "DevMinds",
    appName: "پاک‌کننده متادیتای هوش مصنوعی",
    tagline: "بررسی و پاک‌سازی خصوصی متادیتای تصاویر در دستگاه شما",
  },
  nav: {
    skipToContent: "رفتن به محتوای اصلی",
    languageLabel: "EN",
    switchLanguage: "تغییر زبان به انگلیسی",
    themeLabel: "نما",
    toggleTheme: "تغییر حالت روشن یا تاریک",
    themeLight: "حالت روشن",
    themeDark: "حالت تاریک",
    feedbackButton: "بازخورد",
  },
  hero: {
    privacyBadge: "پردازش روی دستگاه شما — هیچ فایلی آپلود نمی‌شود",
    title: "حذف متادیتای پنهان و نشانه‌های هوش مصنوعی از تصاویر.",
    titleHighlight: "نشانه‌های هوش مصنوعی",
    subtitle:
      "اطلاعات EXIF، XMP، برچسب IPTC DigitalSourceType، مدارک C2PA و پرامپت‌های Stable Diffusion یا ComfyUI را ۱۰۰٪ به‌صورت محلی در مرورگر خود بررسی و پاک کنید.",
  },
  dropzone: {
    title: "تصاویر را اینجا رها کنید تا بررسی و پاک شوند",
    subtitle: "یا از حافظه موقت پیست کنید (Ctrl/Cmd + V) — پشتیبانی از چند فایل هم‌زمان",
    browseButton: "انتخاب تصاویر",
    pasteHint: "چسباندن تصویر",
    formatsHint: "JPEG، PNG، WebP، AVIF، HEIC",
    activeDrag: "رها کنید تا متادیتا به‌صورت محلی بررسی شود",
    ariaLabel:
      "تصاویر را اینجا رها کنید، برای انتخاب فایل کلید Enter یا Space را فشار دهید، یا از حافظه موقت پیست کنید",
    unsupportedDropped:
      "فایل(های) پشتیبانی‌نشده نادیده گرفته شد. لطفاً تصاویر JPEG، PNG، WebP، AVIF یا HEIC انتخاب کنید.",
  },
  options: {
    keepIccLabel: "نگهداری پروفایل رنگ (ICC)",
    keepIccDescription:
      "پروفایل رنگ نمایشگر را حفظ می‌کند تا رنگ‌های تصویر دقیق بمانند.",
    reencodeLabel: "رمزگذاری مجدد در صورت نیاز",
    reencodeDescription:
      "وقتی حذف بدون افت ممکن نباشد (مانند AVIF/HEIC) یا خروجی پیکسلی تمیز بخواهید، تصویر را از طریق بوم مرورگر دوباره ذخیره می‌کند.",
  },
  actions: {
    cleanAll: "پاک‌سازی همه",
    cleaning: "در حال پاک‌سازی…",
    downloadAllZip: "دانلود ZIP",
    clearList: "پاک کردن فهرست",
    inspect: "بررسی",
    cleanOne: "پاک‌سازی",
    downloadOne: "دانلود",
    removeOne: "حذف",
  },
  fileCard: {
    statusInspecting: "در حال بررسی…",
    statusReady: "آماده",
    statusCleaning: "در حال پاک‌سازی…",
    statusCleaned: "پاک شد",
    statusError: "خطا",
    aiSignalsFound: "{count} نشانه هوش مصنوعی",
    aiSignalSingle: "۱ نشانه هوش مصنوعی",
    noAiSignals: "بدون نشانه هوش مصنوعی",
    cleanBadge: "پاک",
    metadataBytesLabel: "متادیتا",
    reencodedNotice: "رمزگذاری مجدد شد (پیکسل‌ها دوباره فشرده شدند)",
    heicDecodeUnsupported:
      "این مرورگر نمی‌تواند فایل‌های HEIC را برای رمزگذاری مجدد باز کند. از Safari یا تبدیل به JPEG/PNG استفاده کنید.",
    unknownFormatError: "فرمت تصویر ناشناخته یا پشتیبانی‌نشده است.",
    corruptImageError: "فایل تصویر خراب یا ناقص به نظر می‌رسد.",
    needsReencodeHint:
      "حذف بدون افت برای این فرمت پشتیبانی نمی‌شود. گزینه «رمزگذاری مجدد در صورت نیاز» را فعال کنید.",
  },
  inspector: {
    title: "بررسی‌کننده متادیتا",
    subtitle: "جزئیات برچسب‌های فایل و نشانه‌های شناسایی‌شده هوش مصنوعی",
    beforeTab: "قبل",
    afterTab: "بعد",
    aiReasonPrefix: "نشانه:",
    aiSignalTag: "نشانه AI",
    keptTag: "نگهداری‌شده",
    noMetadataBefore: "هیچ متادیتای قابل خواندنی در این فایل یافت نشد.",
    noMetadataAfter: "هیچ متادیتایی باقی نمانده است.",
    reencodedAfterNote:
      "تصویر از طریق بوم مرورگر دوباره رمزگذاری شد؛ تمام متادیتای قالب حذف گردید.",
    expandValue: "نمایش کامل",
    collapseValue: "بستن",
    copyValue: "کپی",
    copied: "کپی شد",
    close: "بستن بررسی‌کننده",
    kinds: {
      exif: "EXIF",
      xmp: "XMP",
      iptc: "IPTC",
      c2pa: "C2PA / مدارک محتوا",
      icc: "پروفایل رنگ ICC",
      text: "بخش‌های متنی PNG",
      comment: "یادداشت‌ها",
      other: "سایر بخش‌ها",
    },
  },
  disclosure: {
    title: "محدودیت‌های مهم و استفاده مسئولانه",
    watermarkTitle: "واترمارک‌های نامرئی داخل پیکسل‌ها قابل حذف نیستند",
    watermarkBody:
      "واترمارک‌های نامرئی (مانند Google SynthID، Meta Video Seal و Digimarc) درون خود پیکسل‌ها جاسازی می‌شوند و با پاک‌سازی متادیتا از بین نمی‌روند. ابزارهای تشخیص هوش مصنوعی همچنان ممکن است تصویر را شناسایی کنند.",
    ethicsTitle: "یادداشت استفاده اخلاقی",
    ethicsBody:
      "مسئولانه استفاده کنید. از این ابزار برای جا زدن تصاویر ساخته‌شده با هوش مصنوعی به‌عنوان عکس واقعی، دور زدن قوانین شفاف‌سازی پلتفرم‌ها یا نقض قوانین و مقررات استفاده نکنید. این ابزار برای حفظ حریم خصوصی عالی است: حذف پرامپت‌ها، جریان کار، موقعیت جغرافیایی و اطلاعات دستگاه پیش از اشتراک‌گذاری.",
  },
  formatsSection: {
    title: "فرمت‌های پشتیبانی‌شده",
    subtitle:
      "حذف بدون افت در سطح بایت برای JPEG، PNG و WebP؛ بررسی و رمزگذاری مجدد تمیز برای AVIF و HEIC.",
    columns: {
      format: "فرمت",
      mode: "شیوه پردازش",
      removes: "مواردی که حذف می‌شوند",
      notes: "توضیحات",
    },
    rows: [
      {
        format: "JPEG",
        mode: "حذف بدون افت (بدون فشرده‌سازی مجدد)",
        removes:
          "EXIF (APP1)، XMP و Extended XMP، IPTC (APP13)، C2PA / JUMBF (APP11)، یادداشت‌های COM و بخش‌های ناشناخته APPn",
        notes: "نشانگرهای رنگ JFIF/Adobe و در صورت انتخاب پروفایل ICC را حفظ می‌کند.",
      },
      {
        format: "PNG",
        mode: "حذف بدون افت (بدون فشرده‌سازی مجدد)",
        removes:
          "tEXt / zTXt / iTXt (تنظیمات SD، JSON مربوط به ComfyUI، XMP)، eXIf، C2PA / caBX و بخش‌های غیرضروری",
        notes: "داده‌های اصلی تصویر (IHDR، IDAT، IEND) و در صورت انتخاب iCCP حفظ می‌شوند.",
      },
      {
        format: "WebP",
        mode: "حذف بدون افت (ویرایش بخش‌های RIFF)",
        removes: "بخش‌های EXIF، XMP و C2PA؛ پرچم‌های VP8X به‌درستی به‌روزرسانی می‌شوند",
        notes: "انیمیشن، شفافیت آلفا، جریان تصویر و در صورت انتخاب ICCP حفظ می‌شوند.",
      },
      {
        format: "AVIF",
        mode: "بررسی + رمزگذاری مجدد",
        removes:
          "جعبههای EXIF، XMP و C2PA/JUMBF را بررسی می‌کند؛ رمزگذاری مجدد خروجی PNG تمیز و بدون افت می‌سازد",
        notes: "حذف مستقیم بدون رمزگذاری مجدد برای ISO-BMFF انجام نمی‌شود.",
      },
      {
        format: "HEIC",
        mode: "بررسی + رمزگذاری مجدد",
        removes:
          "جعبه‌های EXIF، XMP و C2PA/JUMBF را بررسی می‌کند؛ رمزگذاری مجدد خروجی PNG تمیز و بدون افت می‌سازد",
        notes:
          "باز کردن HEIC در مرورگر به پشتیبانی کدک سیستم‌عامل/مرورگر (مانند Safari) بستگی دارد.",
      },
    ],
  },
  faq: {
    title: "پرسش‌های متداول",
    items: [
      {
        question: "آیا تصاویر من از دستگاه خارج می‌شوند؟",
        answer:
          "خیر. تمام مراحل بررسی، حذف بخش‌های متادیتا، رمزگذاری مجدد و ساخت فایل ZIP داخل مرورگر شما (با استفاده از Web Worker محلی) انجام می‌شود. هیچ داده‌ای به سرور ارسال نمی‌شود.",
      },
      {
        question: "آیا پاک‌سازی کیفیت تصویر را کاهش می‌دهد؟",
        answer:
          "برای JPEG، PNG و WebP وقتی گزینه رمزگذاری مجدد خاموش باشد، حذف ۱۰۰٪ بدون افت است و پیکسل‌ها بدون فشرده‌سازی مجدد کپی می‌شوند. در صورت استفاده از رمزگذاری مجدد (یا برای AVIF/HEIC)، برچسب واضح نمایش داده می‌شود.",
      },
      {
        question: "چه نشانه‌های هوش مصنوعی را شناسایی می‌کند؟",
        answer:
          "برچسب‌های IPTC DigitalSourceType (مانند trainedAlgorithmicMedia)، مدارک C2PA / JUMBF، نشانگرهای Adobe Firefly / Generative Fill، تنظیمات Stable Diffusion / Automatic1111، جریان‌های ComfyUI، Midjourney، DALL·E و Flux را شناسایی می‌کند.",
      },
      {
        question: "چرا پروفایل رنگ ICC را نگه داریم؟",
        answer:
          "تصاویر با طیف رنگ گسترده (مانند Display P3) برای نمایش درست رنگ‌ها به پروفایل ICC نیاز دارند. نگهداری ICC از کدر شدن رنگ‌ها جلوگیری می‌کند در حالی که اطلاعات شخصی و هوش مصنوعی حذف می‌شوند.",
      },
    ],
  },
  feedback: {
    title: "ارسال بازخورد",
    description:
      "گزارش خطا، مشکل یک فرمت خاص یا پیشنهاد خود را با تیم DevMinds در میان بگذارید.",
    emailLabel: "ایمیل (اختیاری)",
    emailPlaceholder: "you@example.com",
    messageLabel: "پیام",
    messagePlaceholder: "تجربه یا پیشنهاد خود را بنویسید…",
    submit: "ارسال بازخورد",
    submitting: "در حال ارسال…",
    cancel: "انصراف",
    successToast: "سپاسگزاریم — بازخورد شما دریافت شد.",
    errorToast: "ارسال بازخورد ناموفق بود. لطفاً دوباره تلاش کنید.",
    disabledToast: "سرویس بازخورد در این محیط پیکربندی نشده است.",
    rateLimitToast: "تعداد درخواست‌ها زیاد است. لطفاً کمی صبر کرده و دوباره تلاش کنید.",
    validationMin: "لطفاً حداقل ۵ کاراکتر بنویسید.",
    recaptchaNoticePrefix: "این سایت توسط reCAPTCHA محافظت می‌شود و ",
    recaptchaPrivacy: "سیاست حفظ حریم خصوصی",
    recaptchaAnd: " و ",
    recaptchaTerms: "شرایط خدمات",
    recaptchaNoticeSuffix: " گوگل اعمال می‌گردد.",
  },
  footer: {
    builtBy: "ساخته‌شده توسط",
    devMinds: "DevMinds",
    noorLink: "نور از DevMinds",
    privacySummary: "۱۰۰٪ روی دستگاه · بدون آپلود",
    feedbackLink: "ارسال بازخورد",
    moreFromDevMinds: "محصولات بیشتر از DevMinds",
    opensInNewTab: "(در زبانهٔ جدید باز می‌شود)",
  },
  announcements: {
    filesAdded: "{count} فایل برای بررسی اضافه شد.",
    cleanFinished: "{count} فایل پاک‌سازی شد.",
    zipDownloaded: "فایل ZIP شامل {count} تصویر پاک‌شده دانلود شد.",
    listCleared: "تمام فایل‌ها از فهرست پاک شدند.",
  },
} satisfies Dictionary;
