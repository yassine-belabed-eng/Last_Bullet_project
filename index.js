// Point d'entrée : charge la configuration puis démarre le serveur.
import "dotenv/config";
import app from "./app.js";
import db from "./database/database.js";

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
