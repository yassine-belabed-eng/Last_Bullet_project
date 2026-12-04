# Intégration de « Bug dans la Matrice » dans SurfClean Tunisia

Un domaine, deux applications indépendantes, un reverse proxy.

| Chemin public | Service | Processus | Données |
| --- | --- | --- | --- |
| `/` | Frontend SurfClean (React, build servi par Express) | `127.0.0.1:12000` | MySQL |
| `/api/v1/*` | API SurfClean | `127.0.0.1:12000` | MySQL |
| `/bug-matrice/` | Pages du jeu (HTML/CSS/JS) | `127.0.0.1:3000` | SQLite |
| `/bug-matrice/api/*` | API du jeu | `127.0.0.1:3000` | SQLite |

- Les deux serveurs Node tournent dans des processus séparés. Le jeu n'est
  pas monté dans l'Express de SurfClean, et aucune iframe n'est utilisée.
- Chaque application garde sa propre CSP. Celle de SurfClean n'a pas changé
  (un test le vérifie).
- Le jeu est un dépôt séparé (`projet nuit de linfo`). Il est servi sous son
  préfixe : le proxy ne doit **jamais** retirer `/bug-matrice`.

## Authentification unique (SSO)

Seul SurfClean a une page de connexion. Le jeu n'a plus de connexion,
d'inscription, ni de compte administrateur local.

```
Navigateur sur /bug-matrice/...
 1. GET  /bug-matrice/api/auth/me                  -> 401 (pas de session de jeu)
 2. POST /api/v1/integrations/bug-matrice/token    (cookie sc_session, chemin /api)
       SurfClean : vérifie sc_session, relit le compte en base, signe un jeton
       -> 401 : le navigateur va sur /connexion?retour=/bug-matrice/... puis revient
 3. POST /bug-matrice/api/auth/sso { token }
       Jeu : vérifie le jeton, le marque utilisé (jti), trouve ou crée le
       participant, régénère la session -> cookie bdm_session (chemin /bug-matrice)
 4. Nouvel essai de la requête du 1.
```

**Jeton d'intégration** (`controllers/integrations.js`) :

- JWT HS256 signé avec `BDM_SSO_SECRET`, une clé dédiée. `PRIVATE_TOKEN_KEY`
  n'est jamais partagée, et le JWT de session SurfClean n'est jamais
  renvoyé au navigateur.
- Revendications :
  - `iss=surfclean-tunisia`, `aud=bug-dans-la-matrice`
  - `sub` = email du compte. C'est la clé primaire de `User`, et elle n'est
    pas modifiable.
  - `name` = prénom
  - `role` = `user` ou `admin`, relu en base
  - `jti` unique
  - `exp` = 60 s
  - `sc_exp` = fin de la session SurfClean
- Requête `POST` uniquement, derrière `auth` et `checkOrigin`, limitée à
  30 par minute et par IP, réponse en `Cache-Control: no-store`.
- Si `BDM_SSO_SECRET` est absente, l'intégration est désactivée (503).

**Échange** (`server/sso.js` du jeu) :

- Vérifications : algorithme HS256 uniquement, signature, émetteur,
  audience, expiration, âge maximum de 90 s, forme de chaque revendication.
- Usage unique : `jti` est stocké dans `sso_used_tokens`, et un rejeu reçoit
  401.
- L'identité vient uniquement du jeton signé. Un email ou un rôle envoyé par
  le navigateur est ignoré.
- Le participant est rattaché par `participants.surfclean_sub`, donc pas de
  doublon. Les comptes du jeu créés avant l'intégration ne sont **jamais**
  rattachés automatiquement, parce qu'aucune des deux applications ne vérifie
  les emails. Leurs scores restent en base et au classement.
- `session.regenerate()` est appelé pour empêcher la fixation de session.

**Retour après connexion** : `client/src/utils/returnPath.ts` refuse tout ce
qui n'est pas un chemin interne (`//hôte`, `/\hôte`, schémas, caractères de
contrôle). Pour `/bug-matrice/...`, la page de connexion fait un chargement
complet (`location.assign`) au lieu d'une navigation React Router.

## Sessions, expiration et déconnexion

| Cookie | Application | Chemin | Durée | Drapeaux |
| --- | --- | --- | --- | --- |
| `sc_session` | SurfClean (JWT) | `/api` | `JWT_EXPIRES_IN` (2 h) | HttpOnly, SameSite=Strict, Secure en production |
| `bdm_session` | Jeu (express-session, stockée en SQLite) | `/bug-matrice` | 15 min, et jamais au-delà de `sc_exp` | HttpOnly, SameSite=Strict, Secure en production |

- **Expiration** : après 15 minutes, le jeu détruit sa session et répond
  401 (`SESSION_EXPIRED`). Le navigateur redemande alors un jeton, en
  silence. SurfClean revérifie à cette occasion que le compte existe encore
  et quel est son rôle.
- **Déconnexion SurfClean** : `POST /api/v1/auth/logout` supprime aussi
  `bdm_session`, car les deux applications sont sur le même domaine.
  La requête suivante du jeu reçoit 401, et la demande de jeton reçoit aussi
  401 puisque `sc_session` a disparu, ce qui renvoie vers `/connexion`.
  La suppression de compte fait la même chose.
- **Bouton « Déconnexion » du jeu** : détruit la session du jeu, déconnecte
  SurfClean, puis renvoie vers `/`.
- **Limite connue** : SurfClean n'a pas de révocation côté serveur ; un JWT
  reste valide jusqu'à son `exp`. Un cookie `sc_session` copié avant la
  déconnexion reste donc utilisable jusqu'à 2 h. Un `bdm_session` copié l'est
  au plus 15 minutes. Ajouter une révocation (par exemple un
  `token_version` en base) changerait le modèle d'authentification de
  SurfClean ; ce n'est pas fait ici.

## Administration du jeu

- `/bug-matrice/admin.html` est réservée au rôle `admin` de SurfClean.
- Le serveur du jeu vérifie `session.isAdmin`, qui ne vient que du jeton
  signé : le rôle est lu en base par SurfClean à chaque émission.
- Un joueur sans ce rôle reçoit 403 sur toutes les routes `/api/admin/*`.
- La connexion administrateur locale (`admin` / `Matrix2025!`) est supprimée.
  La table `admins` est conservée mais n'est plus utilisée.
- Pour donner le rôle à quelqu'un : page Admin de SurfClean
  (`PATCH /api/v1/admin/users/role`). Le changement est pris en compte au
  plus tard au renouvellement de la session du jeu (15 minutes).

## Démarrage en développement

Prérequis : Node 24, MySQL (service `MySQL80`), base SurfClean installée
(voir le README).

1. Générer une clé partagée et la mettre dans **les deux** `.env` :
   ```sh
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```
   - SurfClean `.env` : `BDM_SSO_SECRET=<clé>`
   - Jeu `.env` (voir son `.env.example`) :
     - `BDM_SSO_SECRET=<clé>`
     - `SESSION_SECRET=<autre clé>`
     - `DB_PATH=C:/bug-matrice-data/matrix.db` (chemin absolu, hors du dépôt)
     - `CORS_ORIGIN=http://localhost:5173`
     - `TRUST_PROXY=loopback`
2. Lancer les deux applications, chacune dans son terminal :
   ```sh
   # Jeu (port 3000)
   cd "projet nuit de linfo" && npm install && npm start
   # SurfClean (API 12000 + Vite 5173)
   cd ndi-2020-bigeight && npm install && npm run dev
   ```
3. Ouvrir <http://localhost:5173/> : la carte « Bug dans la Matrice » mène à
   <http://localhost:5173/bug-matrice/>. Vite relaie `/api` vers 12000 et
   `/bug-matrice` vers 3000, en gardant le préfixe et l'en-tête `Host`.

Variables Vite facultatives : `API_TARGET` (par défaut
`http://localhost:12000`) et `GAME_TARGET` (par défaut
`http://localhost:3000`).

Le jeu ouvert directement sur `http://localhost:3000/bug-matrice/` ne trouve
pas SurfClean (autre origine) : en développement, passer par Vite (5173).

## Production

1. Construire SurfClean : `npm ci && npm run build`.
2. Variables d'environnement :

   | Application | Variables |
   | --- | --- |
   | SurfClean | `NODE_ENV=production`, `HOST=127.0.0.1`, `PORT=12000`, `TRUST_PROXY=loopback`, `CORS_ORIGIN=https://<domaine>`, `PRIVATE_TOKEN_KEY`, `BDM_SSO_SECRET`, `DB_*`, `LEGAL_*` |
   | Jeu | `NODE_ENV=production`, `HOST=127.0.0.1`, `PORT=3000`, `BASE_PATH=/bug-matrice`, `TRUST_PROXY=loopback`, `DB_PATH=/var/lib/bug-matrice/matrix.db`, `SESSION_SECRET`, `BDM_SSO_SECRET` (identique à celle de SurfClean) |

3. Lancer `node index.js` (SurfClean) et `node server/server.js` (jeu) sous
   un superviseur (systemd, pm2…).
4. Nginx : copier `deploy/nginx/surfclean.conf` dans `sites-enabled/` et
   `deploy/nginx/surfclean-locations.conf` dans `/etc/nginx/snippets/`.
   Adapter `server_name` et les certificats. Seuls les ports 80 et 443 sont
   ouverts au public.

Le jeu refuse de démarrer en production si l'un de ces points manque :

- `DB_PATH` absente, relative, ou dont le dossier n'existe pas
- `SESSION_SECRET` absente, trop courte, ou égale à la valeur d'exemple
- `BDM_SSO_SECRET` absente
- `TRUST_PROXY` absente, ou égale à `true` ou `*`

SurfClean refuse de démarrer si `BDM_SSO_SECRET` est trop courte ou égale à
`PRIVATE_TOKEN_KEY`.

### Proxy et IP réelle

- Nginx **remplace** `X-Forwarded-For` par `$remote_addr`, donc un client ne
  peut pas injecter d'adresse.
- Les deux applications ne font confiance qu'à `loopback`, ce qui leur donne
  l'IP réelle du client (`req.ip`) pour les limites de débit : chaque client
  a son propre compteur au lieu de tous partager celui du proxy.

### Persistance SQLite et sauvegarde

- `DB_PATH` doit se trouver sur un volume persistant hors du dépôt. Le dossier
  doit appartenir à l'utilisateur du service (droits `700`).
- Le mode WAL crée `matrix.db-wal` et `matrix.db-shm` : ces trois fichiers
  vont ensemble.
- Sauvegarde à chaud (cohérente, WAL compris) :
  `sqlite3 /var/lib/bug-matrice/matrix.db ".backup '/sauvegardes/matrix-$(date +%F).db'"`,
  ou bien `db.backup()` de better-sqlite3.
- Les sessions du jeu (table `sessions`) et les jetons utilisés
  (`sso_used_tokens`) sont dans la même base ; les lignes expirées sont
  purgées automatiquement.

### Migrations

Toutes sont idempotentes et appliquées au démarrage du jeu
(`server/database.js`). Aucune donnée n'est modifiée ou supprimée.

- Colonne `participants.surfclean_sub TEXT` et index unique partiel.
- Tables `sessions(sid, sess, expires)` et `sso_used_tokens(jti, exp)`.

Aucune migration côté MySQL.

## Décisions de sécurité

- Pas de jeton dans les URL (historique, journaux, en-tête Referer) :
  l'échange se fait par `POST` sur la même origine.
- Pas d'en-tête d'identité ajouté par le proxy : chaque application garde
  ses cookies et vérifie elle-même ce qu'elle reçoit.
- CSRF : les cookies sont `SameSite=Strict` et chaque API vérifie l'en-tête
  `Origin` sur les requêtes modifiantes. Le CORS du jeu est fermé par défaut.
- CSP du jeu, dédiée et stricte : `script-src 'self'`, `style-src 'self'`,
  aucun CDN. Prism est hébergé localement (1.30.0, correctif
  GHSA-x7hr-w5r2-h6wg). Le jeu n'a aucun script, gestionnaire d'événement
  ou style inline, ce que vérifie un test.
- Erreurs : réponses génériques, sans pile d'appels ni message SQL.

## Limites connues

- Pas de révocation serveur des sessions SurfClean (voir plus haut).
- Les anciens comptes locaux du jeu ne peuvent plus se connecter. Leurs
  scores restent au classement.
- Si un ancien compte local du jeu a déjà l'email d'un utilisateur
  SurfClean, le nouveau participant reçoit une adresse interne
  `sso+…@invalid` (la colonne est `UNIQUE`). Il est rattaché par
  `surfclean_sub`, ce qui ne pose pas de problème.
- Les limites de débit sont en mémoire, par processus (une seule instance de
  chaque service).
- `npm audit` (jeu) signale `minimatch`, qui n'est utilisé que par `nodemon`
  (outil de développement, absent en production).

## Résultats des tests

Voir [INTEGRATION_REPORT.md](INTEGRATION_REPORT.md).
