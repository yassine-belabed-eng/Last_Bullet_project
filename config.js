// Configuration de l'application, lue depuis les variables d'environnement
// (fichier .env, voir .env.example).
import "dotenv/config";

/** Longueur minimale de la clé de signature JWT. */
export const MIN_TOKEN_KEY_LENGTH = 32;

/**
 * Vérifie la configuration obligatoire.
 * @param {object} env variables d'environnement
 * @return {string[]} liste des problèmes (vide si tout va bien)
 */
export function checkConfig(env = process.env) {
  const problems = [];
  try {
    trustProxy(env);
  } catch (err) {
    problems.push(err.message);
  }
  if (!env.PRIVATE_TOKEN_KEY) {
    problems.push("PRIVATE_TOKEN_KEY est absente");
  } else if (env.PRIVATE_TOKEN_KEY.length < MIN_TOKEN_KEY_LENGTH) {
    problems.push(`PRIVATE_TOKEN_KEY doit faire au moins ${MIN_TOKEN_KEY_LENGTH} caractères`);
  }
  // Intégration Bug dans la Matrice : facultative, mais si elle est
  // activée sa clé doit être robuste et distincte de la clé des sessions.
  if (env.BDM_SSO_SECRET) {
    if (env.BDM_SSO_SECRET.length < MIN_TOKEN_KEY_LENGTH) {
      problems.push(`BDM_SSO_SECRET doit faire au moins ${MIN_TOKEN_KEY_LENGTH} caractères`);
    } else if (env.BDM_SSO_SECRET === env.PRIVATE_TOKEN_KEY) {
      problems.push("BDM_SSO_SECRET doit être différente de PRIVATE_TOKEN_KEY");
    }
  }
  return problems;
}

/** Paramètres des tokens JWT (lus à chaque appel, pour les tests). */
export const jwtConfig = {
  get secret() {
    return process.env.PRIVATE_TOKEN_KEY;
  },
  get expiresIn() {
    return process.env.JWT_EXPIRES_IN || "2h";
  },
  algorithm: "HS256",
};

/** Nom du cookie de session (JWT, HttpOnly). */
export const SESSION_COOKIE = "sc_session";

/**
 * Intégration du jeu « Bug dans la Matrice » (application séparée servie
 * sous /bug-matrice/ par le reverse proxy). SurfClean délivre un jeton
 * d'intégration court, à usage unique, signé avec une clé dédiée
 * (BDM_SSO_SECRET) : la clé des sessions SurfClean n'est jamais partagée.
 * Les valeurs d'émetteur et d'audience doivent être identiques côté jeu.
 */
export const bugMatrice = {
  get secret() {
    return process.env.BDM_SSO_SECRET || "";
  },
  issuer: "surfclean-tunisia",
  audience: "bug-dans-la-matrice",
  algorithm: "HS256",
  /** Durée de vie du jeton d'intégration, en secondes. */
  tokenTtl: 60,
  /** Cookie de session du jeu, supprimé à la déconnexion de SurfClean. */
  sessionCookie: "bdm_session",
  basePath: "/bug-matrice",
};

/** Entier positif lu dans l'environnement, sinon la valeur par défaut. */
function positiveInt(value, fallback) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

/**
 * Vérificateur IA « Info ou intox ? » (API Claude, côté serveur
 * uniquement). La clé n'est lue que par le SDK Anthropic : elle n'est
 * jamais exposée au navigateur, aux réponses ni aux journaux.
 * Lu à chaque accès pour que les tests puissent modifier l'environnement.
 */
export const factCheck = {
  /**
   * Activé si une clé est présente, ou explicitement (FACTCHECK_ENABLED=true)
   * pour un profil « ant auth login » que le SDK lit lui-même.
   * FACTCHECK_ENABLED=false désactive le module dans tous les cas.
   */
  get enabled() {
    const flag = process.env.FACTCHECK_ENABLED;
    if (flag === "false") return false;
    if (flag === "true") return true;
    return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
  },
  get model() {
    return process.env.FACTCHECK_MODEL || "claude-opus-5-5";
  },
  /** Recherche web en direct (outil serveur web_search, coût en plus). */
  get webSearch() {
    return process.env.FACTCHECK_WEB_SEARCH === "true";
  },
  maxWebSearches: 5,
  /** Analyses par utilisateur et par fenêtre de 15 minutes. */
  get userLimit() {
    return positiveInt(process.env.FACTCHECK_USER_LIMIT, 10);
  },
  /** Plafond global d'analyses par jour (protection des coûts). */
  get dailyLimit() {
    return positiveInt(process.env.FACTCHECK_DAILY_LIMIT, 200);
  },
  /** Délai maximal d'un appel à l'API, en millisecondes. */
  timeoutMs: 90_000,
  claimMin: 10,
  claimMax: 2000,
};

/** Vrai en production (NODE_ENV=production). */
export function isProduction(env = process.env) {
  return env.NODE_ENV === "production";
}

/**
 * Origines autorisées (CORS_ORIGIN, séparées par des virgules).
 * Par défaut : le serveur Vite de développement (5173) et l'application
 * elle-même. Sert au CORS et à la vérification de l'en-tête Origin.
 */
export function corsOrigins(env = process.env) {
  const defaults = `http://localhost:5173,http://localhost:${env.PORT || 12000}`;
  return (env.CORS_ORIGIN || defaults)
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
}

/**
 * Réglage « trust proxy » d'Express (TRUST_PROXY), selon le déploiement :
 *  - absent ou « false » : aucun proxy (accès direct au serveur Node) ;
 *  - un nombre (ex. 1) : nombre de proxys devant l'application (ex. un
 *    Nginx ou un hébergeur PaaS) ;
 *  - des adresses ou mots-clés Express (« loopback », « 10.0.0.0/8 »...),
 *    séparés par des virgules.
 * « true » (faire confiance à tout X-Forwarded-For) est refusé : n'importe
 * quel client pourrait alors choisir son adresse IP et contourner la
 * limite de tentatives de connexion.
 */
export function trustProxy(env = process.env) {
  const raw = (env.TRUST_PROXY || "").trim();
  if (!raw || raw === "false" || raw === "0") return false;
  if (raw === "true") {
    throw new Error("TRUST_PROXY=true est refusé : indiquer le nombre de proxys ou leurs adresses");
  }
  if (/^\d+$/.test(raw)) return Number(raw);
  return raw
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
}

/** Variables des informations légales (publiques) de l'exploitant du site. */
export const LEGAL_ENV = {
  publisherName: "LEGAL_PUBLISHER_NAME",
  director: "LEGAL_DIRECTOR",
  contactEmail: "LEGAL_CONTACT_EMAIL",
  hostName: "LEGAL_HOST_NAME",
  hostAddress: "LEGAL_HOST_ADDRESS",
  hostPhone: "LEGAL_HOST_PHONE",
};

/**
 * Informations légales affichées dans les mentions légales et la politique
 * de confidentialité. Une valeur absente vaut null : l'interface affiche
 * « non renseigné », rien n'est inventé.
 */
export function legalInfo(env = process.env) {
  const info = {};
  for (const [key, name] of Object.entries(LEGAL_ENV)) {
    const value = (env[name] || "").trim().slice(0, 200);
    info[key] = value || null;
  }
  return info;
}

/** Noms des variables légales manquantes (avertissement au démarrage). */
export function missingLegalInfo(env = process.env) {
  const info = legalInfo(env);
  return Object.entries(LEGAL_ENV)
    .filter(([key]) => info[key] === null)
    .map(([, name]) => name);
}
