# Rapport d'intégration — Bug dans la Matrice × SurfClean Tunisia

Date : 2026-12-04. Environnement de test : Windows 11, Node 24.14.0,
MySQL 8 (service local), Docker Desktop 29.9.3 (nginx:alpine).
Documentation de référence : [INTEGRATION_BUG_MATRICE.md](INTEGRATION_BUG_MATRICE.md).

## Dépôts et commits

- **SurfClean** (`ndi-2020-bigeight`), branche `feat/bug-matrice-sso`, créée
  depuis `f8ed2e0`.
- **Jeu** (`projet nuit de linfo`) : ce dossier n'était pas versionné. Un
  dépôt git local a été créé et le premier commit `1b38d37` contient l'état
  d'origine. La base SQLite d'origine a été sauvegardée avant toute
  migration.

## Fichiers modifiés et ajoutés

### SurfClean

| Statut | Fichier | Rôle |
| --- | --- | --- |
| Ajouté | `controllers/integrations.js` | Émission du jeton d'intégration |
| Ajouté | `routes/integrations.router.js` | `POST /api/v1/integrations/bug-matrice/token` (auth, limite de débit) |
| Ajouté | `test/integrations.test.js` | 16 tests : jeton, origine, rôle, déconnexion, configuration, CSP inchangée |
| Ajouté | `deploy/nginx/surfclean.conf`, `surfclean-locations.conf`, `local-test.conf` | Reverse proxy de production et de test |
| Ajouté | `docs/INTEGRATION_BUG_MATRICE.md`, `docs/INTEGRATION_REPORT.md` | Documentation |
| Ajouté | `client/src/pages/Home.test.tsx`, `Login.test.tsx`, `client/src/utils/returnPath.test.ts` | Tests du frontend |
| Modifié | `config.js` | `bugMatrice` (iss/aud/ttl/cookie), validation de `BDM_SSO_SECRET` |
| Modifié | `utils/session.js` | La déconnexion supprime aussi `bdm_session` (chemin `/bug-matrice`) |
| Modifié | `routes/api.route.js` | Montage de `/integrations` |
| Modifié | `index.js` | Variable `HOST` (adresse d'écoute) |
| Modifié | `test/setup.js` | Clé SSO de test |
| Modifié | `client/vite.config.ts` | Proxy `/bug-matrice` vers le port 3000 (`GAME_TARGET`) |
| Modifié | `client/src/pages/Home.tsx`, `components/AppNavbar.tsx`, `styles/theme.css` | Carte d'accueil et lien de navigation |
| Modifié | `client/src/i18n/types.ts`, `fr.ts`, `ar.ts` | Textes FR et AR |
| Modifié | `client/src/utils/returnPath.ts`, `pages/Login.tsx` | Retour sûr vers le jeu (`location.assign`), refus de `/\hôte` |
| Modifié | `.env.example`, `README.md`, `CHANGELOG.md` | Documentation |

Non modifiés : `app.js` (CSP, CORS, routes existantes) et tout le reste de
l'application.

### Bug dans la Matrice

| Statut | Fichier | Rôle |
| --- | --- | --- |
| Ajouté | `server/sso.js` | Vérification du jeton, anti-rejeu, rattachement du participant |
| Ajouté | `server/sessionStore.js` | Stockage des sessions dans SQLite (remplace le MemoryStore) |
| Ajouté | `server/middleware/origin.js` | Vérification de l'en-tête `Origin` (CSRF) |
| Ajouté | `client/js/session-bar.js` | Barre de session : joueur, lien SurfClean, Admin, Déconnexion |
| Ajouté | `test/helpers.js`, `sso.test.js`, `game.test.js`, `http.test.js` | 55 tests |
| Modifié | `server/config.js` | `BDM_SSO_SECRET` obligatoire, `HOST`, session de 15 min, identifiants admin par défaut supprimés, création du dossier de `DB_PATH` en développement |
| Modifié | `server/database.js` | Migrations idempotentes |
| Modifié | `server/server.js` | Stockage des sessions, expiration, Origin, CORS fermé, limite SSO, `HOST` |
| Modifié | `server/routes/auth.js` | `POST /sso`, `GET /me`, `POST /logout` ; inscription et connexion locales supprimées |
| Modifié | `server/routes/admin.js` | Connexion locale supprimée, `GET /me` ajouté |
| Modifié | `server/middleware/auth.js` | `requireAdmin` vérifie le rôle SurfClean, expiration de session |
| Modifié | `server/middleware/validate.js` | Validateurs de connexion et d'inscription supprimés |
| Modifié | `server/seed.js` | Les 10 challenges seulement, plus de compte admin |
| Modifié | `client/js/api.js` | Passerelle SSO, renouvellement silencieux, redirection vers `/connexion`, double déconnexion |
| Modifié | `client/index.html`, `js/index-page.js` | Formulaires de connexion et d'inscription retirés, accueil connecté |
| Modifié | `client/admin.html`, `js/admin.js` | Formulaire de connexion retiré, contrôle d'accès par le serveur |
| Modifié | `client/game.html` | Prism `clike` et `javascript` (coloration du code effective) |
| Modifié | `client/leaderboard.html`, `profile.html`, `statistics.html`, `tutorial.html` | Barre de session, Prism inutile retiré |
| Modifié | `client/js/game.js`, `profile-page.js`, `statistics-page.js` | Messages et redirections SSO |
| Modifié | `client/css/style.css` | Styles de la barre de session |
| Modifié | `package.json`, `package-lock.json` | Ajouts : `jsonwebtoken`, `supertest` (dev). Prism passé en `1.30.0`. `bcrypt` retiré. Script `test`. |
| Modifié | `.env.example`, `README.md`, `DEMO.md` | Documentation |

## Migrations

- **MySQL (SurfClean)** : aucune.
- **SQLite (jeu)**, idempotentes et appliquées au démarrage :
  - Colonne `participants.surfclean_sub TEXT` et index unique partiel
    `idx_participants_surfclean_sub`.
  - Tables `sessions` et `sso_used_tokens`.
- Données conservées : 4 participants, 19 réponses et 10 challenges. Les
  données ont été copiées (pas déplacées) vers un `DB_PATH` absolu hors du
  dépôt : `C:/Users/LENOVO/bug-matrice-data/matrix.db`.

## Variables d'environnement ajoutées

| Application | Variable | Remarque |
| --- | --- | --- |
| SurfClean | `BDM_SSO_SECRET` | Facultative (sans elle, l'intégration est désactivée). Au moins 32 caractères, différente de `PRIVATE_TOKEN_KEY` |
| SurfClean | `HOST` | Facultative (`127.0.0.1` en production) |
| Jeu | `BDM_SSO_SECRET` | **Obligatoire**, identique à celle de SurfClean |
| Jeu | `HOST` | Facultative |
| Jeu | supprimées : `ADMIN_USER`, `ADMIN_PASS` | |

`DB_PATH`, `SESSION_SECRET`, `TRUST_PROXY` et `CORS_ORIGIN` existaient déjà.

## Tests exécutés (résultats réels)

### Automatisés

| Suite | Résultat |
| --- | --- |
| SurfClean `npm run lint` | OK (0 avertissement) |
| SurfClean `npm run test:server` | **119/119** (103 avant + 16 nouveaux) |
| SurfClean `npm run test:client` | **81/82** : 9 nouveaux tests passent. L'échec `MyActivities.test.tsx > session sur plusieurs jours` **existait déjà** : il échoue aussi sur `f8ed2e0`, avant toute modification |
| SurfClean `npm run build` (avec `check-start` : santé, SPA, cache, CSP) | OK |
| Jeu `npm test` | **55/55** |
| Jeu `node --check` sur tout le JS (serveur et client) | OK |
| Jeu `npm audit --omit=dev` | 0 vulnérabilité |
| Jeu `npm audit` (avec dev) | 2 modérées dans `minimatch`, via `nodemon` (développement uniquement) |

### Intégration avec les vrais serveurs

Configuration : jeu sur le port 3000, API SurfClean sur 12010 et Vite sur
5173, avec MySQL réel. L'API n'a pas pu utiliser le port 12000, occupé par
un ancien processus Node déjà présent sur la machine.

| # | Scénario | Moyen | Résultat |
| --- | --- | --- | --- |
| 1 | Visiteur non connecté ouvrant `/bug-matrice/` | Chrome | Redirigé vers `/connexion?retour=%2Fbug-matrice%2F` |
| 2 | Connexion SurfClean puis jeu | Chrome et curl | Retour automatique dans le jeu, sans seconde connexion (« Agent : Alice-… ») |
| 3 | Challenge réussi | curl | Score 100 enregistré dans SQLite pour `surfclean_sub` du bon compte |
| 4 | Administration sans le rôle admin | Chrome et curl | 403 sur toutes les routes admin ; l'ancienne connexion admin renvoie 404 ; page « Accès refusé ». Avec le rôle admin SurfClean : 200 (challenges, export CSV). Après retrait du rôle : 403 au jeton suivant |
| 5 | Déconnexion SurfClean | Chrome et curl | Les deux cookies sont supprimés, le jeu et la demande de jeton répondent 401, le navigateur retourne à `/connexion?retour=…` |
| 6 | Deux joueurs simultanés | curl (requêtes parallèles) | Scores et sessions séparés (100 et 0) |
| 7 | Redémarrage des deux serveurs | curl | Session de jeu toujours valide (stockée en SQLite) ; scores et réponses intacts |
| 8 | Navigation SurfClean, FR/AR, mascotte | Chrome | Carte et lien présents ; textes FR et AR exacts ; `dir=rtl` en arabe ; mascotte présente et repositionnée en RTL ; aucun débordement horizontal |
| 9 | CSP | Chrome (console) et tests | Aucune violation CSP ni erreur JS dans les pages du jeu et de SurfClean. CSP de SurfClean identique à l'octet près (test) |
| 10 | Reverse proxy nginx (Docker) | curl | Voir ci-dessous |

### Scénario 10 : nginx

Les deux applications tournaient en `NODE_ENV=production`, derrière nginx
dans Docker, avec la configuration de `deploy/nginx/`.

- **Routage** :
  - `/`, `/statistiques` et `/connexion` renvoient la SPA SurfClean (200).
  - `/api/v1/health` renvoie 200.
  - `/api/v1/nope` renvoie le 404 JSON de SurfClean.
  - `/bug-matrice` redirige (301) vers `/bug-matrice/`.
  - Les pages et Prism du jeu renvoient 200.
  - `/bug-matrice/api/nope` et `/bug-matrice/api/v1/health` renvoient le
    404 JSON **du jeu**, sans collision avec SurfClean.
- **Deux problèmes trouvés par ce test et corrigés** dans
  `surfclean-locations.conf` :
  1. La redirection absolue perdait le port : ajout de
     `absolute_redirect off`.
  2. `Host $host` retirait le port, ce qui faisait échouer la vérification
     de l'en-tête `Origin` (403) : remplacé par `Host $http_host`.
- **HTTPS** (certificat autosigné de test) :
  - Connexion, jeton, échange SSO, `/score/me` : tout passe.
  - Cookies `sc_session` (`/api`) et `bdm_session` (`/bug-matrice`) :
    `Secure`, `HttpOnly`, `SameSite=Strict`.
  - Après déconnexion, le jeu et le jeton répondent 401.
- **En HTTP simple**, le jeu en production n'émet pas de cookie de session.
  C'est le comportement attendu : un cookie `Secure` exige HTTPS.
- **IP réelle** : 24 requêtes avec des `X-Forwarded-For` falsifiés et tous
  différents ont donné 429 à partir de la 20ᵉ (limite de 20 par minute). Le
  proxy remplace bien l'en-tête, et la clé de limite est l'IP réelle.

## Points restants

- **Non testé** : un vrai certificat ou domaine, Let's Encrypt et systemd.
  Ces parties dépendent de l'environnement et sont marquées comme telles
  dans `surfclean.conf`.
- **Non testé** : l'affichage mobile en largeur réelle. Seul le
  non-débordement a été vérifié, à la largeur du navigateur de test. Les
  styles utilisent `flex-wrap` et des propriétés logiques.
- **Pas de révocation serveur** des JWT SurfClean (limite existante,
  documentée).
- **Anciens comptes locaux du jeu** : ils ne peuvent plus se connecter, mais
  leurs scores sont conservés.
- **Échec du test client préexistant** `MyActivities.test.tsx` : hors du
  périmètre de cette intégration.
