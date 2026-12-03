// Point d'entrée : charge la configuration puis démarre le serveur.
import "dotenv/config";
import app from "./app.js";
import db from "./database/database.js";
import { checkConfig } from "./config.js";

const problems = checkConfig();
if (problems.length) {
  console.error("Configuration invalide, démarrage annulé :");
  problems.forEach((p) => console.error(` - ${p}`));
  console.error("Voir .env.example et la section Installation du README.");
  process.exit(1);
}

const PORT = process.env.PORT || 12000;
app.listen(PORT, function () {
  // Ne pas modifier le numéro du port !
  console.info(`C'est parti ! En attente de connexion sur le port ${PORT}...`);
  console.info(
    `Se connecter à l'application en local : http://localhost:${PORT}`
  );
});

db.ping()
  .then(() => console.log("Database connected !"))
  .catch((err) => {
    console.error("Can't connect to the database.", err.code || err.message);
    process.exit(1);
  });
