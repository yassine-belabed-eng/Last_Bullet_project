/** Jeu Bug dans la Matrice : application séparée servie sur le même domaine. */
export const GAME_PATH = "/bug-matrice/";

/**
 * Page de retour après connexion : uniquement un chemin interne au site.
 * « //hote » et « /\hote » désignent un autre site pour le navigateur, et
 * les caractères de contrôle sont refusés.
 */
export function safeReturnPath(value: string | null): string {
  // eslint-disable-next-line no-control-regex
  return value && /^\/(?![/\\])/.test(value) && !/[\u0000-\u001f]/.test(value)
    ? value
    : "/activite";
}

/**
 * Vrai si le chemin (déjà validé par safeReturnPath) appartient au jeu Bug
 * dans la Matrice : il faut alors un vrai chargement de page, pas une
 * navigation React Router.
 */
export function isExternalAppPath(path: string): boolean {
  return /^\/bug-matrice(\/|\?|$)/.test(path);
}
