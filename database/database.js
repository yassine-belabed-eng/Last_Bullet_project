import mysql from "mysql2/promise";
import "dotenv/config";

/**
 * Accès à la base de données (mysql2, API à base de promesses).
 *
 * Toutes les requêtes doivent passer les données utilisateur dans `values`
 * (placeholders `?`), jamais par interpolation dans la chaîne SQL.
 *
 * L'objet `db` est volontairement mutable : les tests remplacent
 * `db.query` et `db.transaction` par des faux sans avoir besoin de MySQL.
 */

let pool = null;

function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      connectionLimit: 10,
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      port: Number(process.env.DB_PORT) || 3306,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_DATABASE,
      charset: "utf8mb4",
      // interdit l'empilement de requêtes (injection)
      multipleStatements: false,
    });
  }
  return pool;
}

/**
 * Exécute une requête paramétrée et renvoie les lignes (SELECT) ou le
 * résultat (INSERT/UPDATE : insertId, affectedRows).
 * `query` (et non `execute`) pour que `IN (?)` accepte un tableau.
 * @param {object} conn pool ou connexion
 * @param {string} sql
 * @param {Array} [values]
 */
async function run(conn, sql, values = []) {
  const [result] = await conn.query(sql, values);
  return result;
}

const db = {
  /**
   * Exécute une requête paramétrée.
   * @param {string} sql
   * @param {Array} [values]
   * @return {Promise<any>}
   */
  query(sql, values) {
    return run(getPool(), sql, values);
  },

  /**
   * Exécute `fn` dans une transaction. `fn` reçoit une fonction
   * `query(sql, values)` liée à la connexion de la transaction.
   * Commit si `fn` réussit, rollback sinon.
   * @template T
   * @param {(query: (sql: string, values?: Array) => Promise<any>) => Promise<T>} fn
   * @return {Promise<T>}
   */
  async transaction(fn) {
    const conn = await getPool().getConnection();
    try {
      await conn.beginTransaction();
      const result = await fn((sql, values) => run(conn, sql, values));
      await conn.commit();
      return result;
    } catch (err) {
      await conn.rollback().catch(() => {});
      throw err;
    } finally {
      conn.release();
    }
  },

  /**
   * Vérifie que la base est joignable.
   * @return {Promise<void>}
   */
  async ping() {
    await db.query("SELECT 1");
  },

  /** Ferme le pool (utile pour les scripts). */
  async end() {
    if (pool) {
      const current = pool;
      pool = null;
      await current.end();
    }
  },
};

export default db;
