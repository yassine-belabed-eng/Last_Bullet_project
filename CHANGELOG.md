# Changelog

Les changements notables de SurfClean. Le détail des changements d'API est
dans le [README](README.md#changements-dapi).

## [Non publié] - SurfClean Tunisia

### Ajouts

- **Vérificateur IA « Info ou intox ? »** : page `/verificateur` (FR/AR),
  analyse d'une affirmation par Claude côté serveur, recherche de sources
  en direct facultative (`FACTCHECK_WEB_SEARCH`), score pondéré explicable
  (30/25/20/15/10) et verdicts calculés par le serveur, preuves sourcées,
  interprétation de l'IA et éléments non vérifiés séparés, historique
  personnel supprimable (table `FactCheck`, `npm run migrate`), routes
  `/api/v1/factcheck/*`. Voir [docs/VERIFICATEUR_IA.md](docs/VERIFICATEUR_IA.md).
- **Jeu Bug dans la Matrice** sous `/bug-matrice/` (application séparée) :
  carte d'accueil et lien de navigation (FR/AR), authentification unique
  via `POST /api/v1/integrations/bug-matrice/token` (jeton de 60 s à usage
  unique, clé dédiée `BDM_SSO_SECRET`), déconnexion commune, proxy Vite et
  configuration Nginx (`deploy/nginx/`). Voir
  [docs/INTEGRATION_BUG_MATRICE.md](docs/INTEGRATION_BUG_MATRICE.md).
- `HOST` : adresse d'écoute du serveur (`127.0.0.1` derrière le proxy).

- **Mascotte Charlot** (FR/AR) : figurine 3D en three.js chargée à la
  demande, messages liés aux actions réelles (sessions, compte, jalons),
  réglages enregistrés dans le navigateur, mode discret par défaut. Voir
  [Mascotte](README.md#mascotte).
- Interface bilingue français / arabe (RTL) et données de démonstration
  tunisiennes.
- **Mes activités** : `/mes-activites` (liste paginée, modification,
  suppression confirmée) ; routes `GET /api/v1/activities/mine` et
  `GET`, `PUT`, `DELETE /api/v1/activities/:id`, réservées à l'auteur
  (`404` sinon).
- **Statistiques** : fréquentation par plage (baigneurs, bateaux),
  précisions sur les pollutions (publiées par la modération), filtres par
  plage et par période sur toutes les statistiques.
- `GET /api/v1/site-info` : informations légales issues des variables
  `LEGAL_*`.

### Modifications

- Sessions dans le futur refusées (client et serveur).
- Formulaire d'activité : envoi impossible tant que les produits ne sont
  pas chargés.
- Pages juridiques : plus de texte entre crochets ; « non renseigné » si
  une information manque.
- `TRUST_PROXY` configurable (désactivé par défaut, `true` refusé).
- Export CSV : les commentaires non publiés n'y figurent plus.

### Migration

- `npm run migrate` ajoute `DetectedProduct.dp_comment_status` ; les
  commentaires existants restent en attente.

## [2.0.0] - 2026-12-03 : refonte React

### Changements incompatibles

- **API sous `/api/v1`** : les anciens chemins `/user/*` et `/activity/add`
  redirigent en 308, et `/api/v1/export/activities.csv` en 301.
- **Session** : un cookie HttpOnly `sc_session` remplace le token renvoyé dans
  le JSON. L'en-tête `Authorization: Bearer` n'est plus accepté.
- **Âge** : il n'est plus collecté. `npm run migrate` supprime la colonne
  `User.us_age` et les âges déjà enregistrés.
- **Consentement** : `consent: true` est obligatoire à l'inscription.
- **Pages HTML** : celles du dossier `public/` sont remplacées par le
  frontend React.

### Ajouts

- **Frontend React** (Vite, TypeScript, React Router, react-bootstrap,
  Chart.js) :
  - pages Accueil (avec une présentation de Surfrider), Connexion,
    Inscription, Mon activité, Statistiques, Mon compte, Mentions légales,
    Confidentialité et 404 ;
  - pages chargées à la demande ;
  - formulaire d'activité validé côté client ;
  - suggestions de spots ;
  - graphiques avec vue tableau ;
  - notifications.
- **Routes** : `GET /api/v1/auth/me`, `POST /api/v1/auth/logout`,
  `DELETE /api/v1/auth/me` (suppression du compte et de ses activités) et
  `GET /api/v1/health`.
- **Design** : Bootstrap 5, palette bleu, vert et sable en variables CSS,
  favicon, Open Graph, images WebP. Le site est accessible (labels, focus
  visible, contrastes AA) et sans défilement horizontal de 375 à 1280 px.
- **Qualité** :
  - ESLint et Prettier (`npm run lint`, `npm run format`) ;
  - tests du frontend (Vitest, React Testing Library) ;
  - `npm run dev` lance le serveur et le frontend ;
  - `npm run build` construit le frontend puis vérifie le démarrage en
    production.
- **Documentation** : Mentions légales et politique de confidentialité
  (textes génériques à faire relire).

### Modifications

- Pool `mysql2/promise` à la place du module `mysql`, et transactions sans
  `throw` dans des callbacks.
- CSP stricte : ni `unsafe-inline`, ni `unsafe-eval`, ni CDN, ni iframe. Les
  iframes Toucan Toco sont retirées.
- `/api/v1/stats/activities` affiche les noms en « Prénom N. » ; la route est
  marquée obsolète.
- Le serveur ne s'arrête plus quand la base est injoignable :
  `/api/v1/health` répond 503.
- Les erreurs sous `/api` sont toujours en JSON, y compris le 404.

### Suppressions

- Le jeu inspiré d'Among Us, ses musiques et ses images (environ 8 Mo).
- Les pages HTML statiques, jQuery et les CDN.

## [1.1.0] - 2026-12 : sécurité et fonctionnalités

### Sécurité

- Requêtes SQL paramétrées et `multipleStatements` désactivé.
- Mots de passe hachés avec bcrypt (`npm run migrate:passwords` pour les
  bases existantes).
- Validation des entrées, erreurs sans détail technique et corps de requête
  limité.
- Tokens JWT avec expiration ; refus de démarrer sans `PRIVATE_TOKEN_KEY`.
- Ajout d'activité réservé aux utilisateurs connectés, au nom du token.
- Helmet (CSP), CORS limité, rate limit sur la connexion et l'inscription.
- Réponse de connexion identique que le compte existe ou non.

### Ajouts

- Pollutions détectées, séparées des produits utilisés.
- Spots sans doublon de nom (slug).
- Statistiques par spot, par utilisateur et par mois, avec graphiques
  Chart.js.
- Export CSV des activités, sans données personnelles.
- Tests automatisés (`node:test` et Supertest).
- Migrations (`npm run migrate`).

## [1.0.0] - 2020-12 : Nuit de l'Info

Version d'origine, réalisée en une nuit par l'équipe BigEight :

- inscription et connexion ;
- formulaire d'activité (non fonctionnel) ;
- statistiques via des iframes Toucan Toco ;
- jeu inspiré d'Among Us.
