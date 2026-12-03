# SurfClean, par l'équipe BigEight

![surfCleanLogo](public/images/surfCleanLogo.png)

## SurfClean, l'application pour les surfeurs qui veulent être propres

Cette application leur permet, depuis un téléphone ou un ordinateur,

- de s'inscrire et de se connecter,
- de se divertir en jouant à un jeu similaire à Among Us, customisé selon leur thème préféré et avec une musique spécialement composée
- de consulter des statistiques sur la qualité de l'eau de leur plage préférée\* ,
- de consulter les produits récupérés par les autres utilisateurs de Surfclean,
  avec des graphiques (produits par spot, par utilisateur, sessions par mois)
- d'enregistrer une activité via un formulaire (spot, horaires, fréquentation,
  produits utilisés) et de déclarer les pollutions observées
- d'exporter les activités au format CSV pour l'association Surfrider.

\* (à Saint-Malo uniquement)

## L'équipe BigEight

Fière de représenter la région bisontine, l'équipe Big Eight est composée d'une bande de joyeux lurons :

- [Nathanaël Houn](https://nathanaelhoun.fr)
- [Cynthia Maillard](https://www.linkedin.com/in/cynthia-maillard/)
- [François Poguet](https://francois.poguet.com)
- Lancelot Vega
- Éléa Jacquin
- Marie-Almina Gindre
- Loïc Grandperrin
- [Jérémy Thiébaud](https://www.linkedin.com/in/j%C3%A9r%C3%A9my-thi%C3%A9baud-60b9281b8/)

## Installation de l'application

### Prérequis

- `node` >= 18 (testé avec Node 24) et `npm`
- un serveur `mysql` >= 5.7 (ou MariaDB)

### 1. Créer l'utilisateur et la base MySQL

Dans un client `mysql` connecté en administrateur (`mysql -u root -p`). Pour générer un mot de passe : `openssl rand -base64 16`.

```sql
CREATE USER 'bigeight'@'localhost' IDENTIFIED BY 'PASSWORD_HERE';
-- si MySQL >= 8.0 (le module node « mysql » ne gère pas caching_sha2_password) :
ALTER USER 'bigeight'@'localhost' IDENTIFIED WITH mysql_native_password BY 'PASSWORD_HERE';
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

> `bigeight.sql` supprime puis recrée les tables : ne pas le relancer sur une base de production.

### 3. Configurer l'application

```sh
cp .env.example .env
```

Puis remplir `.env`, en particulier :

- `DB_PASSWORD` : le mot de passe choisi à l'étape 1 ;
- `PRIVATE_TOKEN_KEY` (**obligatoire**, l'application refuse de démarrer sans) : clé secrète qui signe les tokens de connexion. Générer une valeur avec
  ```sh
  node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
  ```

### 4. Installer et démarrer

```sh
npm install
npm start        # équivalent à « node . »
```

L'application est accessible sur <http://localhost:12000>.

### Mise à jour d'une base existante

Sur une base créée avec une ancienne version du schéma, appliquer les
migrations (catégories de produits, table `DetectedProduct`, nom normalisé
des spots) :

```sh
npm run migrate
```

Le script est idempotent. S'il trouve des spots en double (« Saint-Malo » et
« saint malo »), il les signale sans les fusionner : à corriger à la main.

Les mots de passe sont désormais hachés avec bcrypt. Sur une base créée avant
cette version, les comptes existants ne peuvent plus se connecter tant que
leurs mots de passe n'ont pas été migrés :

```sh
npm run migrate:passwords
```

Le script est idempotent : il ne touche pas aux mots de passe déjà hachés.

### Tests

```sh
npm test
```

Les tests n'ont pas besoin de MySQL : la base est simulée.

## Changements d'API

Changements par rapport à la version d'origine (Nuit de l'Info 2020).

### Sécurité et validation (toutes les routes)

| Avant | Maintenant |
| --- | --- |
| Champ manquant ou mal typé : plantage (500 ou pas de réponse) | `400 { code: "INVALID_FIELD", error, fields: [{ field, message }] }` |
| Body absent / pas un objet JSON | `400 { code: "INVALID_BODY" }`, JSON mal formé : `400 { code: "INVALID_JSON" }` |
| Erreur SQL renvoyée au client (`{ error: <erreur mysql> }`) | `500 { error: "Erreur serveur" }` |
| CORS ouvert à toutes les origines | Origines de `CORS_ORIGIN` uniquement |

### `POST /user/signup`

- Règles : `userFirstName` et `userLastName` ≤ 32 caractères, `userAge`
  entier entre 1 et 120 (nombre ou chaîne), `userEmail` valide ≤ 128,
  `userPassword` de 8 caractères (min.) à 72 octets (max.), `userPasswordConf`
  identique (ce n'était pas vérifié).
- `501 { error: "Can't subscribe" }` devient `500 { error: "Erreur serveur" }`.
- Limitée à `AUTH_RATE_LIMIT` requêtes / 15 min / IP : `429 { code: "TOO_MANY_REQUESTS" }`.

### `POST /user/login`

- `401 { code: "USER_NOT_FOUND" }` et `401 { code: "INVALID_PASSWORD" }` sont
  remplacés par une réponse unique `401 { code: "INVALID_CREDENTIALS" }`
  (ne révèle plus quels emails sont inscrits).
- Le token expire après `JWT_EXPIRES_IN` (2 h par défaut) : se reconnecter
  après expiration.
- Même limitation de débit que `/user/signup`.

### `POST /activity/add`

- **Authentification obligatoire** : en-tête `Authorization: Bearer <token>`,
  sinon `401 { code: "UNAUTHORIZED_CONNECTION" }`.
- `userEmail` dans le body est **ignoré** : l'activité est enregistrée au nom
  de l'utilisateur du token.
- Dates au format `AAAAMMJJHHmm` (12 chiffres), fin après début ; compteurs
  entiers ≥ 0 (nombres ou chaînes de chiffres).
- `products` doit contenir des noms de produits **existants** de la catégorie
  « utilise » : un nom inconnu n'est plus inséré dans `Product` mais renvoie un 400.
- Nouveaux champs optionnels : `detectedProducts` (noms de pollutions :
  `Cigarette`, `Engrais / pesticides`, `Peintures`, `Autre`) et `detectedOther`
  (précision libre pour « Autre », 255 caractères max).
- Le spot est retrouvé par son nom normalisé : « saint malo » réutilise le spot
  « Saint-Malo » au lieu d'en créer un nouveau.
- Réponse : `200 { ok: "ok", activityId }` (ajout de `activityId`).

Exemple :

```json
{
  "dateBegin": "202306011000",
  "dateEnd": "202306011200",
  "spotName": "Saint-Malo",
  "spotAdress": "Plage du Sillon",
  "nbBathers": 4,
  "nbFishingBoat": 1,
  "nbPleasureBoat": 0,
  "nbSailBoat": 2,
  "products": ["Crème solaire"],
  "detectedProducts": ["Cigarette", "Autre"],
  "detectedOther": "Filet de pêche"
}
```

### Nouvelles routes

| Route | Auth | Réponse |
| --- | --- | --- |
| `GET /api/v1/spots` | non | `{ spots: [{ id, name, address, slug }] }` |
| `GET /api/v1/products` | non | `{ products: [{ id, name, category }] }` (`category` : `utilise` ou `detecte`) |
| `GET /api/v1/stats/products-by-spot` | non | `{ records: [{ spotId, spot, product, category, count }] }` |
| `GET /api/v1/stats/products-by-user` | non | `{ records: [{ userId, user, product, category, count }] }` (`user` = « Prénom N. », aucun email) |
| `GET /api/v1/stats/sessions-by-month` | non | `{ records: [{ month: "2020-03", count }] }` |
| `GET /api/v1/export/activities.csv` | **oui** | CSV (`;`, UTF-8 avec BOM), sans données personnelles |

`GET /api/v1/stats/activities` garde son format, mais ses comptes sont
corrigés (les quantités réelles apparaissaient en double à côté de zéros).

### Schéma

- `Product.pr_category` (`utilise` / `detecte`), table `DetectedProduct
  (ac_id, pr_id, dp_comment)`, `Spot.sp_slug` (unique). Voir `npm run migrate`.
