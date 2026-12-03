import jwt from "jsonwebtoken";
import { jwtConfig } from "../config.js";
import db from "../database/database.js";
import { hashPassword, verifyPassword } from "../utils/password.js";
import { string, email, password, integer } from "../middleware/validate.js";

const User = {};

/** Hachage factice, comparé quand l'email est inconnu. */
const DUMMY_HASH = "$2a$12$rS1H.4FOaHEgN7u1Y2JiROdQJ9KZuv6N8vuwshEx2GcxDIFToSt8y";

/** Règles de validation de l'inscription (limites issues du schéma SQL). */
export const signupSchema = {
  userFirstName: string({ max: 32 }),
  userLastName: string({ max: 32 }),
  userAge: integer({ min: 1, max: 120 }),
  userEmail: email({ max: 128 }),
  userPassword: password({ min: 8 }),
  userPasswordConf: password({ min: 1 }),
};

/** Vérification entre champs de l'inscription. */
export function signupCheck(values) {
  if (values.userPassword !== values.userPasswordConf) {
    return [
      {
        field: "userPasswordConf",
        message: "les mots de passe ne correspondent pas",
      },
    ];
  }
  return [];
}

/** Règles de validation de la connexion. */
export const loginSchema = {
  userEmail: email({ max: 128 }),
  userPassword: password({ min: 1 }),
};

User.signup = async function (req, res) {
  const {
    userFirstName,
    userLastName,
    userAge,
    userEmail,
    userPassword,
  } = req.validated;

  try {
    const found = await db.query(
      "SELECT COUNT(*) AS found FROM User WHERE us_email = ?",
      [userEmail]
    );
    if (found[0]["found"]) {
      res.status(400).json({ code: "EMAIL_ALREADY_USED" });
      return;
    }

    const passwordHash = await hashPassword(userPassword);
    await db.query(
      "INSERT INTO User (us_firstname, us_lastname, us_age, us_email, us_password) VALUES (?, ?, ?, ?, ?)",
      [userFirstName, userLastName, userAge, userEmail, passwordHash]
    );
  } catch (err) {
    console.error("Erreur lors de l'inscription :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
    return;
  }

  // Connexion directe du nouvel utilisateur
  await User.login(req, res);
};

User.login = async function (req, res) {
  const { userEmail, userPassword } = req.validated;

  try {
    const sqlres = await db.query(
      "SELECT us_password FROM User WHERE us_email = ?",
      [userEmail]
    );
    // Même réponse (et même temps de calcul bcrypt) que le compte existe
    // ou non : on ne révèle pas quels emails sont inscrits.
    const storedHash = sqlres && sqlres[0] && sqlres[0]["us_password"];
    const valid = await verifyPassword(userPassword, storedHash || DUMMY_HASH);
    if (!storedHash || !valid) {
      res.status(401).json({ code: "INVALID_CREDENTIALS" });
      return;
    }

    res.status(200).json({
      token: jwt.sign({ userEmail: userEmail }, jwtConfig.secret, {
        algorithm: jwtConfig.algorithm,
        expiresIn: jwtConfig.expiresIn,
      }),
    });
  } catch (err) {
    console.error("Erreur lors de la connexion :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
};

export default User;
