# SurfClean, par l'équipe BigEight

![surfCleanLogo](public/images/surfCleanLogo.png)

## SurfClean, l'application pour les surfeurs qui veulent être propres

Cette application leur permet, depuis un téléphone ou un ordinateur,

- de s'inscrire et de se connecter,
- de se divertir en jouant à un jeu similaire à Among Us, customisé selon leur thème préféré et avec une musique spécialement composée
- de consulter des statistiques sur la qualité de l'eau de leur plage préférée\* ,
- de consulter les produits récupérés par les autres utilisateurs de Surfclean
- (non fonctionnel) d'enregistrer une activité via un formulaire, et de déclarer les produits détectés.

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
mysql -u bigeight -p bigeight < database/bigeight.sql
mysql -u bigeight -p bigeight < database/sample_data.sql   # optionnel
```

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

### Tests

```sh
npm test
```

Les tests n'ont pas besoin de MySQL : la base est simulée.
