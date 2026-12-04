// Migration du schéma d'une base existante vers la version actuelle.
//
// Usage : npm run migrate
//
// Idempotent : chaque étape vérifie d'abord si elle a déjà été appliquée.
//  1. Product.pr_category (produit utilisé / pollution détectée)
//  2. pollutions par défaut présentes et classées « detecte »
//  3. table DetectedProduct
//  4. Spot.sp_slug (nom normalisé, unique) : évite « La Marsa » / « la marsa »
//  5. suppression de User.us_age (minimisation des données, v2.0.0)
//  6. DetectedProduct.dp_comment_status : modération des commentaires libres
//     avant publication (les commentaires existants restent « en_attente »)
import "dotenv/config";
import { pathToFileURL } from "node:url";
import db from "./database.js";
import { slugify } from "../utils/slug.js";
import { CATEGORY_DETECTED, DEFAULT_DETECTED_PRODUCTS } from "../utils/products.js";

async function columnExists(database, table, column) {
  const rows = await database.query(
    `SELECT COUNT(*) AS n FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [table, column],
  );
  return rows[0].n > 0;
}

async function tableExists(database, table) {
  const rows = await database.query(
    `SELECT COUNT(*) AS n FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
    [table],
  );
  return rows[0].n > 0;
}

async function indexExists(database, table, index) {
  const rows = await database.query(
    `SELECT COUNT(*) AS n FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
    [table, index],
  );
  return rows[0].n > 0;
}

/**
 * Applique les migrations.
 * @return {Promise<string[]>} journal des opérations effectuées
 */
export async function migrate(database = db) {
  const log = [];

  // 1. Catégorie des produits
  if (!(await columnExists(database, "Product", "pr_category"))) {
    await database.query(
      `ALTER TABLE Product ADD COLUMN pr_category
       ENUM('utilise', 'detecte') NOT NULL DEFAULT 'utilise'`,
    );
    log.push("Product.pr_category ajoutée");
  }

  // 2. Pollutions par défaut
  for (const name of DEFAULT_DETECTED_PRODUCTS) {
    const found = await database.query("SELECT pr_id, pr_category FROM Product WHERE pr_name = ?", [
      name,
    ]);
    if (!found.length) {
      await database.query("INSERT INTO Product (pr_name, pr_category) VALUES (?, ?)", [
        name,
        CATEGORY_DETECTED,
      ]);
      log.push(`produit « ${name} » ajouté`);
    } else if (found.some((p) => p.pr_category !== CATEGORY_DETECTED)) {
      await database.query("UPDATE Product SET pr_category = ? WHERE pr_name = ?", [
        CATEGORY_DETECTED,
        name,
      ]);
      log.push(`produit « ${name} » classé en pollution détectée`);
    }
  }

  // 3. Pollutions observées par activité
  if (!(await tableExists(database, "DetectedProduct"))) {
    await database.query(
      `CREATE TABLE DetectedProduct (
         ac_id int(11) NOT NULL,
         pr_id int(11) NOT NULL,
         dp_comment varchar(255),
         PRIMARY KEY (ac_id, pr_id),
         FOREIGN KEY (pr_id) REFERENCES Product (pr_id),
         FOREIGN KEY (ac_id) REFERENCES Activity (ac_id)
       )`,
    );
    log.push("table DetectedProduct créée");
  }

  // 4. Nom normalisé des spots
  if (!(await columnExists(database, "Spot", "sp_slug"))) {
    await database.query("ALTER TABLE Spot ADD COLUMN sp_slug varchar(64)");
    log.push("Spot.sp_slug ajoutée");
  }
  const spots = await database.query("SELECT sp_id, sp_name, sp_slug FROM Spot ORDER BY sp_id");
  const owner = new Map(); // slug -> sp_id du premier spot qui le porte
  for (const spot of spots) {
    const slug = slugify(spot.sp_name) || null;
    if (slug && owner.has(slug)) {
      // Doublon existant : on ne fusionne pas automatiquement les données
      if (spot.sp_slug !== null) {
        await database.query("UPDATE Spot SET sp_slug = NULL WHERE sp_id = ?", [spot.sp_id]);
      }
      log.push(
        `ATTENTION : le spot n°${spot.sp_id} « ${spot.sp_name} » est un doublon du spot n°${owner.get(slug)} ; à fusionner manuellement`,
      );
      continue;
    }
    if (slug) owner.set(slug, spot.sp_id);
    if (spot.sp_slug !== slug) {
      await database.query("UPDATE Spot SET sp_slug = ? WHERE sp_id = ?", [slug, spot.sp_id]);
      log.push(`spot n°${spot.sp_id} : slug « ${slug} »`);
    }
  }
  if (!(await indexExists(database, "Spot", "sp_slug"))) {
    await database.query("ALTER TABLE Spot ADD UNIQUE INDEX sp_slug (sp_slug)");
    log.push("index unique Spot.sp_slug créé");
  }

  // 5. L'âge n'est plus collecté : la colonne et les valeurs sont supprimées
  if (await columnExists(database, "User", "us_age")) {
    await database.query("ALTER TABLE User DROP COLUMN us_age");
    log.push("User.us_age supprimée (âges effacés)");
  }

  // 6. Statut de modération des commentaires : aucun commentaire existant
  // n'est publié sans relecture
  if (!(await columnExists(database, "DetectedProduct", "dp_comment_status"))) {
    await database.query(
      `ALTER TABLE DetectedProduct ADD COLUMN dp_comment_status
       ENUM('en_attente', 'publie', 'rejete') NOT NULL DEFAULT 'en_attente'`,
    );
    log.push("DetectedProduct.dp_comment_status ajoutée (commentaires existants en attente)");
  }

  // Additive account roles and supporting tables. Existing users retain the
  // ordinary role; no existing activity or observation is rewritten.
  if (!(await columnExists(database, "User", "us_role"))) {
    await database.query(
      "ALTER TABLE User ADD COLUMN us_role ENUM('user', 'admin') NOT NULL DEFAULT 'user'",
    );
    log.push("User.us_role added (existing accounts remain users)");
  }
  if (!(await tableExists(database, "UserAchievement"))) {
    await database.query(
      `CREATE TABLE UserAchievement (
         us_email varchar(128) NOT NULL,
         ua_key varchar(48) NOT NULL,
         ua_progress int(11) NOT NULL DEFAULT 0,
         ua_target int(11) NOT NULL,
         ua_unlocked_at datetime DEFAULT NULL,
         ua_updated_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
         PRIMARY KEY (us_email, ua_key),
         FOREIGN KEY (us_email) REFERENCES User (us_email) ON DELETE CASCADE
       )`,
    );
    log.push("UserAchievement table created");
  }
  if (!(await tableExists(database, "AdminAudit"))) {
    await database.query(
      `CREATE TABLE AdminAudit (
         aa_id bigint NOT NULL AUTO_INCREMENT PRIMARY KEY,
         aa_admin_email varchar(128) NOT NULL,
         aa_action varchar(48) NOT NULL,
         aa_target varchar(255) NOT NULL,
         aa_details varchar(255) NOT NULL,
         aa_created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
         INDEX aa_created_at (aa_created_at)
       )`,
    );
    log.push("AdminAudit table created");
  }

  if (!(await tableExists(database, "FactCheck"))) {
    await database.query(
      `CREATE TABLE FactCheck (
         fc_id bigint NOT NULL AUTO_INCREMENT PRIMARY KEY,
         us_email varchar(128) NOT NULL,
         fc_claim varchar(2000) NOT NULL,
         fc_lang char(2) NOT NULL,
         fc_score tinyint unsigned NOT NULL,
         fc_verdict ENUM('fiable', 'trompeuse', 'a_verifier') NOT NULL,
         fc_result json NOT NULL,
         fc_model varchar(64) NOT NULL,
         fc_web_search tinyint(1) NOT NULL DEFAULT 0,
         fc_created_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
         INDEX fc_user_date (us_email, fc_created_at),
         FOREIGN KEY (us_email) REFERENCES User (us_email) ON DELETE CASCADE
       )`,
    );
    log.push("FactCheck table created (vérificateur IA)");
  }

  return log;
}

// Exécution directe uniquement (pas lors d'un import depuis les tests)
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  migrate()
    .then((log) => {
      if (!log.length) console.log("Base déjà à jour.");
      log.forEach((line) => console.log(" - " + line));
    })
    .catch((err) => {
      console.error("Échec de la migration :", err.code || err.message);
      process.exitCode = 1;
    })
    .finally(() => db.end());
}
