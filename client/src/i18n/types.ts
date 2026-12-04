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
    beaches: string;
    dashboard: string;
    admin: string;
    account: string;
    logout: string;
    login: string;
    signup: string;
    loggedOutToast: string;
    switchToAr: string;
    switchToFr: string;
    languageLabel: string;
    /** Lien vers le jeu Bug dans la Matrice (application séparée). */
    game: string;
    /** Vérificateur IA « Info ou intox ? » */
    factCheck: string;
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
    /** Carte du jeu Bug dans la Matrice. */
    gameTitle: string;
    gameText: string;
    gameCta: string;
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
    endDate: string;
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
    emptyBadgeHint: string;
    emptyCta: string;
    badgeAlt: string;
    badgeTitle: string;
    badgeText: (total: number) => string;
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
    filterTitle: string;
    filterBeach: string;
    filterFrom: string;
    filterTo: string;
    applyFilters: string;
    clearFilters: string;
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
    profileTitle: string;
    saveProfile: string;
    profileSaved: string;
    securityTitle: string;
    passwordCurrent: string;
    passwordNew: string;
    passwordConfirm: string;
    changePassword: string;
    passwordChanged: string;
  };
  dashboard: {
    metaTitle: string;
    metaDescription: string;
    title: string;
    subtitle: string;
    sessions: string;
    beaches: string;
    observations: string;
    mostVisited: string;
    recent: string;
    history: string;
    achievementsTitle: string;
    achievementsDescription: string;
    empty: string;
    firstSession: string;
    items: Record<string, { title: string; description: string }>;
    progress: (progress: number, target: number) => string;
  };
  beaches: {
    metaTitle: string;
    metaDescription: string;
    title: string;
    intro: string;
    search: string;
    searchButton: string;
    empty: string;
    details: string;
    sessions: string;
    contributors: string;
    observations: string;
    bathers: string;
    boats: string;
    lastActivity: string;
    noObservations: string;
    trend: string;
    noLocationData: string;
    backToList: string;
  };
  admin: {
    metaTitle: string;
    metaDescription: string;
    title: string;
    overview: string;
    users: string;
    sessions: string;
    beaches: string;
    pending: string;
    dataQuality: string;
    searchUsers: string;
    searchButton: string;
    email: string;
    contributor: string;
    role: string;
    sessionsCount: string;
    userRole: string;
    adminRole: string;
    promote: string;
    demote: string;
    activities: string;
    moderation: string;
    approve: string;
    reject: string;
    emptyUsers: string;
    emptyActivities: string;
    emptyComments: string;
    roleUpdated: string;
    commentUpdated: string;
    lastAdmin: string;
    previous: string;
    next: string;
    pageInfo: (page: number, pages: number, total: number) => string;
  };
  mascot: {
    /** Nom de la mascotte (une seule clé à changer si besoin). */
    name: string;
    regionLabel: string;
    figureLabel: string;
    figureHint: string;
    textAlternative: string;
    unavailable: string;
    dance: string;
    hide: string;
    show: string;
    settings: string;
    closeMessage: string;
    settingsTitle: string;
    settingsDescription: string;
    visibleLabel: string;
    mutedLabel: string;
    frequencyLegend: string;
    levels: {
      discreet: { title: string; description: string };
      normal: { title: string; description: string };
      talkative: { title: string; description: string };
    };
    clippyLabel: string;
    clippyHelp: string;
    reactivate: string;
    /** Répliques quand on clique sur la mascotte. */
    clicks: readonly [string, string, string];
    danceLine: string;
    messages: {
      welcome: string;
      reactivated: string;
      loginSuccess: (firstName: string) => string;
      signupSuccess: (firstName: string) => string;
      formInvalid: (count: number) => string;
      saveFailed: string;
      activitySaved: string;
      activityUpdated: string;
      activityDeleted: string;
      profileSaved: string;
      passwordChanged: string;
      /** others : nombre d'autres jalons obtenus en même temps. */
      achievement: (title: string, others: number) => string;
      navigation: {
        activity: string;
        stats: string;
        beaches: string;
        myActivities: string;
        dashboard: string;
      };
      inactivity: string;
      clippy: string;
    };
    actions: {
      addSession: string;
      viewStats: string;
      viewDashboard: string;
      viewMyActivities: string;
      viewBeaches: string;
    };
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
    factCheckTitle: string;
    factCheckBody: string;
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
    endDateBeforeBegin: string;
  };
  factCheck: {
    metaTitle: string;
    metaDescription: string;
    title: string;
    subtitle: string;
    claimLabel: string;
    claimPlaceholder: string;
    /** « {count} / {max} » */
    charCount: string;
    /** « Au moins {min} caractères. » */
    tooShort: string;
    analyze: string;
    analyzing: string;
    analyzingHint: string;
    examplesTitle: string;
    examples: ReadonlyArray<{ label: string; claim: string }>;
    loginRequired: string;
    loginLink: string;
    disabled: string;
    privacyNotice: string;
    webSearchOn: string;
    webSearchOff: string;
    resultTitle: string;
    overallLabel: string;
    outOf100: string;
    disclaimer: string;
    verdicts: Record<"fiable" | "trompeuse" | "a_verifier", string>;
    verdictHelp: Record<"fiable" | "trompeuse" | "a_verifier", string>;
    rules: Record<string, string>;
    summaryTitle: string;
    claimsTitle: string;
    criteriaTitle: string;
    criteria: Record<
      "sourceCredibility" | "evidence" | "logic" | "numeric" | "verifiability",
      string
    >;
    criterionCol: string;
    weightCol: string;
    scoreCol: string;
    contributionCol: string;
    formulaTitle: string;
    formulaIntro: string;
    thresholdsText: string;
    findingsTitle: string;
    findingKinds: Record<"evidence" | "interpretation" | "unverified", string>;
    findingHelp: Record<"evidence" | "interpretation" | "unverified", string>;
    noFindings: string;
    sourcesTitle: string;
    sourcesHelp: string;
    noSources: string;
    externalLink: string;
    uncertaintyTitle: string;
    missingContext: string;
    contradictions: string;
    suspicious: string;
    limitations: string;
    systemLimitations: Record<"NO_WEB_SEARCH" | "NO_SOURCES_FOUND" | "SEARCH_ERROR", string>;
    entitiesTitle: string;
    localSignalsTitle: string;
    localSignalsHelp: string;
    entityLabels: Record<"numbers" | "dates" | "places" | "absolutes", string>;
    none: string;
    modelLabel: string;
    historyTitle: string;
    historyEmpty: string;
    historyOpen: string;
    historyDelete: string;
    historyDeleted: string;
    previous: string;
    next: string;
    errors: Record<
      | "AI_DISABLED"
      | "AI_MISCONFIGURED"
      | "AI_BUSY"
      | "AI_UNAVAILABLE"
      | "AI_REFUSED"
      | "AI_BAD_RESPONSE"
      | "DAILY_LIMIT"
      | "TOO_MANY_REQUESTS",
      string
    >;
  };
  errors: {
    INVALID_CREDENTIALS: string;
    EMAIL_ALREADY_USED: string;
    TOO_MANY_REQUESTS: string;
    UNAUTHORIZED_CONNECTION: string;
    NETWORK_ERROR: string;
    FORBIDDEN_ORIGIN: string;
    FORBIDDEN: string;
    LAST_ADMIN: string;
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
