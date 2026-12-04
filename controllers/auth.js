import { setSessionCookie, clearSessionCookie } from "../utils/session.js";
import db from "../database/database.js";
import { hashPassword, verifyPassword } from "../utils/password.js";
import { string, email, password, accepted } from "../middleware/validate.js";

const User = {};

/** Hachage factice, comparé quand l'email est inconnu. */
const DUMMY_HASH = "$2a$12$rS1H.4FOaHEgN7u1Y2JiROdQJ9KZuv6N8vuwshEx2GcxDIFToSt8y";

/** Règles de validation de l'inscription (limites issues du schéma SQL). */
export const signupSchema = {
  userFirstName: string({ max: 32 }),
  userLastName: string({ max: 32 }),
  userEmail: email({ max: 128 }),
  userPassword: password({ min: 8 }),
  userPasswordConf: password({ min: 1 }),
  // Acceptation de la politique de confidentialité (non stockée : un
  // compte ne peut exister que si elle a été acceptée)
  consent: accepted(),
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

export const profileSchema = {
  firstName: string({ max: 32 }),
  lastName: string({ max: 32 }),
};

export const changePasswordSchema = {
  currentPassword: password({ min: 1 }),
  newPassword: password({ min: 8 }),
  confirmPassword: password({ min: 1 }),
};

export function changePasswordCheck(values) {
  if (values.newPassword !== values.confirmPassword) {
    return [{ field: "confirmPassword", message: "les mots de passe ne correspondent pas" }];
  }
  if (values.currentPassword === values.newPassword) {
    return [{ field: "newPassword", message: "doit diffÃ©rer du mot de passe actuel" }];
  }
  return [];
}

User.signup = async function (req, res) {
  const { userFirstName, userLastName, userEmail, userPassword } = req.validated;

  try {
    const found = await db.query("SELECT COUNT(*) AS found FROM User WHERE us_email = ?", [
      userEmail,
    ]);
    if (found[0]["found"]) {
      res.status(400).json({ code: "EMAIL_ALREADY_USED" });
      return;
    }

    const passwordHash = await hashPassword(userPassword);
    await db.query(
      "INSERT INTO User (us_firstname, us_lastname, us_email, us_password) VALUES (?, ?, ?, ?)",
      [userFirstName, userLastName, userEmail, passwordHash],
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
      "SELECT us_password, us_firstname, us_lastname, us_role FROM User WHERE us_email = ?",
      [userEmail],
    );
    // Même réponse (et même temps de calcul bcrypt) que le compte existe
    // ou non : on ne révèle pas quels emails sont inscrits.
    const storedHash = sqlres && sqlres[0] && sqlres[0]["us_password"];
    const valid = await verifyPassword(userPassword, storedHash || DUMMY_HASH);
    if (!storedHash || !valid) {
      res.status(401).json({ code: "INVALID_CREDENTIALS" });
      return;
    }

    setSessionCookie(res, userEmail);
    res.status(200).json({ user: publicUser(userEmail, sqlres[0]) });
  } catch (err) {
    console.error("Erreur lors de la connexion :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
};

/** GET /api/v1/auth/me : utilisateur de la session, ou 401. */
User.me = async function (req, res) {
  try {
    const rows = await db.query(
      "SELECT us_firstname, us_lastname, us_role FROM User WHERE us_email = ?",
      [req.user.email],
    );
    if (!rows[0]) {
      // Compte supprimé depuis l'ouverture de la session
      clearSessionCookie(res);
      res.status(401).json({ code: "UNAUTHORIZED_CONNECTION" });
      return;
    }
    res.status(200).json({ user: publicUser(req.user.email, rows[0]) });
  } catch (err) {
    console.error("Erreur auth/me :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
};

/** Update only the editable profile fields of the authenticated account. */
User.updateMe = async function (req, res) {
  try {
    await db.query(
      "UPDATE User SET us_firstname = ?, us_lastname = ? WHERE us_email = ?",
      [req.validated.firstName, req.validated.lastName, req.user.email],
    );
    const rows = await db.query("SELECT us_role FROM User WHERE us_email = ?", [req.user.email]);
    if (!rows[0]) {
      clearSessionCookie(res);
      res.status(401).json({ code: "UNAUTHORIZED_CONNECTION" });
      return;
    }
    res.status(200).json({
      user: publicUser(req.user.email, {
        us_firstname: req.validated.firstName,
        us_lastname: req.validated.lastName,
        us_role: rows[0].us_role,
      }),
    });
  } catch (err) {
    console.error("Erreur modification profil :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
};

/** Verify the current secret and atomically replace its hash. */
User.changePassword = async function (req, res) {
  try {
    const rows = await db.query("SELECT us_password FROM User WHERE us_email = ?", [req.user.email]);
    if (!rows[0] || !(await verifyPassword(req.validated.currentPassword, rows[0].us_password))) {
      res.status(401).json({ code: "INVALID_CREDENTIALS" });
      return;
    }
    const hash = await hashPassword(req.validated.newPassword);
    const result = await db.query(
      "UPDATE User SET us_password = ? WHERE us_email = ? AND us_password = ?",
      [hash, req.user.email, rows[0].us_password],
    );
    if (result.affectedRows !== 1) {
      res.status(401).json({ code: "INVALID_CREDENTIALS" });
      return;
    }
    res.status(200).json({ ok: true });
  } catch (err) {
    console.error("Erreur changement mot de passe :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
};

/** Règles de validation de la suppression de compte. */
export const deleteAccountSchema = {
  password: password({ min: 1 }),
};

/**
 * DELETE /api/v1/auth/me : supprime le compte de la session et toutes ses
 * activités (avec produits et pollutions liés). Le mot de passe est
 * redemandé pour confirmer. Les spots, partagés, sont conservés.
 */
User.deleteMe = async function (req, res) {
  const email = req.user.email;
  try {
    const rows = await db.query("SELECT us_password FROM User WHERE us_email = ?", [email]);
    const valid = rows[0] && (await verifyPassword(req.validated.password, rows[0].us_password));
    if (!valid) {
      res.status(401).json({ code: "INVALID_CREDENTIALS" });
      return;
    }

    await db.transaction(async (query) => {
      const activityIds = "SELECT ac_id FROM Activity WHERE us_email = ?";
      // Sous-requête dans une table dérivée : MySQL interdit de lire la
      // table modifiée directement dans le DELETE.
      await query(
        `DELETE FROM DetectedProduct WHERE ac_id IN (SELECT ac_id FROM (${activityIds}) AS a)`,
        [email],
      );
      await query(
        `DELETE FROM UsedProduct WHERE ac_id IN (SELECT ac_id FROM (${activityIds}) AS a)`,
        [email],
      );
      await query("DELETE FROM Activity WHERE us_email = ?", [email]);
      await query("DELETE FROM User WHERE us_email = ?", [email]);
    });

    clearSessionCookie(res);
    res.status(204).end();
  } catch (err) {
    console.error("Erreur suppression de compte :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
};

/** POST /api/v1/auth/logout : ferme la session. */
User.logout = function (req, res) {
  clearSessionCookie(res);
  res.status(204).end();
};

/** Données de l'utilisateur renvoyées au client (jamais le mot de passe). */
function publicUser(email, row) {
  return {
    email,
    firstName: row.us_firstname,
    lastName: row.us_lastname,
    role: row.us_role === "admin" ? "admin" : "user",
  };
}

export default User;
