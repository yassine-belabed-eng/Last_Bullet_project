import { ApiError } from "../api/client";

/** Messages lisibles pour les codes d'erreur de l'API. */
const CODES: Record<string, string> = {
  INVALID_CREDENTIALS: "Adresse mail ou mot de passe incorrect.",
  EMAIL_ALREADY_USED: "Cette adresse mail est déjà utilisée.",
  TOO_MANY_REQUESTS: "Trop de tentatives : réessayez dans quelques minutes.",
  UNAUTHORIZED_CONNECTION: "Votre session a expiré : reconnectez-vous.",
  NETWORK_ERROR: "Le serveur est injoignable. Vérifiez votre connexion.",
  FORBIDDEN_ORIGIN: "Requête refusée par le serveur.",
};

/** Message à afficher pour une erreur quelconque. */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code && CODES[err.code]) return CODES[err.code];
    if (err.status === 400) return "Certains champs sont invalides.";
    if (err.status >= 500) return "Erreur du serveur : réessayez plus tard.";
    return err.message;
  }
  return "Une erreur inattendue est survenue.";
}

/**
 * Erreurs de champ de l'API indexées par nom de champ, pour les afficher
 * sous chaque champ du formulaire.
 */
export function fieldErrors(err: unknown): Record<string, string> {
  if (!(err instanceof ApiError)) return {};
  return Object.fromEntries(err.fields.map((f) => [f.field, f.message]));
}
