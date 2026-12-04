# SurfClean Tunisia, par l'équipe Last_Bullet

![Logo SurfClean Tunisia](client/src/assets/surfclean-hero.webp)

SurfClean Tunisia est une application web bilingue (**français** / **arabe RTL**) dédiée aux surfeurs et usagers du littoral tunisien qui souhaitent recenser les pollutions côtières et suivre les produits utilisés sur leurs plages. Depuis un téléphone ou un ordinateur, ils peuvent :

- créer un compte, se connecter et supprimer leur compte ;
- enregistrer une session sur un spot tunisien (La Marsa, Gammarth, Bizerte, Hammamet, Djerba…) : lieu, horaires, fréquentation de la plage, produits utilisés (crème solaire, essence…) et pollutions observées (cigarettes, peintures…) ;
- consulter les statistiques de la communauté : sessions par mois, produits et pollutions par spot et par participant ;
- exporter les activités en CSV sans données personnelles ;
- basculer à tout moment entre le français (LTR) et l'arabe (RTL).

Projet adapté pour la Nuit de l'Info par l'équipe **Last_Bullet** (`https://github.com/yassine-belabed-eng/Last_Bullet_project`), à partir de la base open source SurfClean créée par l'équipe BigEight (licence MIT, voir [CHANGELOG](CHANGELOG.md)).

> **Données de démonstration** : les observations fournies dans `database/sample_data.sql` sont uniquement des données d'exemple pour l'environnement de développement et ne constituent pas des mesures environnementales officielles.

| Accueil | Suppression du compte |
| --- | --- |
| ![Page d'accueil](docs/captures/accueil.webp) | ![Modale de suppression du compte](docs/captures/suppression-compte.webp) |

## L'équipe Last_Bullet

Ce dépôt est maintenu et localisé pour le contexte tunisien par l'équipe **Last_Bullet** dans le cadre de la Nuit de l'Info :

- Dépôt GitHub : <https://github.com/yassine-belabed-eng/Last_Bullet_project>

Attribution d'origine (base open source v1/v2 sous licence MIT) : équipe BigEight (Nuit de l'Info 2020).

## Sommaire

- [Prérequis](#prérequis)
- [Installation pas à pas](#installation-pas-à-pas)
- [Variables d'environnement](#variables-denvironnement)
- [Commandes](#commandes)
- [Production](#production)
- [Architecture](#architecture)
- [Décisions techniques](#décisions-techniques)
- [Mascotte](#mascotte)
- [Jeu Bug dans la Matrice](#jeu-bug-dans-la-matrice)
- [Vérificateur IA](#vérificateur-ia)
- [API](#api)
- [Changements d'API](#changements-dapi)
- [Sécurité](#sécurité)
- [Limites connues](#limites-connues)

## Prérequis

- **Node.js 20.19+ ou 22.12+** (exigence de Vite 8 ; testé avec Node 24) et npm ;
- **MySQL 5.7+** ou MariaDB 10.3+.

## Installation pas à pas

### 1. Créer l'utilisateur et la base MySQL

Dans un client `mysql` connecté en administrateur (`mysql -u root -p`). Pour
générer un mot de passe : `openssl rand -base64 16`.

```sql
CREATE USER 'bigeight'@'localhost' IDENTIFIED BY 'PASSWORD_HERE';
CREATE DATABASE bigeight CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
GRANT ALL PRIVILEGES ON bigeight.* TO 'bigeight'@'localhost';
```

### 2. Importer le schéma et les données d'exemple

```sh
mysql --default-character-set=utf8mb4 -u bigeight -p bigeight < database/bigeight.sql
mysql --default-character-set=utf8mb4 -u bigeight -p bigeight < database/sample_data.sql   # optionnel
```

> `--default-character-set=utf8mb4` est indispensable sous Windows : sans lui,
> la console envoie les accents en cp850 et « Crème solaire » est enregistré
> « Cr├¿me solaire ».
>
> `bigeight.sql` supprime puis recrée les tables : ne jamais le relancer sur
> une base de production.

Les comptes d'exemple (`francois@poguet.com`, `nath@houn.fr`,
`loic@gmail.com`) ont pour mot de passe `1234` : à n'utiliser qu'en local.

### 3. Configurer l'application

```sh
cp .env.example .env
```

Puis remplir `.env` (voir [Variables d'environnement](#variables-denvironnement)),
au minimum `DB_PASSWORD` et `PRIVATE_TOKEN_KEY` :

```sh
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 4. Installer les dépendances

```sh
npm install    # installe le serveur et le frontend (workspace client/)
```

### 5. Mettre à jour une base existante

Sur une base créée avec une version précédente, appliquer les migrations :

```sh
npm run migrate             # catégories de produits, DetectedProduct, slugs des spots, suppression de l'âge, modération des commentaires
npm run migrate:passwords   # hache en bcrypt les mots de passe encore stockés en clair
```

Les deux scripts sont idempotents. `npm run migrate` :

- signale les spots en double (« La Marsa » et « la marsa ») sans les fusionner ;
- **supprime définitivement la colonne `User.us_age`** (version 2.0.0) ;
- ajoute `DetectedProduct.dp_comment_status` (`en_attente`, `publie`,
  `rejete`) : les commentaires existants restent en attente et ne sont pas
  publiés sans relecture.

### 6. Lancer en développement

```sh
npm run dev
```

- API Express : <http://localhost:12000> (redémarre à chaque modification) ;
- frontend Vite : <http://localhost:5173>. C'est l'adresse à ouvrir : Vite relaie
  `/api` vers le port 12000.

## Variables d'environnement

| Variable | Obligatoire | Défaut | Rôle |
| --- | --- | --- | --- |
| `PORT` | non | `12000` | Port du serveur Express |
| `HOST` | non | (toutes les interfaces) | Adresse d'écoute ; `127.0.0.1` derrière le reverse proxy |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_DATABASE` | oui | `DB_PORT` : `3306` | Connexion MySQL |
| `PRIVATE_TOKEN_KEY` | **oui** | | Clé de signature des sessions (JWT HS256), 32 caractères minimum ; le serveur refuse de démarrer sinon |
| `JWT_EXPIRES_IN` | non | `2h` | Durée d'une session (et du cookie) |
| `CORS_ORIGIN` | non | `http://localhost:5173,http://localhost:12000` | Origines autorisées (CORS et vérification de l'en-tête `Origin`), séparées par des virgules |
| `AUTH_RATE_LIMIT` | non | `10` | Requêtes d'authentification par IP et par 15 minutes |
| `NODE_ENV` | non | | `production` : sert `client/dist` et marque le cookie `Secure` |
| `TRUST_PROXY` | non | (aucun proxy) | Proxy devant l'application : nombre de proxys (souvent `1`) ou adresses (`loopback`, `10.0.0.0/8`…). `true` est refusé au démarrage (adresse IP falsifiable) |
| `BDM_SSO_SECRET` | non | (intégration désactivée) | Clé dédiée des jetons d'authentification unique du jeu Bug dans la Matrice : 32 caractères minimum, différente de `PRIVATE_TOKEN_KEY`, identique à celle du jeu |
| `ANTHROPIC_API_KEY` | non | (vérificateur désactivé) | Clé de l'API Claude pour le vérificateur IA, lue uniquement par le serveur |
| `FACTCHECK_WEB_SEARCH` | non | `false` | `true` : recherche de sources en direct pour le vérificateur IA (coût en plus) |
| `FACTCHECK_MODEL`, `FACTCHECK_ENABLED`, `FACTCHECK_USER_LIMIT`, `FACTCHECK_DAILY_LIMIT` | non | voir `.env.example` | Modèle, activation forcée, limites par compte et quotidienne |
| `APP_TIMEZONE` | non | `Africa/Tunis` | Fuseau de référence pour refuser les sessions datées dans le futur |
| `LEGAL_PUBLISHER_NAME`, `LEGAL_DIRECTOR`, `LEGAL_CONTACT_EMAIL` | en production | | Éditeur, responsable de la publication et contact, affichés dans les pages légales |
| `LEGAL_HOST_NAME`, `LEGAL_HOST_ADDRESS`, `LEGAL_HOST_PHONE` | en production | | Hébergeur du site |

Les variables `LEGAL_*` sont publiques (servies par `GET /api/v1/site-info`) :
n'y mettre que ce qui doit figurer dans les mentions légales. Une valeur absente
s'affiche « non renseigné » et le serveur le signale au démarrage en production.

Le fichier `.env` est ignoré par git ; `.env.example` sert de modèle.

## Commandes

Toutes les commandes se lancent à la racine.

| Commande | Effet |
| --- | --- |
| `npm run dev` | API (`node --watch`) et frontend Vite en parallèle |
| `npm test` | Tests du serveur (`node:test` + Supertest, base simulée), puis du frontend (Vitest + React Testing Library) |
| `npm run lint` | ESLint sur le serveur et le frontend (aucun avertissement toléré) |
| `npm run format` / `npm run format:check` | Prettier : formate / vérifie |
| `npm run build` | Build Vite (`client/dist`), puis démarre le serveur en production pour vérifier qu'il sert le frontend et l'API |
| `npm start` | Démarre le serveur (`node index.js`) |
| `npm run migrate`, `npm run migrate:passwords` | Migrations de la base |
| `npm run images` | Régénère le logo WebP, les favicons et l'image Open Graph (sharp) |

Les tests n'ont pas besoin de MySQL. `npm run build` non plus : sans base,
`/api/v1/health` répond 503 et la vérification passe quand même.

## Production

```sh
npm ci
npm run build
NODE_ENV=production npm start     # ou NODE_ENV=production dans .env
```

En production, le serveur Express sert sur le même port :

- l'API sous `/api/v1` ;
- le build React (`client/dist`), avec un cache long pour `/assets` ;
- `index.html` pour toute autre URL (fallback SPA ; React Router affiche la
  page ou la 404).

Points à respecter :

- **HTTPS obligatoire** : le cookie de session est `Secure` en production
  (derrière un proxy, terminer le TLS sur le proxy) ;
- `CORS_ORIGIN` doit contenir l'URL publique du site ;
- `TRUST_PROXY` selon le déploiement : vide si Node reçoit directement les
  connexions, `1` derrière un seul proxy (Nginx, PaaS) ; sinon toutes les
  requêtes semblent venir du proxy et partagent la même limite de
  connexion ;
- renseigner les variables `LEGAL_*` ;
- supervision : `GET /api/v1/health` (200 si la base répond, 503 sinon).

## Architecture

```
                 navigateur
                     │
   développement     │     production
 ┌───────────────────┼─────────────────────────────────────────┐
 │ Vite :5173        │                                         │
 │  ├─ client React  │          Express :12000                 │
 │  └─ proxy /api ───┼──────►   ├─ helmet (CSP), CORS, cookies │
 │                   │          ├─ /api/v1/*  ── controllers ──┼──► MySQL
 │                   │          ├─ anciens chemins → 308/301   │   (pool mysql2)
 │                   │          └─ client/dist + fallback SPA  │
 └───────────────────┴─────────────────────────────────────────┘
```

```
├── index.js, app.js, config.js   serveur : démarrage, application Express, configuration
├── routes/                       api.route.js, auth.router.js, activities.router.js, legacy.router.js
├── controllers/                  auth, activity, export (CSV), stats, spot, product, api (status, health)
├── middleware/                   auth (cookie JWT), origin (CSRF), validate, rateLimit
├── database/                     pool MySQL, schéma, données d'exemple, migrations
├── utils/                        password (bcrypt), session (cookie), slug, csv, products
├── test/                         tests du serveur (base simulée)
├── scripts/                      check-start.mjs (vérification du build), optimize-images.mjs
├── client/                       frontend (workspace npm)
│   ├── index.html                métadonnées, Open Graph, favicons
│   ├── public/                   favicons, image Open Graph
│   └── src/
│       ├── api/                  client fetch typé (ApiError), types
│       ├── auth/                 AuthProvider, useAuth
│       ├── components/           navbar, footer, ProtectedRoute, toasts, ChartCard, SpotInput, formulaires
│       ├── pages/                une page par route (chargées avec React.lazy)
│       ├── hooks/, utils/        usePageMeta, useApi, validation, dates, slug
│       └── styles/theme.css      palette et surcharges Bootstrap
└── docs/captures/                captures d'écran du README
```

## Décisions techniques

- **API JSON sous `/api/v1` et frontend séparé** : le frontend React (Vite +
  TypeScript) ne dépend que de l'API ; le serveur ne génère plus de HTML.
- **Bootstrap 5 + react-bootstrap** : composants accessibles prêts à l'emploi
  (navigation, formulaires, modales, toasts) et thème piloté par des variables
  CSS, ce qui permet une interface cohérente sans écrire de design system.
- **Palette** (`client/src/styles/theme.css`) : bleu océan `#1d5fbf`, vert
  `#1f7a4d`, sable `#f7efe1`, bleu nuit `#0b2f5c`. Les textes et boutons ont un
  contraste d'au moins 4,5:1. Dans les graphiques, le bleu `#257de0` et
  l'orange `#f47230` sont toujours accompagnés des valeurs affichées et d'une
  vue tableau (l'orange seul n'atteint pas 3:1 sur fond blanc).
- **Session par cookie HttpOnly** (`sc_session`, `SameSite=Strict`, `Secure`
  en production, limité à `/api`) plutôt qu'un token en `localStorage` : un
  script injecté ne peut pas voler la session. Les requêtes qui modifient des
  données vérifient en plus l'en-tête `Origin` (protection CSRF).
- **Chart.js** (react-chartjs-2), alimenté par l'API interne, remplace les
  iframes Toucan Toco, qui imposaient un domaine tiers dans la CSP.
- **Minimisation des données** : l'âge n'est plus collecté, les statistiques
  publiques n'affichent que « Prénom N. » et l'export CSV ne contient aucune
  donnée personnelle.
- **Tests** : `node:test` + Supertest pour le serveur (aucune dépendance de
  test supplémentaire, base simulée) ; Vitest + React Testing Library pour le
  frontend (même configuration que Vite).
- **Workspaces npm** : un seul `npm install` et un seul `package-lock.json`
  pour le serveur et le frontend.

## Mascotte

Charlot, une figurine 3D reprise du projet *Charlot Campus Time Traveler*,
accompagne l'utilisateur en bas de l'écran : à gauche en français, à droite
en arabe (à l'opposé des notifications).

- **Code** : `client/src/components/mascot/` ; styles dans
  `client/src/styles/mascot.css` ; textes dans le bloc `mascot` de
  `client/src/i18n` (français et arabe).
- **3D en three.js pur** (seule dépendance ajoutée : `three`). React Three
  Fiber a été écarté : il ajoute toutes les balises three.js aux types JSX
  globaux, ce qui rend les composants react-bootstrap polymorphes (`as`)
  intypables avec TypeScript 7 (erreur TS2590). La figurine est construite
  par du code (aucun modèle, texture ou HDR téléchargé) et le module 3D est
  chargé à la demande (`MascotStage-*.js`, environ 138 kB gzip), hors du
  bundle principal. Aucun worker, `eval` ni appel réseau : la CSP n'a pas
  changé.
- **Messages** : uniquement sur des événements réels, après la réponse de
  l'API (session créée, modifiée ou supprimée, connexion, inscription,
  profil, mot de passe, jalons du tableau de bord annoncés une fois) et sur
  les erreurs du formulaire. Rien ne s'affiche pendant un envoi, sauf
  validation et succès. Une seule file de messages
  (`mascotStore.ts`).
- **Réglages** : afficher ou masquer, messages silencieux, fréquence
  (discret par défaut, normal, bavard) et rappels insistants facultatifs.
  Ils sont enregistrés dans le navigateur (`localStorage`,
  `surfclean-mascot-preferences-v1`) ; les jalons déjà annoncés
  (`surfclean-mascot-achievements-v1`, des clés seulement) sont effacés à la
  déconnexion. Aucune donnée n'est envoyée au serveur.
- **Accessibilité** : la figurine est un bouton (clic, Entrée ou Espace pour
  la faire réagir, glisser pour la tourner) qui ne contient aucun autre
  élément interactif ; une région `status` annonce les messages ; le
  réglage système « réduire les animations » coupe les animations CSS et la
  plupart des mouvements 3D. Sans WebGL, un texte remplace la figurine.

## Jeu Bug dans la Matrice

Le jeu de cybersécurité « Bug dans la Matrice » est une application séparée
(Express + SQLite, son propre dépôt et son propre processus), servie sur le
même domaine sous `/bug-matrice/` par le reverse proxy (Vite en
développement, Nginx en production : `deploy/nginx/`). On y accède par la
carte de l'accueil et le lien de la barre de navigation.

Les joueurs se connectent uniquement sur SurfClean : le jeu obtient un jeton
court et à usage unique via `POST /api/v1/integrations/bug-matrice/token`,
signé avec la clé dédiée `BDM_SSO_SECRET`. La déconnexion de SurfClean
déconnecte aussi le jeu, et l'administration du jeu est réservée au rôle
`admin` de SurfClean.

Architecture, flux d'authentification, démarrage, variables d'environnement,
production, sauvegardes et limites :
[docs/INTEGRATION_BUG_MATRICE.md](docs/INTEGRATION_BUG_MATRICE.md).

## Vérificateur IA

« Info ou intox ? Les maths et l'IA à l'épreuve » : la page `/verificateur`
(« Vérificateur IA » / « المدقق الذكي ») analyse une information collée par
un utilisateur connecté.

1. Un repérage sans IA relève les nombres, les dates, les lieux et les
   formulations absolues.
2. Une recherche web est faite si elle est activée : seules les URL
   réellement renvoyées sont gardées.
3. Claude (API Anthropic, côté serveur) produit une analyse structurée.
4. Le serveur calcule un score pondéré et explicable : sources 30 %,
   preuves 25 %, logique 20 %, chiffres et dates 15 %, vérifiabilité 10 %.
   Il en déduit un verdict : « Information fiable », « Information
   trompeuse » ou « À vérifier ».

Le score évalue la qualité des preuves, ce n'est pas une probabilité que
l'information soit vraie. L'absence de source ne rend jamais une
information « trompeuse ». Les analyses sont conservées dans l'historique
de l'utilisateur, qui peut les supprimer.

Formule, verdicts, exemples de démonstration (`npm run factcheck:demo`),
sécurité et configuration : [docs/VERIFICATEUR_IA.md](docs/VERIFICATEUR_IA.md).

## API

Toutes les routes répondent en JSON, y compris les erreurs (404 pour une
route inconnue sous `/api`). Les routes marquées « session » exigent le cookie
posé par `login` ou `signup`.

| Méthode et route | Session | Réponse |
| --- | --- | --- |
| `POST /api/v1/auth/signup` | | `{ user: { email, firstName, lastName } }` + cookie |
| `POST /api/v1/auth/login` | | `{ user }` + cookie ; `401 INVALID_CREDENTIALS` |
| `GET /api/v1/auth/me` | oui | `{ user }` ; `401` sans session |
| `POST /api/v1/auth/logout` | | `204`, cookie effacé |
| `DELETE /api/v1/auth/me` | oui | body `{ password }` ; `204`, compte et activités supprimés |
| `POST /api/v1/activities` | oui | `{ ok: "ok", activityId }` |
| `GET /api/v1/activities/mine?page=1&pageSize=10` | oui | `{ activities: [...], page, pageSize, total }` ; activités de l'utilisateur seulement (50 par page au plus) |
| `GET /api/v1/activities/:id` | oui | `{ activity: { id, spot, dateBegin, dateEnd, nb..., products, detectedProducts, detectedOther } }` ; `404` si l'activité est à un autre utilisateur |
| `PUT /api/v1/activities/:id` | oui | même corps que `POST` ; `200 { ok, activityId }` ou `404` |
| `DELETE /api/v1/activities/:id` | oui | `204` ou `404` |
| `GET /api/v1/activities/export` | oui | CSV (`;`, UTF-8 avec BOM), sans données personnelles |
| `GET /api/v1/stats/sessions-by-month` | | `{ records: [{ month: "2020-03", count }] }` |
| `GET /api/v1/stats/products-by-spot` | | `{ records: [{ spotId, spot, product, category, count }] }` |
| `GET /api/v1/stats/products-by-user` | | `{ records: [{ userId, user, product, category, count }] }` (`user` = « Prénom N. ») |
| `GET /api/v1/stats/attendance-by-spot` | | `{ records: [{ spotId, spot, sessions, bathers, fishingBoats, pleasureBoats, sailBoats }] }` |
| `GET /api/v1/stats/pollution-comments` | | `{ comments: [{ spotId, spot, date, comment }] }` : précisions « Autre » publiées par la modération seulement, sans auteur, 50 au plus |
| `GET /api/v1/site-info` | | `{ legal: { publisherName, director, contactEmail, hostName, hostAddress, hostPhone } }` (`null` si non renseigné) |
| `GET /api/v1/stats/activities` | | obsolète, gardée pour compatibilité (noms en « Prénom N. ») |
| `GET /api/v1/spots` | | `{ spots: [{ id, name, address, slug }] }` |
| `GET /api/v1/products` | | `{ products: [{ id, name, category }] }` (`utilise` ou `detecte`) |
| `GET /api/v1/health` | | `200 { status: "ok", database: "ok" }` ou `503 { status: "degraded", database: "error" }` |
| `GET /api/v1/status` | | `{ status: "online" }` |

Les routes `/stats/*` acceptent les filtres `?spotId=3&from=2023-06-01&to=2023-06-30`
(dates incluses, `400 INVALID_FIELD` si un filtre est invalide). Ce sont des
signalements de la communauté, pas des mesures officielles.

**Erreurs :**

- `400 { code: "INVALID_FIELD", error, fields: [{ field, message }] }` ;
- `400 INVALID_BODY`, `400 INVALID_JSON` ;
- `401 UNAUTHORIZED_CONNECTION` ;
- `403 FORBIDDEN_ORIGIN` ;
- `413 PAYLOAD_TOO_LARGE` ;
- `429 TOO_MANY_REQUESTS` ;
- `500 { error: "Erreur serveur" }`, sans détail technique.

**Inscription** :

- `userFirstName` et `userLastName` font au plus 32 caractères ;
- `userEmail` doit être une adresse valide d'au plus 128 caractères ;
- `userPassword` fait de 8 caractères à 72 octets, et `userPasswordConf` doit être identique ;
- `consent: true` est obligatoire (acceptation de la politique de confidentialité).

**Activité** (exemple) :

```json
{
  "dateBegin": "202306011000",
  "dateEnd": "202306011200",
  "spotName": "La Marsa",
  "spotAdress": "Plage de La Marsa, Tunis",
  "nbBathers": 4,
  "nbFishingBoat": 1,
  "nbPleasureBoat": 0,
  "nbSailBoat": 2,
  "products": ["Crème solaire"],
  "detectedProducts": ["Cigarette", "Autre"],
  "detectedOther": "Filet de pêche"
}
```

- Les dates sont au format `AAAAMMJJHHmm`, et la fin doit être après le début.
- Les compteurs sont des entiers de 0 à 100 000.
- `products` et `detectedProducts` doivent être des noms existants de la bonne catégorie.
- Le spot est retrouvé par son nom normalisé : « la marsa » réutilise « La Marsa ».

## Changements d'API

### Version 2.0.0 (refonte) : changements incompatibles

| Avant (1.x) | Maintenant (2.0) |
| --- | --- |
| `POST /user/signup` | `POST /api/v1/auth/signup` (l'ancien chemin redirige en **308**, méthode et corps conservés) |
| `POST /user/login` | `POST /api/v1/auth/login` (308) |
| `POST /activity/add` | `POST /api/v1/activities` (308) |
| `GET /api/v1/export/activities.csv` | `GET /api/v1/activities/export` (301) |
| `login` et `signup` renvoient `{ token }` | Renvoient `{ user }` ; le token est dans le cookie HttpOnly `sc_session` |
| En-tête `Authorization: Bearer <token>` | **Plus accepté** : cookie de session uniquement (un client hors navigateur réutilise le cookie reçu au login) |
| `userAge` obligatoire à l'inscription | Supprimé (ignoré s'il est envoyé) ; colonne `us_age` supprimée par `npm run migrate` |
| Pas de consentement | `consent: true` obligatoire à l'inscription |
| `GET /api/v1/stats/activities` : noms complets | « Prénom N. » (route obsolète) |
| Pages HTML servies par Express (`/`, `/activite`, `/donnees`…) | Frontend React : en production, toute URL hors `/api` renvoie `index.html` ; `/donnees` redirige vers `/statistiques` |
| `/vendor/chart.js` | Supprimé (Chart.js est dans le bundle) |

Les redirections portent l'en-tête `Deprecation: true` ; leur liste est dans
`routes/legacy.router.js`.

Nouvelles routes : `GET /api/v1/auth/me`, `POST /api/v1/auth/logout`,
`DELETE /api/v1/auth/me`, `GET /api/v1/health`.

### Version 1.1.0 (sécurisation)

- **Validation** : un champ manquant ou mal typé renvoie `400 INVALID_FIELD`
  au lieu de faire planter le serveur. Le corps de requête est limité à 100 Ko.
- **Erreurs SQL** : elles ne sont plus renvoyées au client
  (`500 { error: "Erreur serveur" }`).
- **Connexion** :
  - `USER_NOT_FOUND` et `INVALID_PASSWORD` sont fusionnés en
    `INVALID_CREDENTIALS` ;
  - les tokens expirent ;
  - les mots de passe sont hachés avec bcrypt ;
  - le nombre de tentatives est limité (`429`).
- **Ajout d'activité** :
  - l'authentification est obligatoire ;
  - l'email est pris dans la session, jamais dans le body ;
  - les produits doivent exister dans la base ;
  - les pollutions observées sont ajoutées.
- **Nouvelles routes** : spots, produits, statistiques et export CSV.
- **Schéma** : `Product.pr_category`, table `DetectedProduct`, `Spot.sp_slug`.

## Sécurité

- **Requêtes SQL paramétrées** partout ; pool `mysql2` avec
  `multipleStatements: false`.
- **Mots de passe** : bcrypt (coût 12), et temps de réponse identique que le
  compte existe ou non.
- **Session** : JWT HS256 avec expiration, dans un cookie HttpOnly
  `SameSite=Strict`, plus une vérification de l'en-tête `Origin`.
- **CSP stricte** (helmet) :
  - `script-src 'self'` et `style-src 'self'`, sans `unsafe-inline` ni
    `unsafe-eval`, et aucun domaine externe ;
  - `frame-ancestors 'none'`, `object-src 'none'`.
  Le build Vite ne contient aucun script inline (vérifié dans Chrome :
  aucune violation de CSP).
- Rate limit sur l'authentification, CORS limité à `CORS_ORIGIN`, en-tête
  `X-Powered-By` retiré.
- **`npm audit`** (décembre 2026) : 0 vulnérabilité, que ce soit pour le
  serveur, le frontend ou les dépendances de développement.
- **Secrets** : `.env` est ignoré par git. L'historique ne contient que des
  valeurs d'exemple (`PASSWORD_HERE`) et la clé des tests.

## Limites connues

- **Pages juridiques** : textes génériques à faire relire par une personne
  compétente ; l'éditeur, l'hébergeur et le contact viennent des variables
  `LEGAL_*`.
- **Dates des sessions** : une session ne peut pas être dans le futur
  (heure de Tunis, tolérance de 10 minutes). Une session qui s'étend sur
  plusieurs jours ne peut pas être modifiée depuis le formulaire.
- **Commentaires de pollution** : ils restent en attente tant que la
  modération (administration, à venir) ne les a pas publiés ; la page
  Statistiques n'en affiche donc aucun pour l'instant.
- **Rate limit en mémoire** : il est remis à zéro au redémarrage et n'est pas
  partagé entre plusieurs instances du serveur.
- **Comptes** :
  - pas de vérification de l'adresse mail ;
  - pas de réinitialisation du mot de passe ;
  - pas de modification du profil.
- **Données** :
  - les spots ne sont jamais supprimés (ils sont partagés, y compris après la
    suppression d'un compte) ;
  - les doublons signalés par `npm run migrate` sont à fusionner à la main.
- **Qualité de l'eau** : SurfClean Tunisia repose sur les déclarations des
  utilisateurs et des données de démonstration, et ne fournit pas de mesures
  officielles de la qualité des eaux.
- **Base mal encodée** : une base importée sans
  `--default-character-set=utf8mb4` affiche des noms mal encodés
  (« Cr├¿me solaire »). Il faut corriger les données ou réimporter la base.
- **Partage** : `og:image` utilise une URL relative ; certains réseaux
  sociaux exigent une URL absolue, à adapter au domaine de production.
- **Statistiques** : elles sont publiques et calculées à chaque requête
  (pas de cache ni de pagination).
- **Mascotte** :
  - le personnage et le nom « Charlot » évoquent le vagabond de Charlie
    Chaplin : les droits sont à vérifier avant une mise en ligne publique
    (le nom est une seule clé de traduction, `mascot.name`) ;
  - la figurine flotte au-dessus du contenu : elle peut masquer un élément
    en bas de l'écran (elle se masque depuis ses réglages) ;
  - les textes arabes sont à faire relire.
