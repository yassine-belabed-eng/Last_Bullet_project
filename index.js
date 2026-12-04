// Point d'entrée : charge la configuration puis démarre le serveur.
import "dotenv/config";
import app from "./app.js";
import db from "./database/database.js";
import { checkConfig, isProduction, missingLegalInfo } from "./config.js";

const problems = checkConfig();
if (problems.length) {
  console.error("Configuration invalide, démarrage annulé :");
  problems.forEach((p) => console.error(` - ${p}`));
  console.error("Voir .env.example et la section Installation du README.");
  process.exit(1);
}

const missingLegal = missingLegalInfo();
if (isProduction() && missingLegal.length) {
  console.warn(
    `Informations légales non renseignées : ${missingLegal.join(", ")} (voir .env.example).`,
  );
}

const PORT = process.env.PORT || 12000;
// HOST : adresse d'écoute. En production derrière le reverse proxy,
// HOST=127.0.0.1 évite d'exposer le port interne (voir deploy/nginx).
const HOST = process.env.HOST || undefined;
app.listen(PORT, HOST, function () {
  // Ne pas modifier le numéro du port !
  console.info(`C'est parti ! En attente de connexion sur le port ${PORT}...`);
  console.info(`Se connecter à l'application en local : http://localhost:${PORT}`);
});

// Base injoignable : le serveur reste démarré (GET /api/v1/health répond
// 503) et les requêtes qui en ont besoin renvoient 500.
db.ping()
  .then(() => console.log("Base de données connectée."))
  .catch((err) => {
    console.error("Base de données injoignable :", err.code || err.message);
  });
