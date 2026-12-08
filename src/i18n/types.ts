export type Locale = "en" | "fa-AF";

export interface FormatSupportRow {
  format: string;
  mode: string;
  removes: string;
  notes: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface Dictionary {
  meta: {
    brandName: string;
    appName: string;
    tagline: string;
  };
  nav: {
    skipToContent: string;
    languageLabel: string;
    switchLanguage: string;
    themeLabel: string;
    toggleTheme: string;
    themeLight: string;
    themeDark: string;
    feedbackButton: string;
  };
  hero: {
    privacyBadge: string;
    title: string;
    titleHighlight: string;
    subtitle: string;
  };
  dropzone: {
    title: string;
    subtitle: string;
    browseButton: string;
    pasteHint: string;
    formatsHint: string;
    activeDrag: string;
    ariaLabel: string;
    unsupportedDropped: string;
  };
  options: {
    keepIccLabel: string;
    keepIccDescription: string;
    reencodeLabel: string;
    reencodeDescription: string;
  };
  actions: {
    cleanAll: string;
    cleaning: string;
    downloadAllZip: string;
    clearList: string;
    inspect: string;
    cleanOne: string;
    downloadOne: string;
    removeOne: string;
  };
  fileCard: {
    statusInspecting: string;
    statusReady: string;
    statusCleaning: string;
    statusCleaned: string;
    statusError: string;
    aiSignalsFound: string;
    aiSignalSingle: string;
    noAiSignals: string;
    cleanBadge: string;
    metadataBytesLabel: string;
    reencodedNotice: string;
    heicDecodeUnsupported: string;
    unknownFormatError: string;
    corruptImageError: string;
    needsReencodeHint: string;
  };
  inspector: {
    title: string;
    subtitle: string;
    beforeTab: string;
    afterTab: string;
    aiReasonPrefix: string;
    aiSignalTag: string;
    keptTag: string;
    noMetadataBefore: string;
    noMetadataAfter: string;
    reencodedAfterNote: string;
    expandValue: string;
    collapseValue: string;
    copyValue: string;
    copied: string;
    close: string;
    kinds: {
      exif: string;
      xmp: string;
      iptc: string;
      c2pa: string;
      icc: string;
      text: string;
      comment: string;
      other: string;
    };
  };
  disclosure: {
    title: string;
    watermarkTitle: string;
    watermarkBody: string;
    ethicsTitle: string;
    ethicsBody: string;
  };
  formatsSection: {
    title: string;
    subtitle: string;
    columns: {
      format: string;
      mode: string;
      removes: string;
      notes: string;
    };
    rows: FormatSupportRow[];
  };
  faq: {
    title: string;
    items: FaqItem[];
  };
  feedback: {
    title: string;
    description: string;
    emailLabel: string;
    emailPlaceholder: string;
    messageLabel: string;
    messagePlaceholder: string;
    submit: string;
    submitting: string;
    cancel: string;
    successToast: string;
    errorToast: string;
    disabledToast: string;
    rateLimitToast: string;
    validationMin: string;
    recaptchaNoticePrefix: string;
    recaptchaPrivacy: string;
    recaptchaAnd: string;
    recaptchaTerms: string;
    recaptchaNoticeSuffix: string;
  };
  footer: {
    builtBy: string;
    devMinds: string;
    noorLink: string;
    privacySummary: string;
    feedbackLink: string;
    moreFromDevMinds: string;
    opensInNewTab: string;
  };
  announcements: {
    filesAdded: string;
    cleanFinished: string;
    zipDownloaded: string;
    listCleared: string;
  };
}
