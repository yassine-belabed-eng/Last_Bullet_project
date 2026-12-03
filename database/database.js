import mysql from "mysql";
import "dotenv/config";

/**
 * Accès à la base de données.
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
      port: process.env.DB_PORT,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_DATABASE,
      charset: "utf8mb4",
      multipleStatements: false, // interdit l'empilement de requêtes (injection)
    });
  }
  return pool;
}

/**
 * Exécute une requête sur une connexion (ou le pool) et renvoie une Promise.
 * @param {object} conn connexion ou pool mysql
 * @param {string} sql requête avec placeholders `?`
 * @param {Array} [values] valeurs des placeholders
 */
function run(conn, sql, values = []) {
  return new Promise((resolve, reject) => {
    conn.query(sql, values, (err, res) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(res);
    });
  });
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
  transaction(fn) {
    return new Promise((resolve, reject) => {
      getPool().getConnection((err, conn) => {
        if (err) {
          reject(err);
          return;
        }
        const query = (sql, values) => run(conn, sql, values);
        const rollback = (error) =>
          conn.rollback(() => {
            conn.release();
            reject(error);
          });

        conn.beginTransaction(async (err) => {
          if (err) {
            conn.release();
            reject(err);
            return;
          }
          try {
            const result = await fn(query);
            conn.commit((err) => {
              if (err) {
                rollback(err);
                return;
              }
              conn.release();
              resolve(result);
            });
          } catch (e) {
            rollback(e);
          }
        });
      });
    });
  },

  /**
   * Vérifie que la base est joignable.
   * @return {Promise<void>}
   */
  async ping() {
    await db.query("SELECT 1");
  },

  /** Ferme le pool (utile pour les scripts). */
  end() {
    return new Promise((resolve) => {
      if (!pool) {
        resolve();
        return;
      }
      pool.end(() => {
        pool = null;
        resolve();
      });
    });
  },
};

/**
 * Alias conservé pour compatibilité.
 * @deprecated utiliser db.query(sql, values)
 */
export function queryPromise(sql, values) {
  return db.query(sql, values);
}

export default db;
