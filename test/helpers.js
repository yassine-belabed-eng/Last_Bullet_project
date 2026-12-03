import jwt from "jsonwebtoken";

/**
 * En-tête Cookie d'une session valide (ou forgée avec d'autres options).
 * @param {string} email
 * @param {object} [opts] options jwt.sign
 * @param {string} [key] clé de signature
 */
export function sessionCookie(
  email,
  opts = { expiresIn: "1h" },
  key = process.env.PRIVATE_TOKEN_KEY,
) {
  return `sc_session=${jwt.sign({ userEmail: email }, key, opts)}`;
}

/** Extrait le JWT du cookie de session posé par une réponse supertest. */
export function sessionFromResponse(res) {
  const cookies = res.headers["set-cookie"] || [];
  const cookie = cookies.find((c) => c.startsWith("sc_session="));
  return cookie ? { raw: cookie, token: cookie.split(";")[0].split("=")[1] } : null;
}
