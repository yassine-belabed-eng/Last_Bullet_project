import bcrypt from "bcryptjs";

/** Coût du hachage bcrypt (2^12 itérations). */
export const BCRYPT_ROUNDS = 12;

const BCRYPT_PREFIX = /^\$2[aby]\$\d{2}\$/;

/** Hache un mot de passe avec bcrypt. */
export function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

/** Compare un mot de passe à un hachage bcrypt. */
export function verifyPassword(password, hash) {
  if (typeof hash !== "string" || !isBcryptHash(hash)) {
    return Promise.resolve(false);
  }
  return bcrypt.compare(password, hash);
}

/** Indique si une valeur stockée est déjà un hachage bcrypt. */
export function isBcryptHash(value) {
  return typeof value === "string" && BCRYPT_PREFIX.test(value);
}
