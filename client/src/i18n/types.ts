export type Locale = "fr" | "ar";

export interface Messages {
  siteName: string;
  skipToContent: string;
  nav: {
    openMenu: string;
    home: string;
    activity: string;
    myActivities: string;
    stats: string;
    account: string;
    logout: string;
    login: string;
    signup: string;
    loggedOutToast: string;
    switchToAr: string;
    switchToFr: string;
    languageLabel: string;
  };
  footer: {
    about: string;
    sourceCode: string;
    legalNavLabel: string;
    legalNotice: string;
    privacy: string;
  };
  common: {
    loading: string;
    checkingSession: string;
    loadingProducts: string;
    retry: string;
    cancel: string;
    close: string;
    all: string;
  };
  toasts: {
    success: string;
    danger: string;
    warning: string;
    info: string;
  };
  home: {
    metaTitle: string;
    metaDescription: string;
    heroTitle: string;
    heroLead: string;
    ctaActivity: string;
    ctaSignup: string;
    ctaStats: string;
    heroImageAlt: string;
    howItWorksTitle: string;
    steps: ReadonlyArray<{ title: string; text: string }>;
    aboutTitle: string;
    aboutP1: string;
    aboutP2: string;
    aboutDisclaimer: string;
    teamTitle: string;
    teamDescription: string;
  };
  login: {
    metaTitle: string;
    metaDescription: string;
    title: string;
    emailLabel: string;
    passwordLabel: string;
    submit: string;
    missingFields: string;
    welcomeToast: (firstName: string) => string;
    noAccount: string;
    signupLink: string;
  };
  signup: {
    metaTitle: string;
    metaDescription: string;
    title: string;
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    passwordConf: string;
    consentBeforeLink: string;
    consentLink: string;
    consentAfterLink: string;
    submit: string;
    alreadyRegistered: string;
    loginLink: string;
    createdToast: (firstName: string) => string;
  };
  activityPage: {
    metaTitle: string;
    metaDescription: string;
    title: string;
    introBeforeLink: (firstName: string) => string;
    introLink: string;
    introAfterLink: string;
    savedToast: string;
  };
  activityForm: {
    formAriaLabel: string;
    whenLegend: string;
    date: string;
    timeBegin: string;
    timeEnd: string;
    whereLegend: string;
    spotLabel: string;
    spotMatched: (name: string) => string;
    spotHint: string;
    spotAddress: string;
    attendanceLegend: string;
    counts: {
      nbBathers: string;
      nbFishingBoat: string;
      nbPleasureBoat: string;
      nbSailBoat: string;
    };
    usedLegend: string;
    detectedLegend: string;
    otherLabel: string;
    productsUnavailable: string;
    saveChanges: string;
    submit: string;
  };
  myActivities: {
    metaTitle: string;
    metaDescription: string;
    title: string;
    intro: string;
    newActivity: string;
    empty: string;
    colDate: string;
    colSpot: string;
    colAttendance: string;
    colPollution: string;
    colActions: string;
    attendance: (bathers: number, boats: number) => string;
    none: string;
    edit: string;
    editLabel: (spot: string, date: string) => string;
    delete: string;
    deleteLabel: (spot: string, date: string) => string;
    deleteTitle: string;
    deleteText: (spot: string, date: string) => string;
    deleteConfirm: string;
    deletedToast: string;
    pagination: string;
    previous: string;
    next: string;
    pageInfo: (page: number, pages: number, total: number) => string;
  };
  editActivity: {
    metaTitle: string;
    metaDescription: string;
    title: string;
    backToList: string;
    savedToast: string;
    multiDay: string;
  };
  stats: {
    metaTitle: string;
    metaDescription: string;
    title: string;
    subtitle: string;
    exportCsv: string;
    loginPrefix: string;
    loginLink: string;
    loginSuffix: string;
    sessionsByMonthTitle: string;
    sessionsByMonthDesc: string;
    sessionsDatasetLabel: string;
    bySpotTitle: string;
    bySpotDesc: string;
    spotFilterLabel: string;
    byUserTitle: string;
    byUserDesc: string;
    userFilterLabel: string;
    usedDatasetLabel: string;
    detectedDatasetLabel: string;
    filtersLabel: string;
    filterSpot: string;
    filterFrom: string;
    filterTo: string;
    resetFilters: string;
    filtersInvalid: string;
    attendanceTitle: string;
    attendanceDesc: string;
    bathersLabel: string;
    boatsLabel: string;
    commentsTitle: string;
    commentsDesc: string;
    commentsEmpty: string;
    commentsLimit: string;
    dataDisclaimer: string;
  };
  chart: {
    seeChart: string;
    seeTable: string;
    empty: string;
    colProduct: string;
    colPeriod: string;
    ariaLabel: (title: string) => string;
  };
  account: {
    metaTitle: string;
    metaDescription: string;
    title: string;
    infoTitle: string;
    firstName: string;
    lastName: string;
    email: string;
    deleteTitle: string;
    deleteTextBeforeLink: string;
    deletePrivacyLink: string;
    deleteTextAfterLink: string;
  };
  deleteAccount: {
    button: string;
    modalTitle: string;
    warningBeforeStrong: string;
    warningStrong: string;
    warningAfterStrong: string;
    passwordLabel: string;
    passwordRequired: string;
    wrongPassword: string;
    confirmButton: string;
    deletedToast: string;
  };
  notFound: {
    metaTitle: string;
    metaDescription: string;
    title: string;
    message: string;
    backHome: string;
  };
  reviewNotice: {
    strong: string;
    body: string;
    missingInfo: string;
    notProvided: string;
  };
  legal: {
    metaTitle: string;
    metaDescription: string;
    title: string;
    publisherTitle: string;
    publisherP1: string;
    publisherDirector: string;
    publisherContact: string;
    publisherName: string;
    hostingTitle: string;
    hostingName: string;
    hostingAddress: string;
    hostingPhone: string;
    ipTitle: string;
    ipBeforeLink: string;
    ipLink: string;
    ipAfterLink: string;
    privacyTitle: string;
    privacyBeforeLink: string;
    privacyLink: string;
    privacyAfterLink: string;
    liabilityTitle: string;
    liabilityBody: string;
  };
  privacy: {
    metaTitle: string;
    metaDescription: string;
    title: string;
    controllerTitle: string;
    controllerBody: string;
    collectedTitle: string;
    collectedIntro: string;
    collectedAccountStrong: string;
    collectedAccountBody: string;
    collectedActivityStrong: string;
    collectedActivityBody: string;
    collectedOutro: string;
    purposesTitle: string;
    purposesBody: string;
    visibilityTitle: string;
    visibilityPublic: string;
    visibilityCsv: string;
    visibilityNoSale: string;
    retentionTitle: string;
    retentionBody: string;
    cookieTitle: string;
    cookieBody: string;
    rightsTitle: string;
    rightsIntro: string;
    rightsAccountBefore: string;
    rightsAccountLink: string;
    rightsAccountAfter: string;
    rightsDelete: string;
    rightsContact: string;
  };
  validation: {
    firstNameRequired: string;
    firstNameMax: string;
    lastNameRequired: string;
    lastNameMax: string;
    emailInvalid: string;
    passwordMin: string;
    passwordMismatch: string;
    consentRequired: string;
    dateRequired: string;
    timeBeginRequired: string;
    timeEndRequired: string;
    timeEndAfterBegin: string;
    spotRequired: string;
    spotMax: string;
    spotAlnum: string;
    spotAddressRequired: string;
    spotAddressMax: string;
    countInteger: string;
    otherRequired: string;
    otherMax: string;
    dateFuture: string;
  };
  errors: {
    INVALID_CREDENTIALS: string;
    EMAIL_ALREADY_USED: string;
    TOO_MANY_REQUESTS: string;
    UNAUTHORIZED_CONNECTION: string;
    NETWORK_ERROR: string;
    FORBIDDEN_ORIGIN: string;
    NOT_FOUND: string;
    badRequest: string;
    serverError: string;
    unexpected: string;
  };
  months: readonly [
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
  ];
  products: Record<string, string>;
}
