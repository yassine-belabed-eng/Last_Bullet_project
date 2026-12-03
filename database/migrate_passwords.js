// Migration : hache avec bcrypt les mots de passe encore stockés en clair.
//
// Usage : npm run migrate:passwords
//
// Le script est idempotent : les valeurs qui sont déjà des hachages bcrypt
// sont ignorées, on peut donc le relancer sans risque.
import "dotenv/config";
import { pathToFileURL } from "node:url";
import db from "./database.js";
import { hashPassword, isBcryptHash } from "../utils/password.js";

export async function migratePasswords(database = db) {
  const users = await database.query("SELECT us_email, us_password FROM User");
  let migrated = 0;

  for (const user of users) {
    if (isBcryptHash(user.us_password)) {
      continue;
    }
    const hash = await hashPassword(user.us_password);
    // Condition sur l'ancienne valeur : ne pas écraser un mot de passe
    // modifié entre-temps.
    await database.query("UPDATE User SET us_password = ? WHERE us_email = ? AND us_password = ?", [
      hash,
      user.us_email,
      user.us_password,
    ]);
    migrated++;
  }

  return { total: users.length, migrated };
}

// Exécution directe uniquement (pas lors d'un import depuis les tests)
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  migratePasswords()
    .then(({ total, migrated }) => {
      console.log(`${migrated} mot(s) de passe haché(s) sur ${total} compte(s).`);
    })
    .catch((err) => {
      console.error("Échec de la migration :", err.code || err.message);
      process.exitCode = 1;
    })
    .finally(() => db.end());
}
